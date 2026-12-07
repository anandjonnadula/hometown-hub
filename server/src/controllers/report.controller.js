import { Report, Post, Comment, User, Community, Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { created, ok, paginated, parsePagination } from '../utils/http.js';
import { USER_PUBLIC_FIELDS, COMMUNITY_SUMMARY_FIELDS } from '../utils/fields.js';
import {
  resolveCommunity,
  assertCommunityAccess,
  getMembership,
  canModerate,
  canView,
  isPlatformAdmin,
} from '../services/access.js';
import { notify } from '../services/notificationService.js';
import { removeImages } from '../services/uploadService.js';

const USER_SUMMARY_KEYS = ['_id', ...USER_PUBLIC_FIELDS.split(' ')];
const sameId = (a, b) => a != null && b != null && String(a?._id ?? a) === String(b?._id ?? b);
const uniqueIds = (ids) => [...new Set(ids.filter(Boolean).map(String))];

function pick(obj, keys) {
  if (!obj) return null;
  const out = {};
  for (const key of keys) if (obj[key] !== undefined) out[key] = obj[key];
  return out;
}

const toUserSummary = (user) => pick(user, USER_SUMMARY_KEYS);

function plain(doc) {
  if (!doc) return doc;
  return typeof doc.toObject === 'function' ? doc.toObject({ virtuals: false, versionKey: false }) : { ...doc };
}

/**
 * Converts reports (documents or lean objects) into Report DTOs:
 * reporter/resolvedBy as UserSummary, community as CommunitySummary and a `target` preview
 * (null when the target has been deleted). Targets are batch-loaded by type.
 */
export async function toReportDTOs(rawReports) {
  const reports = rawReports.map(plain);
  if (!reports.length) return [];

  const idsOf = (type) => uniqueIds(reports.filter((r) => r.targetType === type).map((r) => r.targetId));
  const postIds = idsOf('post');
  const commentIds = idsOf('comment');
  const userIds = uniqueIds([
    ...reports.flatMap((r) => [r.reporter?._id ?? r.reporter, r.resolvedBy?._id ?? r.resolvedBy]),
    ...idsOf('user'),
  ]);
  const communityIds = uniqueIds([...reports.map((r) => r.community?._id ?? r.community), ...idsOf('community')]);

  const [posts, comments, users, communities] = await Promise.all([
    postIds.length
      ? Post.find({ _id: { $in: postIds } })
          .select('content images author isHidden')
          .populate('author', USER_PUBLIC_FIELDS)
          .lean()
      : [],
    commentIds.length
      ? Comment.find({ _id: { $in: commentIds } })
          .select('content post author isHidden')
          .populate('author', USER_PUBLIC_FIELDS)
          .lean()
      : [],
    userIds.length ? User.find({ _id: { $in: userIds } }).select(`${USER_PUBLIC_FIELDS} status`).lean() : [],
    communityIds.length ? Community.find({ _id: { $in: communityIds } }).select(COMMUNITY_SUMMARY_FIELDS).lean() : [],
  ]);

  const byId = (rows) => new Map(rows.map((row) => [String(row._id), row]));
  const postMap = byId(posts);
  const commentMap = byId(comments);
  const userMap = byId(users);
  const communityMap = byId(communities);

  const previewTarget = (r) => {
    const id = String(r.targetId);
    switch (r.targetType) {
      case 'post': {
        const p = postMap.get(id);
        return p ? { _id: p._id, content: p.content, images: p.images || [], author: toUserSummary(p.author), isHidden: p.isHidden } : null;
      }
      case 'comment': {
        const c = commentMap.get(id);
        return c ? { _id: c._id, content: c.content, post: c.post, author: toUserSummary(c.author), isHidden: c.isHidden } : null;
      }
      case 'user': {
        const u = userMap.get(id);
        return u ? { ...toUserSummary(u), status: u.status } : null;
      }
      case 'community':
        return communityMap.get(id) || null;
      default:
        return null;
    }
  };

  const userRef = (ref) => {
    const id = ref?._id ?? ref;
    return id ? toUserSummary(userMap.get(String(id))) : null;
  };

  return reports.map((r) => {
    const communityId = r.community?._id ?? r.community;
    return {
      _id: r._id,
      reporter: userRef(r.reporter),
      targetType: r.targetType,
      targetId: r.targetId,
      target: previewTarget(r),
      community: communityId ? communityMap.get(String(communityId)) || null : null,
      reason: r.reason,
      details: r.details || '',
      status: r.status,
      resolution: r.resolution || '',
      resolvedBy: userRef(r.resolvedBy),
      resolvedAt: r.resolvedAt || null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  });
}

export async function toReportDTO(report) {
  const [dto] = await toReportDTOs([report]);
  return dto || null;
}

/* ------------------------------------------------------------------ */
/* POST /reports                                                       */
/* ------------------------------------------------------------------ */

const NOT_FOUND_MESSAGES = {
  post: "We couldn't find that post. It may have been removed.",
  comment: "We couldn't find that comment. It may have been removed.",
  user: "We couldn't find that user.",
  community: "We couldn't find that community.",
};

/**
 * Whether the user can see a post or comment: they must be able to view its community
 * (not banned, member of an approval_required community, ...), and hidden content
 * (or a comment on a hidden post) is only visible to moderators and, for a post, its author.
 */
async function canSeeContent(user, targetType, target) {
  const targetCommunity = await Community.findById(target.community).lean();
  if (!targetCommunity) return false;
  const membership = await getMembership(user._id, targetCommunity._id);
  if (!canView(user, targetCommunity, membership)) return false;
  if (canModerate(user, membership)) return true;
  if (target.isHidden) return false;
  if (targetType === 'comment') {
    const parent = await Post.findById(target.post).select('author isHidden').lean();
    if (!parent) return false;
    if (parent.isHidden && !sameId(parent.author, user._id)) return false;
  }
  return true;
}

export async function createReport(req, res) {
  const { targetType, targetId, reason, details } = req.body;
  const me = req.user._id;
  let community = null;

  if (targetType === 'post' || targetType === 'comment') {
    const Model = targetType === 'post' ? Post : Comment;
    const target = await Model.findById(targetId).select('author community post isHidden').lean();
    if (!target) throw ApiError.notFound(NOT_FOUND_MESSAGES[targetType]);
    if (sameId(target.author, me)) throw ApiError.badRequest("You can't report your own content");
    // Same visibility rules as GET /posts/:id and GET /posts/:id/comments. Content the reporter
    // cannot view answers 404, so the response never reveals its text or even that it exists.
    if (!(await canSeeContent(req.user, targetType, target))) throw ApiError.notFound(NOT_FOUND_MESSAGES[targetType]);
    community = target.community;
  } else if (targetType === 'user') {
    if (sameId(targetId, me)) throw ApiError.badRequest("You can't report yourself");
    const exists = await User.exists({ _id: targetId });
    if (!exists) throw ApiError.notFound(NOT_FOUND_MESSAGES.user);
  } else {
    const target = await Community.findById(targetId).select('createdBy').lean();
    if (!target) throw ApiError.notFound(NOT_FOUND_MESSAGES.community);
    if (sameId(target.createdBy, me)) throw ApiError.badRequest("You can't report your own content");
    community = target._id;
  }

  const duplicate = await Report.exists({ reporter: me, targetType, targetId, status: 'open' });
  if (duplicate) throw ApiError.conflict("You've already reported this. Our moderators will review it.");

  const report = await Report.create({
    reporter: me,
    targetType,
    targetId,
    community: community || undefined,
    reason,
    details: details || '',
  });
  return created(res, await toReportDTO(report));
}

/* ------------------------------------------------------------------ */
/* GET /reports/mine                                                   */
/* ------------------------------------------------------------------ */

/** Whether the caller has an open report on the given target: { reported: boolean }. */
export async function myReportStatus(req, res) {
  const { targetType, targetId } = req.query;
  const reported = await Report.exists({ reporter: req.user._id, targetType, targetId, status: 'open' });
  return ok(res, { reported: Boolean(reported) });
}

/* ------------------------------------------------------------------ */
/* Lists                                                               */
/* ------------------------------------------------------------------ */

async function sendReportPage(res, filter, query) {
  const { page, limit, skip } = parsePagination(query);
  const [rows, total] = await Promise.all([
    Report.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Report.countDocuments(filter),
  ]);
  return paginated(res, await toReportDTOs(rows), { page, limit, total });
}

/** GET /communities/:id/reports (moderators of the community, or platform admin) */
export async function listCommunityReports(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  await assertCommunityAccess(req.user, community, 'moderator');
  const filter = { community: community._id };
  if (!isPlatformAdmin(req.user)) {
    // Reports about the community itself, or about this moderator's own posts and comments,
    // are reviewed by platform admins only (they stay open in /admin/reports).
    const [myPosts, myComments] = await Promise.all([
      Post.distinct('_id', { community: community._id, author: req.user._id }),
      Comment.distinct('_id', { community: community._id, author: req.user._id }),
    ]);
    filter.targetType = { $ne: 'community' };
    if (myPosts.length || myComments.length) filter.targetId = { $nin: [...myPosts, ...myComments] };
  }
  if (req.query.status !== 'all') filter.status = req.query.status;
  return sendReportPage(res, filter, req.query);
}

/** GET /admin/reports (platform admin) */
export async function listAdminReports(req, res) {
  const filter = {};
  if (req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.targetType) filter.targetType = req.query.targetType;
  return sendReportPage(res, filter, req.query);
}

/* ------------------------------------------------------------------ */
/* PATCH /reports/:id and /admin/reports/:id                           */
/* ------------------------------------------------------------------ */

async function loadTarget(report) {
  switch (report.targetType) {
    case 'post':
      return Post.findById(report.targetId).select('author community').lean();
    case 'comment':
      return Comment.findById(report.targetId).select('author post community').lean();
    case 'user':
      return User.findById(report.targetId).select('role status').lean();
    case 'community':
      return Community.findById(report.targetId).select('createdBy').lean();
    default:
      return null;
  }
}

// community.postCount and post.commentCount count visible (non-hidden) items only.
const decrementPostCount = (communityId) =>
  Community.updateOne({ _id: communityId, postCount: { $gt: 0 } }, { $inc: { postCount: -1 } });
const decrementCommentCount = (postId) =>
  Post.updateOne({ _id: postId, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });

async function deletePost(postId) {
  const post = await Post.findOneAndDelete({ _id: postId }).select('community isHidden images').lean();
  if (!post) return;
  removeImages(post.images); // best effort, never throws
  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    post.isHidden ? null : decrementPostCount(post.community),
    Notification.deleteMany({ refModel: 'Post', refId: post._id }),
  ]);
}

