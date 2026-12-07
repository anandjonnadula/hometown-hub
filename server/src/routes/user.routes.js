import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { idParam, myCommunitiesQuery, updateMeBody, userPostsQuery } from '../validators/user.validators.js';
import * as users from '../controllers/user.controller.js';

const router = Router();

const profileImages = upload.fields([
  { name: 'avatar', maxCount: 1 },
  { name: 'cover', maxCount: 1 },
]);

// Static "/users/me..." paths must come before "/users/:id".
router.get('/users/me/communities', requireAuth, validate({ query: myCommunitiesQuery }), users.myCommunities);
router.get('/users/me/community-requests', requireAuth, users.myCommunityRequests);
router.put('/users/me', requireAuth, profileImages, validate({ body: updateMeBody }), users.updateMe);

router.get('/users/:id', requireAuth, validate({ params: idParam }), users.getUser);
router.get('/users/:id/posts', requireAuth, validate({ params: idParam, query: userPostsQuery }), users.getUserPosts);

export default router;
