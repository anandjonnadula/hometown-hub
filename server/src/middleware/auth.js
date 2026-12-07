import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/token.js';

const ACTIVE_TOUCH_MS = 5 * 60 * 1000;

/** Machine-readable code on every "account suspended" 403, so the SPA can sign the user out. */
export const ACCOUNT_SUSPENDED = 'ACCOUNT_SUSPENDED';
export const SUSPENDED_MESSAGE = 'Your account has been suspended. Contact the platform admin.';

/** 403 for a suspended account, tagged with code ACCOUNT_SUSPENDED (the error handler adds it to the body). */
export function accountSuspended(message = SUSPENDED_MESSAGE) {
  const err = ApiError.forbidden(message);
  err.code = ACCOUNT_SUSPENDED;
  return err;
}

function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return req.cookies?.[env.cookieName] || null;
}

/**
 * Attaches req.user (a lean user object) when a valid token is present.
 * Never rejects: routes that need a user add requireAuth after it.
 */
export async function authenticate(req, _res, next) {
  const token = readToken(req);
  if (!token) return next();
  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub).select('+tokenVersion').lean();
    // Tokens issued before token versions existed have no tv claim: treat them as version 0.
    if (user && (payload.tv ?? 0) === (user.tokenVersion ?? 0)) {
      delete user.passwordHash;
      delete user.tokenVersion;
      req.user = user;
      // Suspended accounts are rejected further on, so they must not count as active users.
      const stale = !user.lastActiveAt || Date.now() - new Date(user.lastActiveAt).getTime() > ACTIVE_TOUCH_MS;
      if (user.status !== 'suspended' && stale) {
        User.updateOne({ _id: user._id }, { $set: { lastActiveAt: new Date() } }).catch(() => {});
      }
    }
  } catch {
    // invalid or expired token: treat as a guest
  }
  return next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.status === 'suspended') return next(accountSuspended());
  return next();
}

export function requirePlatformAdmin(req, _res, next) {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.status === 'suspended') return next(accountSuspended('Your account has been suspended.'));
  if (req.user.role !== 'platform_admin') return next(ApiError.forbidden('Platform admin access only'));
  return next();
}
