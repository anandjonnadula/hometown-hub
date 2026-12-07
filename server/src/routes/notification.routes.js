import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listNotificationsQuery, notificationIdParams } from '../validators/notification.validators.js';
import {
  listNotifications,
  unreadCount,
  markAllRead,
  markRead,
  deleteNotification,
} from '../controllers/notification.controller.js';

const router = Router();

router.get('/notifications', requireAuth, validate({ query: listNotificationsQuery }), listNotifications);

// Static paths before /notifications/:id
router.get('/notifications/unread-count', requireAuth, unreadCount);
router.patch('/notifications/read-all', requireAuth, markAllRead);

router.patch('/notifications/:id/read', requireAuth, validate({ params: notificationIdParams }), markRead);
router.delete('/notifications/:id', requireAuth, validate({ params: notificationIdParams }), deleteNotification);

export default router;
