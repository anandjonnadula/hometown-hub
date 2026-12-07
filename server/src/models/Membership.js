import mongoose from 'mongoose';
import { cleanJSON } from './shared.js';

const membershipSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    role: { type: String, enum: ['member', 'moderator', 'admin'], default: 'member' },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'banned'], default: 'pending' },
    joinedAt: { type: Date },
    requestedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

membershipSchema.index({ user: 1, community: 1 }, { unique: true });
membershipSchema.index({ community: 1, status: 1, role: 1 });
membershipSchema.index({ status: 1, joinedAt: -1 });

cleanJSON(membershipSchema);

export const Membership = mongoose.model('Membership', membershipSchema);
