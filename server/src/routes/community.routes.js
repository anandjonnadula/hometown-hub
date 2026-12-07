import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import {
  listCommunities,
  suggestedCommunities,
  communityFilters,
  createCommunity,
  getCommunity,
  updateCommunity,
} from '../controllers/community.controller.js';
import {
  joinCommunity,
  leaveCommunity,
  listMembers,
  updateMember,
  bulkUpdateMembers,
} from '../controllers/membership.controller.js';
import { guestIfSuspended } from '../controllers/post.controller.js';
import {
  slugParam,
  communityIdParam,
  memberParams,
  listCommunitiesQuery,
  listMembersQuery,
  createCommunityBody,
  updateCommunityBody,
  updateMemberBody,
  bulkMembersBody,
} from '../validators/community.validators.js';

const router = Router();

// Static paths first so they are not captured by "/communities/:slug".
router.get('/communities', guestIfSuspended, validate({ query: listCommunitiesQuery }), listCommunities);
router.get('/communities/suggested', requireAuth, suggestedCommunities);
router.get('/communities/filters', communityFilters);

router.post(
  '/communities',
  requireAuth,
  writeLimiter,
  upload.single('cover'),
  validate({ body: createCommunityBody }),
  createCommunity
);

router.get('/communities/:slug', guestIfSuspended, validate({ params: slugParam }), getCommunity);

router.put(
  '/communities/:id',
  requireAuth,
  upload.single('cover'),
  validate({ params: communityIdParam, body: updateCommunityBody }),
  updateCommunity
);

router.post('/communities/:id/join', requireAuth, writeLimiter, validate({ params: communityIdParam }), joinCommunity);
router.delete('/communities/:id/leave', requireAuth, writeLimiter, validate({ params: communityIdParam }), leaveCommunity);

router.get(
  '/communities/:id/members',
  requireAuth,
  validate({ params: communityIdParam, query: listMembersQuery }),
  listMembers
);
// Approve or decline every pending request at once.
router.post(
  '/communities/:id/members/bulk',
  requireAuth,
  validate({ params: communityIdParam, body: bulkMembersBody }),
  bulkUpdateMembers
);
router.patch(
  '/communities/:id/members/:userId',
  requireAuth,
  validate({ params: memberParams, body: updateMemberBody }),
  updateMember
);

export default router;
