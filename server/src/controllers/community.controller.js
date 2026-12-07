import { Community, Membership, Event, Post, Category } from '../models/index.js';
import { upcomingEventFilter } from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginated, parsePagination, escapeRegex } from '../utils/http.js';
import { USER_PUBLIC_FIELDS } from '../utils/fields.js';
import { uniqueSlug, slugify } from '../utils/slugify.js';
import {
  resolveCommunity,
  getMembership,
  assertCommunityAccess,
  isPlatformAdmin,
  canView,
  canModerate,
  isCommunityAdmin,
} from '../services/access.js';
import { withMyMembership } from '../services/serializers.js';
import { saveImage } from '../services/uploadService.js';
import { queryMembers, approveAllPending } from './membership.controller.js';

const SORTS = {
  popular: { memberCount: -1, createdAt: -1, _id: -1 },
  newest: { createdAt: -1, _id: -1 },
  active: { lastActivityAt: -1, _id: -1 },
};

const SUGGESTED_LIMIT = 8;

/** Case-insensitive, whitespace tolerant exact match. */
const exactInsensitive = (value) => new RegExp(`^\\s*${escapeRegex(String(value).trim())}\\s*$`, 'i');

const norm = (v) => String(v ?? '').trim().toLowerCase();

/** Removes internal fields from a lean community. */
function cleanCommunity(c) {
  if (!c) return c;
  const out = { ...c };
  delete out.__v;
  delete out.id;
  return out;
}

function communityJSON(doc) {
  return cleanCommunity(typeof doc.toJSON === 'function' ? doc.toJSON() : doc);
}

// ---------- GET /communities ----------

export async function listCommunities(req, res) {
  const { search, state, city, category, sort = 'popular' } = req.query;
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12, maxLimit: 50 });

  const filter = { status: 'approved' };
  if (state) filter['location.state'] = exactInsensitive(state);
  if (city) filter['location.city'] = exactInsensitive(city);
  if (category) filter.category = exactInsensitive(category);
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { name: rx },
      { 'location.city': rx },
      { 'location.village': rx },
      { 'location.district': rx },
      { 'location.state': rx },
      { tags: rx },
    ];
  }

  const [items, total] = await Promise.all([
    Community.find(filter)
      .sort(SORTS[sort] || SORTS.popular)
      .skip(skip)
      .limit(limit)
      .lean(),
    Community.countDocuments(filter),
  ]);

  // withMyMembership only strips __v for logged-in viewers, so clean first.
  const data = await withMyMembership(items.map(cleanCommunity), req.user?._id);
  return paginated(res, data, { page, limit, total });
}

// ---------- GET /communities/suggested ----------

const MATCH_FIELDS = [
  { key: 'village', weight: 4, reason: (v) => `Matches your hometown ${v}` },
  { key: 'city', weight: 3, reason: (v) => `Matches your hometown ${v}` },
  { key: 'district', weight: 2, reason: (v) => `In your home district ${v}` },
  { key: 'state', weight: 1, reason: (v) => `In your home state ${v}` },
];

