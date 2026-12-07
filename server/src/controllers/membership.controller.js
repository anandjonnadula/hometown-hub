import mongoose from 'mongoose';
import { Community, Membership, Notification, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginated, parsePagination, escapeRegex } from '../utils/http.js';
import { USER_PUBLIC_FIELDS } from '../utils/fields.js';
import {
  resolveCommunity,
  getMembership,
  assertCommunityAccess,
  isCommunityAdmin,
  isPlatformAdmin,
  getCommunityManagers,
} from '../services/access.js';
import { notify } from '../services/notificationService.js';

const ROLE_LABELS = { member: 'member', moderator: 'moderator', admin: 'admin' };

const USER_PROJECTION = Object.fromEntries(USER_PUBLIC_FIELDS.split(/\s+/).filter(Boolean).map((f) => [f, 1]));

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

/** Member DTO: { _id, user: UserSummary, role, status, joinedAt, requestedAt } */
export function toMemberDTO(m) {
  if (!m) return null;
  const user = m.user && typeof m.user === 'object' && m.user.name !== undefined ? m.user : null;
  let userOut = null;
  if (user) {
    userOut = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
    delete userOut.__v;
    delete userOut.id;
    delete userOut.passwordHash;
  }
  return {
    _id: m._id,
    user: userOut,
    role: m.role,
    status: m.status,
    joinedAt: m.joinedAt ?? null,
    requestedAt: m.requestedAt ?? null,
  };
}

/**
 * Lists memberships of a community with the user embedded, sorted
 * admins first, then moderators, then members, then by joinedAt (oldest first).
 * Returns { items, total }.
 */
export async function queryMembers(communityId, { status = 'approved', roles, search, skip = 0, limit = 20 } = {}) {
  const match = { community: toObjectId(communityId), status };
  if (roles?.length) match.role = { $in: roles };

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: User.collection.name,
        localField: 'user',
        foreignField: '_id',
        pipeline: [{ $project: USER_PROJECTION }],
        as: 'user',
      },
    },
    { $unwind: '$user' },
  ];
  if (search) pipeline.push({ $match: { 'user.name': { $regex: escapeRegex(search), $options: 'i' } } });
  pipeline.push(
    {
      $addFields: {
        _rank: {
          $switch: {
            branches: [
              { case: { $eq: ['$role', 'admin'] }, then: 0 },
              { case: { $eq: ['$role', 'moderator'] }, then: 1 },
            ],
            default: 2,
          },
        },
      },
    },
    { $sort: { _rank: 1, joinedAt: 1, requestedAt: 1, _id: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: 'count' }],
      },
    }
  );

  const [result] = await Membership.aggregate(pipeline);
  return {
    items: (result?.items || []).map(toMemberDTO),
    total: result?.total?.[0]?.count || 0,
  };
}

async function loadMember(membershipId) {
  const m = await Membership.findById(membershipId).populate('user', USER_PUBLIC_FIELDS);
  return toMemberDTO(m);
}

/** Atomically adjusts memberCount; never lets it go below zero. Returns the new count. */
async function bumpMemberCount(communityId, delta) {
  const filter = { _id: communityId };
  if (delta < 0) filter.memberCount = { $gte: -delta };
  const updated = await Community.findOneAndUpdate(filter, { $inc: { memberCount: delta } }, { returnDocument: 'after' })
    .select('memberCount')
    .lean();
  if (updated) return updated.memberCount;
  if (delta < 0) {
    // Counter was already at (or below) zero: clamp it instead of going negative.
    const fixed = await Community.findOneAndUpdate(
      { _id: communityId },
      { $max: { memberCount: 0 } },
      { returnDocument: 'after' }
    )
      .select('memberCount')
      .lean();
    return fixed?.memberCount ?? 0;
  }
  return 0;
}

async function countOtherAdmins(communityId, excludeMembershipId) {
  return Membership.countDocuments({
    community: communityId,
    status: 'approved',
    role: 'admin',
    _id: { $ne: excludeMembershipId },
  });
}

const myMembershipShape = (m) => (m ? { role: m.role, status: m.status } : null);

const sameId = (a, b) => a != null && b != null && String(a?._id ?? a) === String(b?._id ?? b);

