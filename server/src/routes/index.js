import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import communityRoutes from './community.routes.js';
import postRoutes from './post.routes.js';
import eventRoutes from './event.routes.js';
import notificationRoutes from './notification.routes.js';
import reportRoutes from './report.routes.js';
import adminRoutes from './admin.routes.js';
import publicRoutes from './public.routes.js';

/**
 * Every domain router declares its full paths relative to /api/v1
 * (e.g. postRoutes declares both "/communities/:id/posts" and "/posts/:id/like").
 */
const router = Router();

router.use(authRoutes);
router.use(userRoutes);
router.use(communityRoutes);
router.use(postRoutes);
router.use(eventRoutes);
router.use(notificationRoutes);
router.use(reportRoutes);
router.use(adminRoutes);
router.use(publicRoutes);

export default router;
