import mongoose from 'mongoose';
import { cleanJSON } from './shared.js';

export const NOTIFICATION_TYPES = [
  'like',
  'comment',
  'join_request',
  'join_approved',
  'join_rejected',
  'role_changed',
  'membership_removed', // removed or banned from a community
  'new_event',
  'event_updated', // time, venue or link changed, or a cancelled event was brought back
  'event_cancelled',
  'announcement',
  'community_approved',
  'community_rejected',
  'report_resolved',
];

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    refModel: { type: String, enum: ['Post', 'Comment', 'Community', 'Event', 'Membership', 'Report'] },
    refId: { type: mongoose.Schema.Types.ObjectId },
    link: { type: String, default: '' },
    message: { type: String, required: true, maxlength: 300 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 120 });

cleanJSON(notificationSchema);

export const Notification = mongoose.model('Notification', notificationSchema);