/** Actions a community admin may not take on the founding admin (the community creator). */
const FOUNDER_PROTECTED_ACTIONS = new Set(['set_role', 'remove', 'ban']);

const approvedMessage = (community) => `Your request to join ${community.name} was approved. Welcome aboard!`;
const rejectedMessage = (community) => `Your request to join ${community.name} was not approved`;

/**
 * Approves every pending request of a community: status approved, joinedAt now, memberCount
 * raised by the number approved, and a join_approved notification for each person.
 * Used by the bulk endpoint and when a community switches from approval_required to public.
 * Returns { updated, memberCount } (memberCount is null when nothing changed).
 */
export async function approveAllPending(community, actorId) {
  const pending = await Membership.find({ community: community._id, status: 'pending' }).select('_id').lean();
  if (!pending.length) return { updated: 0, memberCount: null };

  // The exact joinedAt doubles as a marker, so only the requests approved by this call are
  // counted and notified (a request withdrawn or handled meanwhile is left alone).
  const now = new Date();
  const ids = pending.map((m) => m._id);
  await Membership.updateMany({ _id: { $in: ids }, status: 'pending' }, { $set: { status: 'approved', joinedAt: now } });
  const approved = await Membership.find({ _id: { $in: ids }, status: 'approved', joinedAt: now }).select('user').lean();
  if (!approved.length) return { updated: 0, memberCount: null };

  const memberCount = await bumpMemberCount(community._id, approved.length);
  await notify({
    recipients: approved.map((m) => m.user),
    actor: actorId,
    type: 'join_approved',
    message: approvedMessage(community),
    link: `/c/${community.slug}`,
    refModel: 'Community',
    refId: community._id,
  });
  return { updated: approved.length, memberCount };
}

/** Declines every pending request of a community and notifies each person. Returns the number declined. */
async function rejectAllPending(community, actorId) {
  const pending = await Membership.find({ community: community._id, status: 'pending' }).select('_id').lean();
  if (!pending.length) return 0;
  const ids = pending.map((m) => m._id);
  await Membership.updateMany({ _id: { $in: ids }, status: 'pending' }, { $set: { status: 'rejected' } });
  const rejected = await Membership.find({ _id: { $in: ids }, status: 'rejected' }).select('user').lean();
  if (!rejected.length) return 0;
  await notify({
    recipients: rejected.map((m) => m.user),
    actor: actorId,
    type: 'join_rejected',
    message: rejectedMessage(community),
    link: '/explore',
    refModel: 'Community',
    refId: community._id,
  });
  return rejected.length;
}

// ---------- POST /communities/:id/join ----------

export async function joinCommunity(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  if (community.status !== 'approved') {
    throw ApiError.badRequest('This community is not open for members yet');
  }

  const userId = req.user._id;
  const existing = await getMembership(userId, community._id);
  if (existing?.status === 'banned') throw ApiError.forbidden("You can't join this community");
  if (existing?.status === 'approved') throw ApiError.conflict('You are already a member of this community');
  if (existing?.status === 'pending') throw ApiError.conflict('Your request to join is already pending');

  const now = new Date();
  const isPublic = community.privacy === 'public';
  const fields = isPublic
    ? { role: 'member', status: 'approved', joinedAt: now, requestedAt: now }
    : { role: 'member', status: 'pending', joinedAt: null, requestedAt: now };

  let membership;
  if (!existing) {
    try {
      membership = await Membership.create({ user: userId, community: community._id, ...fields });
    } catch (err) {
      if (err?.code === 11000) throw ApiError.conflict('You have already joined or requested to join this community');
      throw err;
    }
  } else {
    // Previously rejected: allow a fresh request. Filter on status so concurrent requests can't double count.
    membership = await Membership.findOneAndUpdate(
      { _id: existing._id, status: 'rejected' },
      { $set: fields },
      { returnDocument: 'after' }
    ).lean();
    if (!membership) throw ApiError.conflict('Your membership just changed. Please refresh and try again');
  }

  let memberCount = community.memberCount;
  if (isPublic) {
    memberCount = await bumpMemberCount(community._id, 1);
  } else {
    // Do not stack join_request notifications: skip managers who still have an unread one
    // from this user for this community (e.g. a re-request after a rejection).
    const [managers, alreadyNotified] = await Promise.all([
      getCommunityManagers(community._id),
      Notification.distinct('recipient', {
        type: 'join_request',
        actor: userId,
        link: `/c/${community.slug}/manage`,
        isRead: false,
      }),
    ]);
    const notified = new Set(alreadyNotified.map(String));
    await notify({
      recipients: managers.filter((id) => !notified.has(String(id))),
      actor: userId,
      type: 'join_request',
      message: `${req.user.name} asked to join ${community.name}`,
      link: `/c/${community.slug}/manage`,
      refModel: 'Membership',
      refId: membership._id,
    });
  }

  return ok(res, { membership: myMembershipShape(membership), memberCount });
}

