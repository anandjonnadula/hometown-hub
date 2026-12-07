import { Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, pageMeta, parsePagination } from '../utils/http.js';
import { USER_PUBLIC_FIELDS } from '../utils/fields.js';

const ACTOR_POPULATE = { path: 'actor', select: USER_PUBLIC_FIELDS };

/** Shapes a (lean) notification exactly like the contract's Notification. */
function toNotificationDTO(n) {
  return {
    _id: n._id,
    type: n.type,
    message: n.message,
    link: n.link || '',
    isRead: Boolean(n.isRead),
    refModel: n.refModel ?? null,
    refId: n.refId ?? null,
    actor: n.actor && typeof n.actor === 'object' && n.actor.name ? n.actor : null,
    createdAt: n.createdAt,
  };
}

/** GET /notifications */
export async function listNotifications(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
  const mine = { recipient: req.user._id };
  const filter = req.query.unread ? { ...mine, isRead: false } : mine;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate(ACTOR_POPULATE).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...mine, isRead: false }),
  ]);

  return ok(res, items.map(toNotificationDTO), 200, { ...pageMeta({ page, limit, total }), unreadCount });
}

/** GET /notifications/unread-count */
export async function unreadCount(req, res) {
  const count = await Notification.countDocuments({ recipient: req.user._id, isRead: false });
  return ok(res, { count });
}

/** PATCH /notifications/read-all */
export async function markAllRead(req, res) {
  const result = await Notification.updateMany({ recipient: req.user._id, isRead: false }, { $set: { isRead: true } });
  return ok(res, { updated: result.modifiedCount ?? 0 });
}

/** PATCH /notifications/:id/read */
export async function markRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { isRead: true } },
    { returnDocument: 'after' }
  )
    .populate(ACTOR_POPULATE)
    .lean();
  if (!notification) throw ApiError.notFound('Notification not found');
  return ok(res, toNotificationDTO(notification));
}

/** DELETE /notifications/:id */
export async function deleteNotification(req, res) {
  const result = await Notification.deleteOne({ _id: req.params.id, recipient: req.user._id });
  if (!result.deletedCount) throw ApiError.notFound('Notification not found');
  return ok(res, null);
}
