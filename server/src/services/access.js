import mongoose from 'mongoose';
import { Community, Membership } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

export const isPlatformAdmin = (user) => user?.role === 'platform_admin';

export function isValidId(id) {
  return mongoose.isValidObjectId(id) && String(new mongoose.Types.ObjectId(String(id))) === String(id);
}

/** Finds a community by ObjectId or slug. Throws 404 when missing. */
export async function resolveCommunity(idOrSlug, { lean = false } = {}) {
  const filter = isValidId(idOrSlug) ? { _id: idOrSlug } : { slug: String(idOrSlug).toLowerCase() };
  const query = Community.findOne(filter);
  const community = lean ? await query.lean() : await query;
  if (!community) throw ApiError.notFound('Community not found');
  return community;
}

export async function getMembership(userId, communityId) {
  if (!userId) return null;
  return Membership.findOne({ user: userId, community: communityId }).lean();
}

export const isApprovedMember = (membership) => membership?.status === 'approved';

/** Moderator or admin of the community (approved), or platform admin. */
export function canModerate(user, membership) {
  if (isPlatformAdmin(user)) return true;
  return isApprovedMember(membership) && ['moderator', 'admin'].includes(membership.role);
}

/** Community admin (approved), or platform admin. */
export function isCommunityAdmin(user, membership) {
  if (isPlatformAdmin(user)) return true;
  return isApprovedMember(membership) && membership.role === 'admin';
}

/**
 * Who can READ a community's feed and events:
 * - approved communities that are public: any logged-in user
 * - approval_required communities: approved members only
 * - pending/rejected communities: the creator and platform admins only
 * Moderators/admins and platform admins can always read.
 */
export function canView(user, community, membership) {
  if (isPlatformAdmin(user)) return true;
  if (membership?.status === 'banned') return false;
  if (community.status !== 'approved') {
    return Boolean(user) && String(community.createdBy?._id ?? community.createdBy) === String(user._id);
  }
  if (community.privacy === 'public') return true;
  return isApprovedMember(membership);
}

/**
 * Throws unless the user has at least the given level in the community.
 * level: 'view' | 'member' | 'moderator' | 'admin'
 * Returns the membership (or null for platform admins without one).
 */
export async function assertCommunityAccess(user, community, level = 'member') {
  const membership = await getMembership(user?._id, community._id);
  const allowed = {
    view: () => canView(user, community, membership),
    member: () => isPlatformAdmin(user) || (community.status === 'approved' && isApprovedMember(membership)),
    moderator: () => canModerate(user, membership),
    admin: () => isCommunityAdmin(user, membership),
  }[level];
  if (!allowed()) {
    const messages = {
      view: 'Join this community to see its posts and events',
      member: 'Only approved members of this community can do that',
      moderator: 'Only moderators of this community can do that',
      admin: 'Only community admins can do that',
    };
    throw ApiError.forbidden(messages[level]);
  }
  return membership;
}

/** Returns the userIds of approved moderators/admins of a community. */
export async function getCommunityManagers(communityId) {
  const rows = await Membership.find({ community: communityId, status: 'approved', role: { $in: ['moderator', 'admin'] } })
    .select('user')
    .lean();
  return rows.map((r) => r.user);
}

/** Returns the userIds of all approved members of a community. */
export async function getCommunityMemberIds(communityId) {
  const rows = await Membership.find({ community: communityId, status: 'approved' }).select('user').lean();
  return rows.map((r) => r.user);
}