// ---------- DELETE /communities/:id/leave ----------

export async function leaveCommunity(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  const membership = await getMembership(req.user._id, community._id);
  if (!membership || membership.status === 'banned') {
    throw ApiError.notFound('You are not a member of this community');
  }

  if (membership.status === 'approved' && membership.role === 'admin') {
    const others = await countOtherAdmins(community._id, membership._id);
    if (others === 0) throw ApiError.badRequest('Promote another admin before leaving');
  }

  const { deletedCount } = await Membership.deleteOne({ _id: membership._id, status: membership.status });
  if (deletedCount && membership.status === 'pending') {
    // A withdrawn request must not leave join_request notifications in the managers' bells.
    await Notification.deleteMany({ type: 'join_request', refModel: 'Membership', refId: membership._id }).catch(() => {});
  }
  let { memberCount } = community;
  if (deletedCount && membership.status === 'approved') {
    memberCount = await bumpMemberCount(community._id, -1);
  } else if (!deletedCount) {
    const fresh = await Community.findById(community._id).select('memberCount').lean();
    memberCount = fresh?.memberCount ?? memberCount;
  }
  return ok(res, { memberCount });
}

// ---------- GET /communities/:id/members ----------

export async function listMembers(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  const status = req.query.status || 'approved';
  await assertCommunityAccess(req.user, community, status === 'approved' ? 'view' : 'moderator');

  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
  const { items, total } = await queryMembers(community._id, {
    status,
    roles: req.query.role ? [req.query.role] : undefined,
    search: req.query.search,
    skip,
    limit,
  });
  return paginated(res, items, { page, limit, total });
}

// ---------- PATCH /communities/:id/members/:userId ----------

