import { User, Community, Membership, Post, Comment, Event, Report, Notification, Category } from '../models/index.js';
import { DEMO_PROTECTED_MESSAGE, env, isProtectedDemoAccount } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginated, parsePagination, escapeRegex } from '../utils/http.js';
import { USER_PUBLIC_FIELDS } from '../utils/fields.js';
import { slugify } from '../utils/slugify.js';
import { notify } from '../services/notificationService.js';
import { removeImages } from '../services/uploadService.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const CREATOR_FIELDS = `${USER_PUBLIC_FIELDS} email`;

const round = (value, decimals) => {
  const f = 10 ** decimals;
  return Math.round((Number(value) || 0) * f) / f;
};

/** lean() skips toJSON transforms, so strip internal fields by hand. */
function clean(obj) {
  if (!obj) return obj;
  delete obj.__v;
  delete obj.id;
  delete obj.passwordHash;
  return obj;
}

/* ------------------------------------------------------------------ */
/* Day boundaries in APP_TIMEZONE                                      */
/* ------------------------------------------------------------------ */

const partsFormatters = new Map();

/** Wall-clock parts of `date` in `timeZone` (month is 1-based). */
function zonedParts(date, timeZone) {
  let fmt = partsFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatters.set(timeZone, fmt);
  }
  const p = Object.fromEntries(fmt.formatToParts(date).map((part) => [part.type, Number(part.value)]));
  return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second };
}

/** Milliseconds the zone is ahead of UTC at `date` (330 min for Asia/Kolkata). */
function zoneOffsetMs(date, timeZone) {
  const p = zonedParts(date, timeZone);
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wallAsUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** The instant local midnight starts on year-month-day in `timeZone`. Day overflow is allowed (day 0, -5, ...). */
function zonedMidnight(year, month, day, timeZone) {
  const wall = Date.UTC(year, month - 1, day);
  const guess = wall - zoneOffsetMs(new Date(wall), timeZone);
  // Second pass corrects the guess when a DST change falls between UTC and local midnight.
  return new Date(wall - zoneOffsetMs(new Date(guess), timeZone));
}

/** YYYY-MM-DD for year-month-day, normalising overflowing days. */
const calendarKey = (year, month, day) => new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);

/* ------------------------------------------------------------------ */
/* GET /admin/stats                                                    */
/* ------------------------------------------------------------------ */

const NOT_HIDDEN = { isHidden: { $ne: true } };

const dayKeyExpr = (dateField) => ({
  $dateToString: { format: '%Y-%m-%d', date: `$${dateField}`, timezone: env.appTimezone },
});

