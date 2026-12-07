import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

const skip = () => env.isTest;

const handler = (_req, res) =>
  res.status(429).json({ success: false, message: 'Too many requests. Please slow down and try again shortly.' });

/** Applies to the whole API. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  handler,
});

/** Login / register: protects against credential stuffing. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip,
  handler,
});

/**
 * Per signed-in account when there is one (writes always run after authenticate), so people
 * behind one shared IP (campus, office, mobile carrier NAT) do not share a single budget.
 * Guests fall back to the IP (IPv6 addresses grouped by subnet).
 */
export function writeKey(req) {
  if (req.user?._id) return `user:${req.user._id}`;
  return `ip:${ipKeyGenerator(req.ip || '')}`;
}

/** Content creation (posts, comments, reports, community requests). */
export const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: writeKey,
  skip,
  handler,
});