export async function updateMember(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  const actorMembership = await assertCommunityAccess(req.user, community, 'moderator');
  const { action, role } = req.body;
  const { userId } = req.params;

  if (String(userId) === String(req.user._id)) {
    throw ApiError.badRequest("You can't change your own membership here");
  }

  const target = await Membership.findOne({ user: userId, community: community._id }).lean();
  if (!target) throw ApiError.notFound('This person has not joined or requested to join this community');

  // The founding admin can only be demoted, removed or banned by a platform admin.
  // Promoting the founder back to admin is still allowed.
  if (
    !isPlatformAdmin(req.user) &&
    sameId(target.user, community.createdBy) &&
    FOUNDER_PROTECTED_ACTIONS.has(action) &&
    !(action === 'set_role' && role === 'admin')
  ) {
    throw ApiError.forbidden('The founding admin cannot be changed');
  }

  const actorIsAdmin = isCommunityAdmin(req.user, actorMembership);
  if (!actorIsAdmin) {
    if (action === 'set_role') throw ApiError.forbidden('Only community admins can change roles');
    if (target.role !== 'member') throw ApiError.forbidden('Moderators can only manage regular members');
  }

  const isLastAdmin = async () =>
    target.status === 'approved' && target.role === 'admin' && (await countOtherAdmins(community._id, target._id)) === 0;

  const stale = () => ApiError.conflict('This membership just changed. Please refresh and try again');
  const now = new Date();

  switch (action) {
    case 'approve': {
      if (target.status !== 'pending') throw ApiError.badRequest('Only pending requests can be approved');
      const updated = await Membership.findOneAndUpdate(
        { _id: target._id, status: 'pending' },
        { $set: { status: 'approved', joinedAt: now } },
        { returnDocument: 'after' }
      );
      if (!updated) throw stale();
      await bumpMemberCount(community._id, 1);
      await notify({
        recipients: target.user,
        actor: req.user._id,
        type: 'join_approved',
        message: approvedMessage(community),
        link: `/c/${community.slug}`,
        refModel: 'Community',
        refId: community._id,
      });
      return ok(res, await loadMember(target._id));
    }

    case 'reject': {
      if (target.status !== 'pending') throw ApiError.badRequest('Only pending requests can be rejected');
      const updated = await Membership.findOneAndUpdate(
        { _id: target._id, status: 'pending' },
        { $set: { status: 'rejected' } },
        { returnDocument: 'after' }
      );
      if (!updated) throw stale();
      await notify({
        recipients: target.user,
        actor: req.user._id,
        type: 'join_rejected',
        message: rejectedMessage(community),
        link: '/explore',
        refModel: 'Community',
        refId: community._id,
      });
      return ok(res, await loadMember(target._id));
    }

    case 'ban': {
      if (!['approved', 'pending'].includes(target.status)) {
        throw ApiError.badRequest('Only members or people with pending requests can be banned');
      }
      if (await isLastAdmin()) throw ApiError.badRequest("You can't ban the last admin of this community");
      const updated = await Membership.findOneAndUpdate(
        { _id: target._id, status: target.status, role: target.role },
        { $set: { status: 'banned', role: 'member' } },
        { returnDocument: 'after' }
      );
      if (!updated) throw stale();
      if (target.status === 'approved') await bumpMemberCount(community._id, -1);
      await notify({
        recipients: target.user,
        actor: req.user._id,
        type: 'membership_removed',
        message:
          target.status === 'approved'
            ? `You were removed from ${community.name} and can no longer rejoin it`
            : `Your request to join ${community.name} was declined and you can no longer join it`,
        link: '/explore',
        refModel: 'Community',
        refId: community._id,
      });
      return ok(res, await loadMember(target._id));
    }

    case 'unban': {
      if (target.status !== 'banned') throw ApiError.badRequest('This person is not banned');
      const { deletedCount } = await Membership.deleteOne({ _id: target._id, status: 'banned' });
      if (!deletedCount) throw stale();
      return ok(res, null);
    }

    case 'remove': {
      if (target.status !== 'approved') throw ApiError.badRequest('Only approved members can be removed');
      if (await isLastAdmin()) throw ApiError.badRequest("You can't remove the last admin of this community");
      const { deletedCount } = await Membership.deleteOne({ _id: target._id, status: 'approved', role: target.role });
      if (!deletedCount) throw stale();
      await bumpMemberCount(community._id, -1);
      await notify({
        recipients: target.user,
        actor: req.user._id,
        type: 'membership_removed',
        message: `You were removed from ${community.name}`,
        link: '/explore',
        refModel: 'Community',
        refId: community._id,
      });
      return ok(res, null);
    }

    case 'set_role': {
      if (target.status !== 'approved') throw ApiError.badRequest('Only approved members can be given a role');
      if (target.role === role) return ok(res, await loadMember(target._id));
      if (role !== 'admin' && (await isLastAdmin())) {
        throw ApiError.badRequest('Promote another admin before changing the role of the last admin');
      }
      const updated = await Membership.findOneAndUpdate(
        { _id: target._id, status: 'approved', role: target.role },
        { $set: { role } },
        { returnDocument: 'after' }
      );
      if (!updated) throw stale();
      const article = role === 'admin' ? 'an' : 'a';
      await notify({
        recipients: target.user,
        actor: req.user._id,
        type: 'role_changed',
        message: `You are now ${article} ${ROLE_LABELS[role]} of ${community.name}`,
        link: `/c/${community.slug}`,
        refModel: 'Community',
        refId: community._id,
      });
      return ok(res, await loadMember(target._id));
    }

    default:
      throw ApiError.badRequest('Unknown action');
  }
}

// ---------- POST /communities/:id/members/bulk ----------

/** Approves or declines every pending request of a community at once (moderators and admins). */
export async function bulkUpdateMembers(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  await assertCommunityAccess(req.user, community, 'moderator');
  const { action } = req.body;
  const updated =
    action === 'approve'
      ? (await approveAllPending(community, req.user._id)).updated
      : await rejectAllPending(community, req.user._id);
  return ok(res, { action, updated });
}
