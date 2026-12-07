import mongoose from 'mongoose';
import { cleanJSON } from './shared.js';

const postSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['post', 'announcement'], default: 'post' },
    content: { type: String, trim: true, maxlength: 5000, default: '' },
    images: [{ type: String }],
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    category: { type: String, trim: true, default: '' },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    likeCount: { type: Number, default: 0, min: 0 },
    commentCount: { type: Number, default: 0, min: 0 },
    shareCount: { type: Number, default: 0, min: 0 },
    isPinned: { type: Boolean, default: false },
    isHidden: { type: Boolean, default: false },
    editedAt: { type: Date },
  },
  { timestamps: true }
);

postSchema.index({ community: 1, isPinned: -1, createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ createdAt: -1 });

cleanJSON(postSchema, ['likes']);

export const Post = mongoose.model('Post', postSchema);
