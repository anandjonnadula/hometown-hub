import { Post, Comment, Community, Membership, Notification } from '../models/index.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginated, parsePagination } from '../utils/http.js';
import {
  resolveCommunity,
  assertCommunityAccess,
  getMembership,
  canModerate,
  getCommunityMemberIds,
} from '../services/access.js';
import { toPostDTO, POST_POPULATE } from '../services/serializers.js';
import { notify } from '../services/notificationService.js';
import { saveImages, removeImages } from '../services/uploadService.js';

const POST_NOT_FOUND = 'This post was not found. It may have been removed.';

const sameId = (a, b) => a != null && b != null && String(a?._id ?? a) === String(b?._id ?? b);

/**
 * Optional-auth read routes: a suspended account gets guest visibility, matching
 * GET /auth/session (null for suspended accounts). requireAuth still answers 403 elsewhere.
 */
export function guestIfSuspended(req, _res, next) {
  if (req.user?.status === 'suspended') req.user = undefined;
  next();
}

/**
 * Like assertCommunityAccess, but guests who are refused get a 401 (please log in)
 * instead of a 403, so the client can send them to the login page.
 */
export async function ensureCommunityAccess(user, community, level) {
  try {
    return await assertCommunityAccess(user, community, level);
  } catch (err) {
    if ((!user || user.status === 'suspended') && err instanceof ApiError && err.status === 403) throw ApiError.unauthorized();
    throw err;
  }
}

/**
 * Loads a post and its community and checks the viewer's access.
 * - level: minimum community access ('view' | 'member' | 'moderator'), or null to skip the check
 * - hidden: who may still reach a hidden post: 'author' (author or moderator) or 'moderator'
 * Returns { post, community, membership, isModerator, isAuthor }.
 */
export async function loadPostContext(req, postId, { level = 'view', hidden = 'author' } = {}) {
  const post = await Post.findById(postId);
  if (!post) throw ApiError.notFound(POST_NOT_FOUND);
  const community = await Community.findById(post.community).lean();
  if (!community) throw ApiError.notFound(POST_NOT_FOUND);

  const user = req.user;
  const membership = level
    ? await ensureCommunityAccess(user, community, level)
    : await getMembership(user?._id, community._id);
  const isModerator = canModerate(user, membership);
  const isAuthor = sameId(post.author, user?._id);

  if (post.isHidden && !isModerator && !(hidden === 'author' && isAuthor)) {
    throw ApiError.notFound(POST_NOT_FOUND);
  }
  return { post, community, membership, isModerator, isAuthor };
}

async function populated(post, viewerId) {
  await post.populate(POST_POPULATE);
  return toPostDTO(post, viewerId);
}

/** GET /feed */
export async function getFeed(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const memberships = await Membership.find({ user: req.user._id, status: 'approved' }).select('community').lean();
  const communityIds = memberships.length
    ? await Community.find({ _id: { $in: memberships.map((m) => m.community) }, status: 'approved' }).distinct('_id')
    : [];

  if (!communityIds.length) return paginated(res, [], { page, limit, total: 0 });

  const filter = { community: { $in: communityIds }, isHidden: false };
  const [posts, total] = await Promise.all([
    Post.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate(POST_POPULATE).lean(),
    Post.countDocuments(filter),
  ]);
  return paginated(
    res,
    posts.map((p) => toPostDTO(p, req.user._id)),
    { page, limit, total }
  );
}

