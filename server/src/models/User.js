import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { locationSchema, cleanJSON } from './shared.js';

/**
 * bcrypt cost for new password hashes. bcryptjs is pure JavaScript, so cost 12 took seconds per
 * login on a small host under load. Hashes made with any other cost still verify (the cost is
 * stored in the hash) and are upgraded to this cost on the next successful login.
 */
export const BCRYPT_ROUNDS = 10;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String, default: '' },
    coverUrl: { type: String, default: '' },
    bio: { type: String, trim: true, maxlength: 300, default: '' },
    hometown: { type: locationSchema, default: () => ({}) },
    currentCity: { type: String, trim: true, maxlength: 80, default: '' },
    role: { type: String, enum: ['user', 'platform_admin'], default: 'user', index: true },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    onboarded: { type: Boolean, default: false },
    lastActiveAt: { type: Date, default: Date.now, index: true },
    // Bumped on password change; tokens carrying an older value (JWT claim tv) are rejected.
    tokenVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', email: 'text' });
userSchema.index({ createdAt: -1 });

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.statics.hashPassword = function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
};

/** True when the stored hash was made with a different cost than BCRYPT_ROUNDS. */
userSchema.methods.needsRehash = function needsRehash() {
  try {
    return bcrypt.getRounds(this.passwordHash) !== BCRYPT_ROUNDS;
  } catch {
    return false;
  }
};

cleanJSON(userSchema, ['passwordHash', 'tokenVersion']);

export const User = mongoose.model('User', userSchema);
