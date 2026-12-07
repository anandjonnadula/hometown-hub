import { User, Community, Membership, Post, Event } from '../models/index.js';
import { upcomingEventFilter } from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginated, parsePagination } from '../utils/http.js';
import { COMMUNITY_SUMMARY_FIELDS } from '../utils/fields.js';
import { isPlatformAdmin, canView } from '../services/access.js';
import { POST_POPULATE, toPostDTO, withMyMembership } from '../services/serializers.js';
import { saveImage } from '../services/uploadService.js';

const PROFILE_COMMUNITY_LIMIT = 12;
const HOMETOWN_KEYS = ['village', 'city', 'district', 'state', 'country'];

function stripInternal(doc) {
  if (!doc) return doc;
  const out = { ...doc };
  delete out.__v;
  delete out.id;
  delete out.passwordHash;
  return out;
}

/** GET /users/me/communities?status=approved|pending */
export async function myCommunities(req, res) {
  const { status } = req.query;
  const memberships = await Membership.find({ user: req.user._id, status }).select('community').lean();
  const ids = memberships.map((m) => m.community);
  if (!ids.length) return ok(res, []);

  const communities = await Community.find({ _id: { $in: ids }, status: 'approved' })
    .sort({ lastActivityAt: -1, name: 1 })
    .lean();
  const data = await withMyMembership(communities.map(stripInternal), req.user._id);
  return ok(res, data);
}

/** GET /users/me/community-requests */
export async function myCommunityRequests(req, res) {
  const communities = await Community.find({ createdBy: req.user._id }).sort({ createdAt: -1 }).lean();
  return ok(res, communities.map(stripInternal));
}

/** PUT /users/me (JSON or multipart with avatar/cover files) */
export async function updateMe(req, res) {
  const { name, bio, currentCity, hometown, onboarded, removeAvatar, removeCover } = req.body;
  const files = req.files || {};
  const avatarFile = files.avatar?.[0];
  const coverFile = files.cover?.[0];

  const set = {};
  if (name !== undefined) set.name = name;
  if (bio !== undefined) set.bio = bio;
  if (currentCity !== undefined) set.currentCity = currentCity;
  if (onboarded !== undefined) set.onboarded = onboarded;
  if (hometown) {
    for (const key of HOMETOWN_KEYS) {
      if (hometown[key] !== undefined) set[`hometown.${key}`] = hometown[key];
    }
  }

  if (avatarFile) set.avatarUrl = await saveImage(avatarFile, 'avatars');
  else if (removeAvatar) set.avatarUrl = '';

  if (coverFile) set.coverUrl = await saveImage(coverFile, 'covers');
  else if (removeCover) set.coverUrl = '';

  const user = Object.keys(set).length
    ? await User.findByIdAndUpdate(req.user._id, { $set: set }, { returnDocument: 'after', runValidators: true })
    : await User.findById(req.user._id);
  if (!user) throw ApiError.unauthorized();
  return ok(res, user.toJSON());
}

/** Upcoming events the user is attending (same definition as the event lists). */
function upcomingAttendingFilter(userId) {
  return { attendees: userId, ...upcomingEventFilter() };
}

/**
 * Ids of the communities (among those the author posted in) that the viewer may read,
 * using the same rules as canView.
 */
async function viewableCommunityIds(viewer, authorId) {
  const communityIds = await Post.distinct('community', { author: authorId });
  if (!communityIds.length) return [];
  if (isPlatformAdmin(viewer)) return communityIds;

  const [communities, memberships] = await Promise.all([
    Community.find({ _id: { $in: communityIds } }).select('status privacy createdBy').lean(),
    Membership.find({ user: viewer._id, community: { $in: communityIds } }).select('community role status').lean(),
  ]);
  const byCommunity = new Map(memberships.map((m) => [String(m.community), m]));
  return communities.filter((c) => canView(viewer, c, byCommunity.get(String(c._id)))).map((c) => c._id);
}

async function visiblePostFilter(viewer, authorId) {
  const filter = { author: authorId, community: { $in: await viewableCommunityIds(viewer, authorId) } };
  if (!isPlatformAdmin(viewer)) filter.isHidden = false;
  return filter;
}

/** GET /users/:id */
export async function getUser(req, res) {
  const viewer = req.user;
  const target = await User.findById(req.params.id).lean();
  if (!target) throw ApiError.notFound('We could not find that member');

  const isSelf = String(target._id) === String(viewer._id);
  const user = {
    _id: target._id,
    name: target.name,
    avatarUrl: target.avatarUrl || '',
    hometown: target.hometown || {},
    currentCity: target.currentCity || '',
    role: target.role,
    bio: target.bio || '',
    coverUrl: target.coverUrl || '',
    createdAt: target.createdAt,
    status: target.status,
  };
  if (isSelf || isPlatformAdmin(viewer)) user.email = target.email;

  const memberships = await Membership.find({ user: target._id, status: 'approved' })
    .select('community role joinedAt')
    .sort({ joinedAt: -1 })
    .lean();
  const roleByCommunity = new Map(memberships.map((m) => [String(m.community), m.role]));

  const approvedCommunities = await Community.find({
    _id: { $in: memberships.map((m) => m.community) },
    status: 'approved',
  })
    .select(`${COMMUNITY_SUMMARY_FIELDS} memberCount`)
    .sort({ memberCount: -1, name: 1 })
    .lean();

  const [posts, eventsAttending] = await Promise.all([
    visiblePostFilter(viewer, target._id).then((filter) => Post.countDocuments(filter)),
    Event.countDocuments(upcomingAttendingFilter(target._id)),
  ]);

  const communities = approvedCommunities.slice(0, PROFILE_COMMUNITY_LIMIT).map((c) => ({
    ...stripInternal(c),
    myRole: roleByCommunity.get(String(c._id)) || 'member',
  }));

  return ok(res, {
    user,
    stats: { communities: approvedCommunities.length, posts, eventsAttending },
    communities,
  });
}

/** GET /users/:id/posts */
export async function getUserPosts(req, res) {
  const viewer = req.user;
  if (!(await User.exists({ _id: req.params.id }))) throw ApiError.notFound('We could not find that member');

  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 50 });
  const filter = await visiblePostFilter(viewer, req.params.id);

  const [items, total] = await Promise.all([
    Post.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate(POST_POPULATE).lean(),
    Post.countDocuments(filter),
  ]);

  return paginated(
    res,
    items.map((p) => toPostDTO(p, viewer._id)),
    { page, limit, total }
  );
}