/** GET /communities/:id/posts */
export async function listCommunityPosts(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  const membership = await ensureCommunityAccess(req.user, community, 'view');
  const isModerator = canModerate(req.user, membership);
  const { page, limit, skip } = parsePagination(req.query);

  const filter = { community: community._id };
  if (req.query.type) filter.type = req.query.type;
  if (!isModerator) filter.isHidden = false;

  const [posts, total] = await Promise.all([
    Post.find(filter)
      .sort({ isPinned: -1, createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate(POST_POPULATE)
      .lean(),
    Post.countDocuments(filter),
  ]);
  return paginated(
    res,
    posts.map((p) => toPostDTO(p, req.user?._id)),
    { page, limit, total }
  );
}

/**
 * Middleware for POST /communities/:id/posts, placed before multer: resolves the community and
 * checks posting rights, so a non-member's images are never read into memory. Answers the same
 * 404/403 the controller would, and hands the result to createPost.
 */
export async function checkCanPost(req, _res, next) {
  req.postAccess = await resolvePostAccess(req);
  return next();
}

async function resolvePostAccess(req) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  const membership = await ensureCommunityAccess(req.user, community, 'member');
  return { community, membership };
}

/** POST /communities/:id/posts */
export async function createPost(req, res) {
  const { community, membership } = req.postAccess || (await resolvePostAccess(req));
  const { content, type, tags, category } = req.body;
  const files = req.files || [];

  if (type === 'announcement' && !canModerate(req.user, membership)) {
    throw ApiError.forbidden('Only moderators and admins can post announcements');
  }
  if (!content && !files.length) throw ApiError.badRequest('Write something or add a photo');

  const images = files.length ? await saveImages(files, 'posts') : [];
  const post = await Post.create({
    community: community._id,
    author: req.user._id,
    type,
    content,
    images,
    tags,
    category,
  });

  await Community.updateOne({ _id: community._id }, { $inc: { postCount: 1 }, $set: { lastActivityAt: new Date() } });

  if (type === 'announcement') {
    const recipients = await getCommunityMemberIds(community._id);
    await notify({
      recipients,
      actor: req.user._id,
      type: 'announcement',
      message: `${req.user.name} posted an announcement in ${community.name}`,
      link: `/posts/${post._id}`,
      refModel: 'Post',
      refId: post._id,
    });
  }

  return created(res, await populated(post, req.user._id));
}

/** GET /posts/:id */
export async function getPost(req, res) {
  const { post } = await loadPostContext(req, req.params.id, { level: 'view', hidden: 'author' });
  return ok(res, await populated(post, req.user?._id));
}

/** PUT /posts/:id */
export async function updatePost(req, res) {
  const post = await Post.findById(req.params.id);
  if (!post) throw ApiError.notFound(POST_NOT_FOUND);
  if (!sameId(post.author, req.user._id)) throw ApiError.forbidden('You can only edit your own posts');
  const community = await Community.findById(post.community).lean();
  if (!community) throw ApiError.notFound(POST_NOT_FOUND);
  await ensureCommunityAccess(req.user, community, 'view');

  const { content, tags, category } = req.body;
  if (content !== undefined) {
    if (!content && !(post.images || []).length) throw ApiError.badRequest('Write something or add a photo');
    post.content = content;
  }
  if (tags !== undefined) post.tags = tags;
  if (category !== undefined) post.category = category;
  post.editedAt = new Date();
  await post.save();

  return ok(res, await populated(post, req.user._id));
}

/** DELETE /posts/:id */
export async function deletePost(req, res) {
  const { post, community, isModerator, isAuthor } = await loadPostContext(req, req.params.id, {
    level: null,
    hidden: 'author',
  });
  if (!isAuthor && !isModerator) throw ApiError.forbidden('You can only delete your own posts');

  const removed = await Post.findOneAndDelete({ _id: post._id }).select('isHidden images').lean();
  if (!removed) throw ApiError.notFound(POST_NOT_FOUND);

  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    // postCount counts visible posts only, so a hidden post was already left out.
    removed.isHidden
      ? null
      : Community.updateOne({ _id: community._id, postCount: { $gt: 0 } }, { $inc: { postCount: -1 } }),
    Notification.deleteMany({ refModel: 'Post', refId: post._id }),
    // Best effort: the uploaded photos go with the post (never fails the request).
    removeImages(removed.images),
  ]);
  return ok(res, null);
}

