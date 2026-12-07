import mongoose from 'mongoose';
import { cleanJSON } from './shared.js';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    slug: { type: String, required: true, lowercase: true, trim: true },
    type: { type: String, enum: ['community', 'post'], required: true },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    icon: { type: String, trim: true, maxlength: 40, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.index({ type: 1, slug: 1 }, { unique: true });

cleanJSON(categorySchema);

export const Category = mongoose.model('Category', categorySchema);
