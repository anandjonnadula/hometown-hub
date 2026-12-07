import mongoose from 'mongoose';
import { locationSchema, cleanJSON } from './shared.js';

const communitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    coverImageUrl: { type: String, default: '' },
    location: { type: locationSchema, default: () => ({}) },
    category: { type: String, trim: true, default: 'Village' },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    rules: [{ type: String, trim: true, maxlength: 300 }],
    privacy: { type: String, enum: ['public', 'approval_required'], default: 'public' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    memberCount: { type: Number, default: 0, min: 0 },
    postCount: { type: Number, default: 0, min: 0 },
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

communitySchema.index({ status: 1, memberCount: -1 });
communitySchema.index({ 'location.state': 1, 'location.city': 1 });
communitySchema.index(
  { name: 'text', description: 'text', 'location.city': 'text', 'location.village': 'text', 'location.district': 'text', tags: 'text' },
  { weights: { name: 10, 'location.city': 6, 'location.village': 6, tags: 4, 'location.district': 3, description: 1 } }
);

cleanJSON(communitySchema);

export const Community = mongoose.model('Community', communitySchema);