async function deleteComment(commentId) {
  const comment = await Comment.findOneAndDelete({ _id: commentId }).select('post isHidden').lean();
  if (!comment) return;
  if (!comment.isHidden) await decrementCommentCount(comment.post);
}

async function hideContent(targetType, target) {
  const Model = targetType === 'post' ? Post : Comment;
  const { modifiedCount } = await Model.updateOne({ _id: target._id, isHidden: { $ne: true } }, { $set: { isHidden: true } });
  if (!modifiedCount) return;
  if (targetType === 'post') await decrementPostCount(target.community);
  else await decrementCommentCount(target.post);
}

/* Reporter notifications ------------------------------------------- */

// Actions that settle the reported target itself, closing every other open report on it.
const TARGET_ACTIONS = new Set(['hide_content', 'delete_content', 'suspend_user']);

const approvedCommunity = (id) =>
  id ? Community.findOne({ _id: id, status: 'approved' }).select('name slug').lean() : null;

/**
 * Describes the reported target for the reporter's notification, after any action was applied:
 * { label } for "We reviewed your report about <label>" and { link }, the post (/posts/:id)
 * or community (/c/:slug) while it can still be viewed, otherwise /notifications.
 * `before` is the target as loaded before the action, so a deleted comment still links to its post.
 */
