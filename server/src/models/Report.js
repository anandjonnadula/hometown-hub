import mongoose from 'mongoose';
import { cleanJSON } from './shared.js';

export const REPORT_REASONS = ['spam', 'harassment', 'hate_speech', 'misinformation', 'inappropriate', 'impersonation', 'other'];

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment', 'user', 'community'], required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community' },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
    resolution: { type: String, trim: true, maxlength: 500, default: '' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
// One open report per reporter per target, even under concurrent submissions.
reportSchema.index(
  { reporter: 1, targetType: 1, targetId: 1 },
  { unique: true, partialFilterExpression: { status: 'open' }, name: 'one_open_report_per_target' }
);

cleanJSON(reportSchema);

export const Report = mongoose.model('Report', reportSchema);
