import bcrypt from 'bcryptjs';
import { DEMO_PROTECTED_MESSAGE, isProtectedDemoAccount } from '../config/env.js';
import { User } from '../models/index.js';
import { BCRYPT_ROUNDS } from '../models/User.js';
import { accountSuspended } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/http.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../utils/token.js';

const INVALID_CREDENTIALS = 'Invalid email or password';

// Compared against when the email is unknown, so response time does not reveal which emails exist.
// Same cost as real hashes (BCRYPT_ROUNDS), otherwise known emails would take measurably longer.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-placeholder-1', BCRYPT_ROUNDS);

function issueSession(res, user) {
  const token = signToken(user);
  setAuthCookie(res, token);
  return token;
}

export async function register(req, res) {
  const { name, email, password, hometown, currentCity } = req.body;

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = await User.create({
    name,
    email,
    passwordHash: await User.hashPassword(password),
    hometown: hometown || undefined,
    currentCity: currentCity || '',
    onboarded: false,
    lastActiveAt: new Date(),
  });

  const token = issueSession(res, user);
  return created(res, { user: user.toJSON(), token });
}

export async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  const valid = user ? await user.comparePassword(password) : await bcrypt.compare(password, DUMMY_HASH);
  if (!user || !valid) throw ApiError.unauthorized(INVALID_CREDENTIALS);
  if (user.status === 'suspended') throw accountSuspended();

  // Older hashes (e.g. cost 12) still verify; re-hash them at the current cost so later logins are fast.
  if (user.needsRehash()) user.passwordHash = await User.hashPassword(password);
  user.lastActiveAt = new Date();
  await user.save({ validateModifiedOnly: true });

  const token = issueSession(res, user);
  return ok(res, { user: user.toJSON(), token });
}

export async function me(req, res) {
  const user = await User.findById(req.user._id);
  if (!user) throw ApiError.unauthorized();
  return ok(res, user.toJSON());
}

/** Session check for the SPA: the current user, or null for guests and suspended accounts (always 200). */
export async function session(req, res) {
  if (!req.user || req.user.status === 'suspended') return ok(res, null);
  const user = await User.findById(req.user._id);
  return ok(res, user ? user.toJSON() : null);
}

export async function logout(_req, res) {
  clearAuthCookie(res);
  return ok(res, null);
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');
  if (!user) throw ApiError.unauthorized();
  if (isProtectedDemoAccount(user.email)) throw ApiError.forbidden(DEMO_PROTECTED_MESSAGE);

  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Your current password is incorrect', [
      { field: 'currentPassword', message: 'Your current password is incorrect' },
    ]);
  }

  user.passwordHash = await User.hashPassword(newPassword);
  // Revoke every token issued before this change, then re-issue the cookie for this session.
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save({ validateModifiedOnly: true });
  issueSession(res, user);
  return ok(res, null);
}