async function describeTarget(report, before) {
  const id = report.targetId;
  switch (report.targetType) {
    case 'post':
    case 'comment': {
      const isPost = report.targetType === 'post';
      const content = isPost
        ? await Post.findById(id).select('community isHidden').lean()
        : await Comment.findById(id).select('post community isHidden').lean();
      const community = await approvedCommunity(content?.community ?? before?.community ?? report.community);
      const noun = isPost ? 'post' : 'comment';
      const label = community ? `a ${noun} in ${community.name}` : `a ${noun}`;
      let link = '/notifications';
      const parentId = isPost ? null : content?.post ?? before?.post;
      const parent = isPost ? content : parentId && (await Post.findById(parentId).select('isHidden').lean());
      if (community && parent && !parent.isHidden) link = `/posts/${parent._id}`;
      else if (community) link = `/c/${community.slug}`;
      return { label, link };
    }
    case 'user': {
      const user = await User.findById(id).select('name').lean();
      return { label: user?.name || 'an account', link: '/notifications' };
    }
    case 'community': {
      const community = await Community.findById(id).select('name slug status').lean();
      return {
        label: community?.name || 'a community',
        link: community?.status === 'approved' ? `/c/${community.slug}` : '/notifications',
      };
    }
    default:
      return { label: 'your report', link: '/notifications' };
  }
}

/** What the reporter is told happened. */
function outcomeMessage({ status, action, targetType, label }) {
  if (status === 'dismissed') return `We reviewed your report about ${label} and found it does not break the rules.`;
  if (action === 'hide_content' || action === 'delete_content') {
    return `Thanks for your report. We removed the ${targetType === 'comment' ? 'comment' : 'post'} you reported.`;
  }
  if (action === 'suspend_user') return 'Thanks for your report. We took action on the account you reported.';
  return 'Thanks for your report. A moderator has reviewed it.';
}

