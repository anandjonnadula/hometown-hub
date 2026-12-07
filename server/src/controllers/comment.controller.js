import { Post, Comment, Community } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginated, parsePagination } from '../utils/http.js';
import { getMembership, canModerate } from '../services/access.js';
import { notify } from '../services/notificationService.js';
import { USER_PUBLIC_FIELDS } from '../utils/fields.js';
import { loadPostContext, ensureCommunityAccess, sameId } from './post.controller.js';

const COMMENT_NOT_FOUND = 'This comment was not found. It may have been removed.';
const AUTHOR_POPULATE = { path: 'author', select: USER_PUBLIC_FIELDS };

function cleanLean(comment) {
  if (!comment) return comment;
  const out = { ...comment };
  delete out.__v;
  delete out.id;
  return out;
}

function snippet(text, max = 60) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}...` : clean;
}

/** Loads a comment and the community of its post, plus the viewer's moderation rights. */
async function loadCommentContext(req) {
  const comment = await Comment.findById(req.params.id);
  if (!comment) throw ApiError.notFound(COMMENT_NOT_FOUND);
  const post = await Post.findById(comment.post).select('community author isHidden').lean();
  const communityId = post?.community ?? comment.community;
  const community = await Community.findById(communityId).lean();
  if (!community) throw ApiError.notFound(COMMENT_NOT_FOUND);
  const membership = await getMembership(req.user?._id, community._id);
  return {
    comment,
    post,
    community,
    membership,
    isModerator: canModerate(req.user, membership),
    isAuthor: sameId(comment.author, req.user?._id),
  };
}

/** GET /posts/:id/comments */
export async function listComments(req, res) {
  const { post, isModerator } = await loadPostContext(req, req.params.id, { level: 'view', hidden: 'author' });
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });

  const filter = { post: post._id };
  if (!isModerator) filter.isHidden = false;

  const [comments, total] = await Promise.all([
    Comment.find(filter).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit).populate(AUTHOR_POPULATE).lean(),
    Comment.countDocuments(filter),
  ]);
  return paginated(res, comments.map(cleanLean), { page, limit, total });
}

/** POST /posts/:id/comments */
export async function addComment(req, res) {
  const { post, community } = await loadPostContext(req, req.params.id, { level: 'member', hidden: 'moderator' });
  const { content } = req.body;

  const comment = await Comment.create({
    post: post._id,
    community: community._id,
    author: req.user._id,
    content,
  });

  await Promise.all([
    Post.updateOne({ _id: post._id }, { $inc: { commentCount: 1 } }),
    Community.updateOne({ _id: community._id }, { $set: { lastActivityAt: new Date() } }),
  ]);

  await notify({
    recipients: post.author,
    actor: req.user._id,
    type: 'comment',
    message: `${req.user.name} commented on your post: "${snippet(content)}"`,
    link: `/posts/${post._id}`,
    refModel: 'Post',
    refId: post._id,
  });

  await comment.populate(AUTHOR_POPULATE);
  return created(res, comment.toJSON());
}

/** DELETE /comments/:id */
export async function deleteComment(req, res) {
  const { comment, isModerator, isAuthor } = await loadCommentContext(req);
  if (!isAuthor && !isModerator) {
    if (comment.isHidden) throw ApiError.notFound(COMMENT_NOT_FOUND);
    throw ApiError.forbidden('You can only delete your own comments');
  }

  const removed = await Comment.findOneAndDelete({ _id: comment._id }).select('post isHidden').lean();
  if (!removed) throw ApiError.notFound(COMMENT_NOT_FOUND);
  // commentCount counts visible comments only, so a hidden comment was already left out.
  if (!removed.isHidden) {
    await Post.updateOne({ _id: removed.post, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });
  }
  return ok(res, null);
}

/** PATCH /comments/:id/hide */
export async function toggleHideComment(req, res) {
  const { comment, community } = await loadCommentContext(req);
  await ensureCommunityAccess(req.user, community, 'moderator');

  const value = typeof req.body?.isHidden === 'boolean' ? req.body.isHidden : !comment.isHidden;
  const before = await Comment.findOneAndUpdate(
    { _id: comment._id },
    { $set: { isHidden: value } },
    { returnDocument: 'before', projection: { isHidden: 1, post: 1 } }
  ).lean();
  if (!before) throw ApiError.notFound(COMMENT_NOT_FOUND);
  // commentCount counts visible comments only: adjust it when the state really changed.
  if (Boolean(before.isHidden) !== value) {
    await Post.updateOne(
      value ? { _id: before.post, commentCount: { $gt: 0 } } : { _id: before.post },
      { $inc: { commentCount: value ? -1 : 1 } }
    );
  }
  const updated = await Comment.findById(comment._id).populate(AUTHOR_POPULATE);
  if (!updated) throw ApiError.notFound(COMMENT_NOT_FOUND);
  return ok(res, updated.toJSON());
}
