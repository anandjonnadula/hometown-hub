import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import {
  getFeed,
  listCommunityPosts,
  createPost,
  getPost,
  updatePost,
  deletePost,
  toggleLike,
  sharePost,
  togglePin,
  toggleHide,
  guestIfSuspended,
  checkCanPost,
} from '../controllers/post.controller.js';
import { listComments, addComment, deleteComment, toggleHideComment } from '../controllers/comment.controller.js';
import {
  idParam,
  feedQuery,
  communityPostsQuery,
  createPostBody,
  updatePostBody,
  pinBody,
  hideBody,
  commentsQuery,
  createCommentBody,
} from '../validators/post.validators.js';

/**
 * Posts & comments. Full paths relative to /api/v1.
 * Read routes marked "can view" in the contract use optional auth: access.canView decides,
 * and guests who are refused get a 401 so the client can ask them to log in.
 * guestIfSuspended gives suspended accounts guest visibility on those routes.
 */
const router = Router();

// Feed
router.get('/feed', requireAuth, validate({ query: feedQuery }), getFeed);

// Community posts
router.get('/communities/:id/posts', guestIfSuspended, validate({ params: idParam, query: communityPostsQuery }), listCommunityPosts);
router.post(
  '/communities/:id/posts',
  requireAuth,
  writeLimiter,
  validate({ params: idParam }),
  // Membership is checked before multer reads any file into memory.
  checkCanPost,
  upload.array('images', 4),
  validate({ body: createPostBody }),
  createPost
);

// Single post
router.get('/posts/:id', guestIfSuspended, validate({ params: idParam }), getPost);
router.put('/posts/:id', requireAuth, validate({ params: idParam, body: updatePostBody }), updatePost);
router.delete('/posts/:id', requireAuth, validate({ params: idParam }), deletePost);
router.post('/posts/:id/like', requireAuth, validate({ params: idParam }), toggleLike);
router.post('/posts/:id/share', requireAuth, validate({ params: idParam }), sharePost);
router.patch('/posts/:id/pin', requireAuth, validate({ params: idParam, body: pinBody }), togglePin);
router.patch('/posts/:id/hide', requireAuth, validate({ params: idParam, body: hideBody }), toggleHide);

// Comments
router.get('/posts/:id/comments', guestIfSuspended, validate({ params: idParam, query: commentsQuery }), listComments);
router.post(
  '/posts/:id/comments',
  requireAuth,
  writeLimiter,
  validate({ params: idParam, body: createCommentBody }),
  addComment
);
router.delete('/comments/:id', requireAuth, validate({ params: idParam }), deleteComment);
router.patch('/comments/:id/hide', requireAuth, validate({ params: idParam, body: hideBody }), toggleHideComment);

export default router;