export async function resolveReport(req, res) {
  const { status, resolution, action } = req.body;
  const user = req.user;
  const admin = isPlatformAdmin(user);

  const report = await Report.findById(req.params.id).lean();
  if (!report) throw ApiError.notFound('Report not found');

  if (!admin) {
    const membership = report.community ? await getMembership(user._id, report.community) : null;
    if (!report.community || !canModerate(user, membership)) {
      throw ApiError.forbidden('Only moderators of this community can review this report');
    }
    // Conflict of interest: these stay open for platform admins.
    if (report.targetType === 'community') {
      throw ApiError.forbidden('Reports about a community are reviewed by platform admins');
    }
    const reported = await loadTarget(report);
    if (reported && sameId(reported.author, user._id)) {
      throw ApiError.forbidden('Reports about your own content are reviewed by platform admins');
    }
  }

  if (report.status !== 'open') throw ApiError.badRequest('This report has already been reviewed');

  const isContent = report.targetType === 'post' || report.targetType === 'comment';
  let suspendUserId = null;

  // Validate the requested action before changing anything.
  if (action !== 'none') {
    if (status === 'dismissed') {
      throw ApiError.badRequest('A dismissed report cannot take an action. Mark it as resolved instead.');
    }
    if (action === 'suspend_user' && !admin) throw ApiError.forbidden('Only platform admins can suspend users');
    if ((action === 'hide_content' || action === 'delete_content') && !isContent) {
      throw ApiError.badRequest('This action only applies to posts and comments');
    }
  }

  const target = action === 'none' ? null : await loadTarget(report);

  if (action === 'suspend_user') {
    if (report.targetType === 'user') {
      if (!target) throw ApiError.notFound("We couldn't find that user");
      suspendUserId = target._id;
    } else {
      if (!target) throw ApiError.badRequest('The reported content no longer exists, so its author cannot be identified');
      suspendUserId = report.targetType === 'community' ? target.createdBy : target.author;
    }
    const subject = await User.findById(suspendUserId).select('role').lean();
    if (!subject) throw ApiError.notFound("We couldn't find the user to suspend");
    if (subject.role === 'platform_admin') throw ApiError.badRequest("Platform admins can't be suspended");
  }

  // Claim the report atomically so two moderators cannot resolve it twice.
  const updated = await Report.findOneAndUpdate(
    { _id: report._id, status: 'open' },
    { $set: { status, resolution: resolution || '', resolvedBy: user._id, resolvedAt: new Date() } },
    { returnDocument: 'after' }
  ).lean();
  if (!updated) throw ApiError.badRequest('This report has already been reviewed');

  if (target) {
    if (action === 'hide_content') {
      await hideContent(report.targetType, target);
    } else if (action === 'delete_content') {
      if (report.targetType === 'post') await deletePost(report.targetId);
      else await deleteComment(report.targetId);
    }
  }
  if (suspendUserId) {
    await User.updateOne({ _id: suspendUserId, role: { $ne: 'platform_admin' } }, { $set: { status: 'suspended' } });
  }

  // Acting on the target settles every other open report about it too, with the same outcome.
  const closed = [report];
  if (TARGET_ACTIONS.has(action)) {
    const siblings = await Report.find({
      _id: { $ne: report._id },
      targetType: report.targetType,
      targetId: report.targetId,
      status: 'open',
    })
      .select('reporter')
      .lean();
    if (siblings.length) {
      const ids = siblings.map((r) => r._id);
      await Report.updateMany(
        { _id: { $in: ids }, status: 'open' },
        { $set: { status: 'resolved', resolution: updated.resolution, resolvedBy: user._id, resolvedAt: updated.resolvedAt } }
      );
      // Only notify for the reports this call closed (another moderator may have taken one meanwhile).
      const nowClosed = await Report.find({ _id: { $in: ids }, resolvedBy: user._id, resolvedAt: updated.resolvedAt })
        .select('reporter')
        .lean();
      closed.push(...nowClosed);
    }
  }

  const { label, link } = await describeTarget(report, target);
  const message = outcomeMessage({ status, action, targetType: report.targetType, label });
  await Promise.all(
    closed.map((r) =>
      notify({
        recipients: r.reporter,
        actor: user._id,
        type: 'report_resolved',
        message,
        link,
        refModel: 'Report',
        refId: r._id,
      })
    )
  );

  return ok(res, await toReportDTO(updated));
}