async function dailyCounts(Model, match, dateField, since) {
  const rows = await Model.aggregate([
    { $match: { ...match, [dateField]: { $gte: since } } },
    { $group: { _id: dayKeyExpr(dateField), count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.count]));
}

/** Distinct communities with at least one visible post, per local day. */
async function dailyActiveCommunities(since) {
  const rows = await Post.aggregate([
    { $match: { ...NOT_HIDDEN, createdAt: { $gte: since } } },
    { $group: { _id: { day: dayKeyExpr('createdAt'), community: '$community' } } },
    { $group: { _id: '$_id.day', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.count]));
}

export async function getStats(_req, res) {
  const now = new Date();
  const local = zonedParts(now, env.appTimezone);
  const today = zonedMidnight(local.year, local.month, local.day, env.appTimezone);
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS);
  const monthAgo = new Date(now.getTime() - 30 * DAY_MS);
  const chartStart = zonedMidnight(local.year, local.month, local.day - 29, env.appTimezone);

  const [
    users,
    communities,
    pendingCommunities,
    posts,
    events,
    openReports,
    memberships,
    dau,
    wau,
    newUsersThisWeek,
    activeCommunityIds,
    engagementAgg,
    participationAgg,
    joinsThisWeek,
    joinsLastWeek,
    dailyUsers,
    dailyPosts,
    dailyMemberships,
    dailyCommunities,
    byCategory,
    topCommunities,
    recentCommunities,
  ] = await Promise.all([
    User.countDocuments(),
    Community.countDocuments({ status: 'approved' }),
    Community.countDocuments({ status: 'pending' }),
    Post.countDocuments(NOT_HIDDEN),
    Event.countDocuments(),
    Report.countDocuments({ status: 'open' }),
    Membership.countDocuments({ status: 'approved' }),
    User.countDocuments({ lastActiveAt: { $gte: today } }),
    User.countDocuments({ lastActiveAt: { $gte: weekAgo } }),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
    Post.distinct('community', { ...NOT_HIDDEN, createdAt: { $gte: monthAgo } }),
    Post.aggregate([
      { $match: { ...NOT_HIDDEN, createdAt: { $gte: monthAgo } } },
      {
        $group: {
          _id: null,
          interactions: { $sum: { $add: [{ $ifNull: ['$likeCount', 0] }, { $ifNull: ['$commentCount', 0] }, { $ifNull: ['$shareCount', 0] }] } },
          count: { $sum: 1 },
        },
      },
    ]),
    Event.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $group: { _id: null, avg: { $avg: { $ifNull: ['$attendeeCount', 0] } }, count: { $sum: 1 } } },
    ]),
    Membership.countDocuments({ status: 'approved', joinedAt: { $gte: weekAgo, $lte: now } }),
    Membership.countDocuments({ status: 'approved', joinedAt: { $gte: twoWeeksAgo, $lt: weekAgo } }),
    dailyCounts(User, {}, 'createdAt', chartStart),
    dailyCounts(Post, NOT_HIDDEN, 'createdAt', chartStart),
    dailyCounts(Membership, { status: 'approved' }, 'joinedAt', chartStart),
    dailyActiveCommunities(chartStart),
    Community.aggregate([
      { $match: { status: 'approved' } },
      { $group: { _id: { $ifNull: ['$category', 'Other'] }, value: { $sum: 1 } } },
      { $sort: { value: -1, _id: 1 } },
    ]),
    Community.find({ status: 'approved' })
      .sort({ memberCount: -1, postCount: -1, createdAt: 1 })
      .limit(5)
      .select('name slug memberCount postCount')
      .lean(),
    Community.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(5).populate('createdBy', CREATOR_FIELDS).lean(),
  ]);

  const activeCommunities = activeCommunityIds.length
    ? await Community.countDocuments({ _id: { $in: activeCommunityIds }, status: 'approved' })
    : 0;

  const engagement = engagementAgg[0];
  const engagementRate = engagement?.count ? round(engagement.interactions / engagement.count, 2) : 0;
  const eventParticipationRate = round(participationAgg[0]?.avg ?? 0, 2);
  const participationEvents = participationAgg[0]?.count ?? 0;

  // No joins last week: a percentage is meaningless, so return null ("new") unless both weeks are empty.
  let communityGrowthRate;
  if (joinsLastWeek === 0) communityGrowthRate = joinsThisWeek > 0 ? null : 0;
  else communityGrowthRate = round(((joinsThisWeek - joinsLastWeek) / joinsLastWeek) * 100, 1);

  const daily = [];
  for (let i = 0; i < 30; i += 1) {
    const date = calendarKey(local.year, local.month, local.day - 29 + i);
    daily.push({
      date,
      users: dailyUsers.get(date) || 0,
      posts: dailyPosts.get(date) || 0,
      memberships: dailyMemberships.get(date) || 0,
      activeCommunities: dailyCommunities.get(date) || 0,
    });
  }

  return ok(res, {
    totals: { users, communities, pendingCommunities, posts, events, openReports, memberships },
    kpis: {
      dau,
      wau,
      activeCommunities,
      engagementRate,
      eventParticipationRate,
      participationEvents,
      communityGrowthRate,
      joinsThisWeek,
      joinsLastWeek,
      newUsersThisWeek,
    },
    charts: {
      daily,
      communitiesByCategory: byCategory.map((c) => ({ name: c._id || 'Other', value: c.value })),
      topCommunities: topCommunities.map(clean),
    },
    recent: {
      communities: recentCommunities.map(clean),
      reports: openReports,
    },
  });
}

/* ------------------------------------------------------------------ */
/* Communities                                                         */
/* ------------------------------------------------------------------ */

export async function listCommunities(req, res) {
  const { status, search } = req.query;
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (status !== 'all') filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { 'location.city': rx }, { 'location.state': rx }];
  }
  const [rows, total] = await Promise.all([
    Community.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('createdBy', CREATOR_FIELDS)
      .lean(),
    Community.countDocuments(filter),
  ]);
  return paginated(res, rows.map(clean), { page, limit, total });
}

async function findCommunityWithCreator(id) {
  return Community.findById(id).populate('createdBy', CREATOR_FIELDS).lean();
}

export async function reviewCommunity(req, res) {
  const { status, rejectionReason } = req.body;
  const community = await Community.findById(req.params.id).lean();
  if (!community) throw ApiError.notFound('Community not found');

  if (status === 'approved') {
    if (community.status === 'approved') return ok(res, clean(await findCommunityWithCreator(community._id)));

    const now = new Date();
    await Membership.updateOne(
      { user: community.createdBy, community: community._id },
      { $set: { role: 'admin', status: 'approved', joinedAt: now }, $setOnInsert: { requestedAt: now } },
      { upsert: true }
    );
    const memberCount = await Membership.countDocuments({ community: community._id, status: 'approved' });
    await Community.updateOne(
      { _id: community._id },
      { $set: { status: 'approved', rejectionReason: '', memberCount, lastActivityAt: now } }
    );
    await notify({
      recipients: community.createdBy,
      actor: req.user._id,
      type: 'community_approved',
      message: `Your community "${community.name}" has been approved!`,
      link: `/c/${community.slug}`,
      refModel: 'Community',
      refId: community._id,
    });
  } else {
    // Rejecting a live community would silently cut every member off; delete it instead.
    if (community.status !== 'pending') throw ApiError.badRequest('Only pending requests can be rejected');
    const reason = rejectionReason || '';
    await Community.updateOne({ _id: community._id }, { $set: { status: 'rejected', rejectionReason: reason } });
    await notify({
      recipients: community.createdBy,
      actor: req.user._id,
      type: 'community_rejected',
      message: reason
        ? `Your community "${community.name}" was not approved. Reason: ${reason}`
        : `Your community "${community.name}" was not approved.`,
      link: '/communities/new',
      refModel: 'Community',
      refId: community._id,
    });
  }

  return ok(res, clean(await findCommunityWithCreator(community._id)));
}