/** POST /posts/:id/like */
export async function toggleLike(req, res) {
  const { post } = await loadPostContext(req, req.params.id, { level: 'member', hidden: 'moderator' });
  const uid = req.user._id;
  const opts = { returnDocument: 'after', projection: { likeCount: 1 } };

  let liked = null;
  let updated = null;
  // Retry a couple of times in case another request toggles between our two atomic steps.
  for (let attempt = 0; attempt < 3 && liked === null; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    updated = await Post.findOneAndUpdate(
      { _id: post._id, likes: { $ne: uid } },
      { $addToSet: { likes: uid }, $inc: { likeCount: 1 } },
      opts
    );
    if (updated) {
      liked = true;
      break;
    }
    // eslint-disable-next-line no-await-in-loop
    updated = await Post.findOneAndUpdate(
      { _id: post._id, likes: uid, likeCount: { $gt: 0 } },
      { $pull: { likes: uid }, $inc: { likeCount: -1 } },
      opts
    );
    if (!updated) {
      // Count was already 0 (out of sync): remove the like without going negative.
      // eslint-disable-next-line no-await-in-loop
      updated = await Post.findOneAndUpdate({ _id: post._id, likes: uid }, { $pull: { likes: uid } }, opts);
    }
    if (updated) liked = false;
  }

  if (liked === null) {
    if (!(await Post.exists({ _id: post._id }))) throw ApiError.notFound(POST_NOT_FOUND);
    throw ApiError.conflict('Could not update your like. Please try again.');
  }

  if (liked && !sameId(post.author, uid)) {
    const already = await Notification.exists({ type: 'like', actor: uid, refModel: 'Post', refId: post._id });
    if (!already) {
      await notify({
        recipients: post.author,
        actor: uid,
        type: 'like',
        message: `${req.user.name} liked your post`,
        link: `/posts/${post._id}`,
        refModel: 'Post',
        refId: post._id,
      });
    }
  }

  return ok(res, { liked, likeCount: Math.max(0, updated.likeCount) });
}

/**
 * POST /posts/:id/share (logged in). Counts a share. The client builds the link it copies
 * from its own origin and only uses shareCount; `url` is kept for API clients.
 */
export async function sharePost(req, res) {
  const { post } = await loadPostContext(req, req.params.id, { level: 'view', hidden: 'author' });
  const updated = await Post.findOneAndUpdate(
    { _id: post._id },
    { $inc: { shareCount: 1 } },
    { returnDocument: 'after', projection: { shareCount: 1 } }
  );
  if (!updated) throw ApiError.notFound(POST_NOT_FOUND);
  const base = env.clientUrls[0] || '';
  return ok(res, { shareCount: updated.shareCount, url: `${base}/posts/${post._id}` });
}

/** PATCH /posts/:id/pin and PATCH /posts/:id/hide */
function moderationToggle(field) {
  return async function toggle(req, res) {
    const { post } = await loadPostContext(req, req.params.id, { level: 'moderator', hidden: 'moderator' });
    const value = typeof req.body?.[field] === 'boolean' ? req.body[field] : !post[field];
    const before = await Post.findOneAndUpdate(
      { _id: post._id },
      { $set: { [field]: value } },
      { returnDocument: 'before', projection: { [field]: 1, community: 1 } }
    ).lean();
    if (!before) throw ApiError.notFound(POST_NOT_FOUND);
    // community.postCount counts visible posts only: adjust it when visibility really changed.
    if (field === 'isHidden' && Boolean(before.isHidden) !== value) {
      await Community.updateOne(
        value ? { _id: before.community, postCount: { $gt: 0 } } : { _id: before.community },
        { $inc: { postCount: value ? -1 : 1 } }
      );
    }
    const updated = await Post.findById(post._id);
    if (!updated) throw ApiError.notFound(POST_NOT_FOUND);
    return ok(res, await populated(updated, req.user._id));
  };
}

export const togglePin = moderationToggle('isPinned');
export const toggleHide = moderationToggle('isHidden');

// re-exported for the comment controller
export { POST_NOT_FOUND, sameId };