export async function suggestedCommunities(req, res) {
  const userId = req.user._id;
  const hometown = req.user.hometown || {};

  const mine = await Membership.find({ user: userId, status: { $in: ['approved', 'pending', 'banned'] } })
    .select('community')
    .lean();
  const excluded = mine.map((m) => m.community);

  const fields = MATCH_FIELDS.map((f) => ({ ...f, value: String(hometown[f.key] ?? '').trim() })).filter((f) => f.value);

  let matched = [];
  if (fields.length) {
    const scoreTerms = fields.map((f) => ({
      $cond: [
        { $eq: [{ $toLower: { $trim: { input: { $ifNull: [`$location.${f.key}`, ''] } } } }, f.value.toLowerCase()] },
        f.weight,
        0,
      ],
    }));
    matched = await Community.aggregate([
      {
        $match: {
          status: 'approved',
          _id: { $nin: excluded },
          $or: fields.map((f) => ({ [`location.${f.key}`]: exactInsensitive(f.value) })),
        },
      },
      { $addFields: { _score: { $add: scoreTerms } } },
      { $match: { _score: { $gt: 0 } } },
      { $sort: { _score: -1, memberCount: -1, createdAt: -1, _id: 1 } },
      { $limit: SUGGESTED_LIMIT },
    ]);
  }

  const withReason = matched.map((c) => {
    const { _score, ...rest } = c;
    const best = fields.find((f) => norm(c.location?.[f.key]) === f.value.toLowerCase());
    return { ...rest, matchReason: best ? best.reason(best.value) : undefined };
  });

  let filler = [];
  if (withReason.length < SUGGESTED_LIMIT) {
    filler = await Community.find({ status: 'approved', _id: { $nin: [...excluded, ...matched.map((c) => c._id)] } })
      .sort(SORTS.popular)
      .limit(SUGGESTED_LIMIT - withReason.length)
      .lean();
  }

  const all = [...withReason, ...filler].map((c) => {
    const out = cleanCommunity(c);
    if (out.matchReason === undefined) delete out.matchReason;
    return out;
  });
  const data = await withMyMembership(all, userId);
  return ok(res, data);
}

// ---------- GET /communities/filters ----------

function uniqueSorted(values) {
  const seen = new Map();
  for (const raw of values) {
    const v = String(raw ?? '').trim();
    if (!v) continue;
    const key = v.toLowerCase();
    if (!seen.has(key)) seen.set(key, v);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

export async function communityFilters(_req, res) {
  const [states, categories] = await Promise.all([
    Community.distinct('location.state', { status: 'approved' }),
    Community.distinct('category', { status: 'approved' }),
  ]);
  return ok(res, { states: uniqueSorted(states), categories: uniqueSorted(categories) });
}

// ---------- Categories ----------

const DEFAULT_CATEGORY = 'Village';

function unknownCategory(value) {
  const message = `"${value}" is not one of our community categories. Please choose one from the list`;
  return ApiError.badRequest(message, [{ field: 'category', message }]);
}

/**
 * Turns a requested category into the canonical name of an active community Category,
 * matching its name or slug case-insensitively. Throws 400 for anything else.
 * `current` (the community's saved category) is accepted unchanged, even if that category
 * was deactivated later, so editing other details never forces a category change.
 * A fresh install with no community categories at all accepts any text, so communities can
 * still be requested before an admin sets categories up.
 */
async function resolveCategory(value, { current } = {}) {
  const text = String(value ?? '').trim();
  if (current !== undefined && norm(text) === norm(current)) return current;
  const slug = slugify(text);
  const match = await Category.findOne({
    type: 'community',
    isActive: true,
    $or: [{ name: exactInsensitive(text) }, ...(slug ? [{ slug }] : [])],
  })
    .select('name')
    .lean();
  if (match) return match.name;
  if (!(await Category.exists({ type: 'community' }))) return text;
  throw unknownCategory(text);
}

/** Category for a new community that did not choose one: Village when active, else the first active one. */
async function defaultCategory() {
  const active = await Category.find({ type: 'community', isActive: true })
    .collation({ locale: 'en' })
    .sort({ name: 1 })
    .select('name')
    .lean();
  const preferred = active.find((c) => norm(c.name) === norm(DEFAULT_CATEGORY));
  return (preferred || active[0])?.name || DEFAULT_CATEGORY;
}

// ---------- POST /communities ----------

async function createWithUniqueSlug(data) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const slug = await uniqueSlug(Community, data.name);
    try {
      // eslint-disable-next-line no-await-in-loop
      return await Community.create({ ...data, slug });
    } catch (err) {
      const slugClash = err?.code === 11000 && Object.keys(err.keyValue || err.keyPattern || {}).includes('slug');
      if (!slugClash) throw err;
    }
  }
  throw ApiError.conflict('A community with a similar name was just created. Please try again');
}