export async function deleteCommunity(req, res) {
  const community = await Community.findById(req.params.id).select('_id coverImageUrl').lean();
  if (!community) throw ApiError.notFound('Community not found');
  const communityId = community._id;

  const [postIds, eventIds, postImages, eventCovers] = await Promise.all([
    Post.distinct('_id', { community: communityId }),
    Event.distinct('_id', { community: communityId }),
    Post.distinct('images', { community: communityId }),
    Event.distinct('coverImageUrl', { community: communityId }),
  ]);

  await Promise.all([
    Membership.deleteMany({ community: communityId }),
    Post.deleteMany({ community: communityId }),
    Comment.deleteMany({ community: communityId }),
    Event.deleteMany({ community: communityId }),
    Report.deleteMany({ $or: [{ community: communityId }, { targetType: 'community', targetId: communityId }] }),
    Notification.deleteMany({ refId: { $in: [communityId, ...postIds, ...eventIds] } }),
  ]);
  await Community.deleteOne({ _id: communityId });
  // Best effort: uploaded photos of the community, its posts and events (never throws).
  removeImages([community.coverImageUrl, ...postImages, ...eventCovers].filter(Boolean));

  return ok(res, null);
}

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

export async function listUsers(req, res) {
  const { search, role, status } = req.query;
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (role) filter.role = role;
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [rows, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  const ids = rows.map((u) => u._id);
  const [communityCounts, postCounts] = ids.length
    ? await Promise.all([
        Membership.aggregate([
          { $match: { user: { $in: ids }, status: 'approved' } },
          { $group: { _id: '$user', count: { $sum: 1 } } },
        ]),
        Post.aggregate([{ $match: { author: { $in: ids } } }, { $group: { _id: '$author', count: { $sum: 1 } } }]),
      ])
    : [[], []];
  const toMap = (list) => new Map(list.map((r) => [String(r._id), r.count]));
  const communityMap = toMap(communityCounts);
  const postMap = toMap(postCounts);

  const data = rows.map((u) => ({
    ...clean(u),
    communityCount: communityMap.get(String(u._id)) || 0,
    postCount: postMap.get(String(u._id)) || 0,
  }));
  return paginated(res, data, { page, limit, total });
}

export async function updateUser(req, res) {
  if (String(req.params.id) === String(req.user._id)) {
    throw ApiError.badRequest("You can't change your own account here");
  }
  const target = await User.findById(req.params.id).select('email').lean();
  if (!target) throw ApiError.notFound('User not found');
  if (isProtectedDemoAccount(target.email)) throw ApiError.forbidden(DEMO_PROTECTED_MESSAGE);

  const update = {};
  if (req.body.status !== undefined) update.status = req.body.status;
  if (req.body.role !== undefined) update.role = req.body.role;

  const user = await User.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: 'after', runValidators: true });
  if (!user) throw ApiError.notFound('User not found');
  return ok(res, user.toJSON());
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

const DUPLICATE_CATEGORY = 'A category with this name already exists';

function categorySlug(name) {
  const slug = slugify(name);
  if (!slug) throw ApiError.badRequest('Category name must include letters or numbers');
  return slug;
}

async function saveCategory(doc) {
  try {
    await doc.save();
  } catch (err) {
    if (err?.code === 11000) throw ApiError.conflict(DUPLICATE_CATEGORY);
    throw err;
  }
  return doc;
}

export async function listCategories(req, res) {
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  const rows = await Category.find(filter).collation({ locale: 'en' }).sort({ type: 1, name: 1 }).lean();
  return ok(res, rows.map(clean));
}

export async function createCategory(req, res) {
  const { name, type, description, icon, isActive } = req.body;
  const slug = categorySlug(name);
  if (await Category.exists({ type, slug })) throw ApiError.conflict(DUPLICATE_CATEGORY);
  const category = await saveCategory(new Category({ name, slug, type, description, icon, isActive }));
  return created(res, category.toJSON());
}

export async function updateCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');

  for (const key of ['name', 'type', 'description', 'icon', 'isActive']) {
    if (req.body[key] !== undefined) category[key] = req.body[key];
  }
  if (category.isModified('name') || category.isModified('type')) {
    category.slug = categorySlug(category.name);
    const clash = await Category.exists({ _id: { $ne: category._id }, type: category.type, slug: category.slug });
    if (clash) throw ApiError.conflict(DUPLICATE_CATEGORY);
  }
  await saveCategory(category);
  return ok(res, category.toJSON());
}

export async function deleteCategory(req, res) {
  const category = await Category.findByIdAndDelete(req.params.id).lean();
  if (!category) throw ApiError.notFound('Category not found');
  return ok(res, null);
}
