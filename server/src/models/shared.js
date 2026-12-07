import mongoose from 'mongoose';

export const locationSchema = new mongoose.Schema(
  {
    village: { type: String, trim: true, maxlength: 80, default: '' },
    city: { type: String, trim: true, maxlength: 80, default: '' },
    district: { type: String, trim: true, maxlength: 80, default: '' },
    state: { type: String, trim: true, maxlength: 80, default: '' },
    country: { type: String, trim: true, maxlength: 80, default: 'India' },
  },
  { _id: false }
);

/** Removes internal fields from every JSON response. */
export function cleanJSON(schema, hidden = []) {
  schema.set('toJSON', {
    virtuals: true,
    versionKey: false,
    transform(_doc, ret) {
      delete ret.id;
      for (const key of hidden) delete ret[key];
      return ret;
    },
  });
}