export async function createCommunity(req, res) {
  const body = req.body;
  const admin = isPlatformAdmin(req.user);

  // Check everything before storing the cover, so a refused request leaves no orphan upload.
  const duplicate = await Community.exists({ createdBy: req.user._id, status: 'pending', name: exactInsensitive(body.name) });
  if (duplicate) throw ApiError.conflict('You already have a pending request with this name');
  const category = body.category ? await resolveCategory(body.category) : await defaultCategory();

  const coverImageUrl = req.file ? await saveImage(req.file, 'communities') : '';

  const community = await createWithUniqueSlug({
    name: body.name,
    description: body.description,
    location: body.location,
    category,
    tags: body.tags || [],
    rules: body.rules || [],
    privacy: body.privacy || 'public',
    coverImageUrl,
    status: admin ? 'approved' : 'pending',
    createdBy: req.user._id,
    memberCount: admin ? 1 : 0,
    lastActivityAt: new Date(),
  });

  if (admin) {
    try {
      await Membership.create({
        user: req.user._id,
        community: community._id,
        role: 'admin',
        status: 'approved',
        joinedAt: new Date(),
        requestedAt: new Date(),
      });
    } catch (err) {
      await Community.deleteOne({ _id: community._id });
      throw err;
    }
  }

  return created(res, communityJSON(community));
}

// ---------- GET /communities/:slug ----------

export async function getCommunity(req, res) {
  const user = req.user;
  const community = await resolveCommunity(req.params.slug);

  const admin = isPlatformAdmin(user);
  if (community.status !== 'approved' && !admin && String(community.createdBy) !== String(user?._id)) {
    throw ApiError.notFound('Community not found');
  }

  const membership = await getMembership(user?._id, community._id);
  const active = user?.status !== 'suspended';
  const viewable = canView(user, community, membership);
  const moderator = Boolean(user) && active && canModerate(user, membership);
  const isAdmin = Boolean(user) && active && isCommunityAdmin(user, membership);
  const canPost =
    Boolean(user) && active && (admin || (community.status === 'approved' && membership?.status === 'approved'));

  const now = new Date();
  const [upcomingEvents, posts, team] = await Promise.all([
    Event.countDocuments({ community: community._id, ...upcomingEventFilter(now) }),
    Post.countDocuments({ community: community._id, isHidden: { $ne: true } }),
    queryMembers(community._id, { status: 'approved', roles: ['admin', 'moderator'], limit: 50 }),
    community.populate('createdBy', USER_PUBLIC_FIELDS),
  ]);

  return ok(res, {
    community: communityJSON(community),
    membership: membership ? { role: membership.role, status: membership.status } : null,
    permissions: { canView: viewable, canPost, canModerate: moderator, isAdmin },
    stats: { upcomingEvents, posts, members: community.memberCount },
    team: team.items,
  });
}

// ---------- PUT /communities/:id ----------

export async function updateCommunity(req, res) {
  const community = await resolveCommunity(req.params.id);
  await assertCommunityAccess(req.user, community, 'moderator');
  const body = req.body;
  const wasApprovalRequired = community.privacy === 'approval_required';

  if (body.category !== undefined) {
    community.category = await resolveCategory(body.category, { current: community.category });
  }
  for (const key of ['name', 'description', 'tags', 'rules', 'privacy']) {
    if (body[key] !== undefined) community[key] = body[key];
  }

  if (body.location) {
    const current = community.location?.toObject ? community.location.toObject() : { ...(community.location || {}) };
    const merged = { ...current };
    for (const [k, v] of Object.entries(body.location)) {
      if (v !== undefined) merged[k] = v;
    }
    if (!String(merged.city || '').trim()) throw ApiError.badRequest('City is required', [{ field: 'location.city', message: 'City is required' }]);
    if (!String(merged.state || '').trim()) throw ApiError.badRequest('State is required', [{ field: 'location.state', message: 'State is required' }]);
    community.location = merged;
  }

  if (req.file) {
    community.coverImageUrl = await saveImage(req.file, 'communities');
  } else if (body.removeCover) {
    community.coverImageUrl = '';
  }

  await community.save();

  // Opening the community up lets everyone who was waiting in.
  if (wasApprovalRequired && community.privacy === 'public') {
    const { memberCount } = await approveAllPending(community, req.user._id);
    if (memberCount !== null) community.memberCount = memberCount;
  }

  return ok(res, communityJSON(community));
}
