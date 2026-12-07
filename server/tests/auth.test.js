import { describe, it, expect } from 'vitest';
import bcrypt from 'bcryptjs';
import { api, setupDB, createUser, createAdmin } from './helpers.js';
import { User } from '../src/models/index.js';
import { BCRYPT_ROUNDS } from '../src/models/User.js';

setupDB();

const validRegistration = (overrides = {}) => ({
  name: 'Lakshmi Devi',
  email: `Lakshmi.${Date.now()}${Math.floor(Math.random() * 1e6)}@Example.com`,
  password: 'Hometown123',
  hometown: { village: 'Nunna', district: 'Krishna', state: 'Andhra Pradesh' },
  currentCity: 'Hyderabad',
  ...overrides,
});

function cookieFrom(res) {
  const cookies = res.headers['set-cookie'] || [];
  return cookies.find((c) => c.startsWith('hh_token='));
}

describe('POST /auth/register', () => {
  it('creates an account, sets the cookie and returns the user without the password hash', async () => {
    const body = validRegistration();
    const res = await api().post('/api/v1/auth/register').send(body);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const { user, token } = res.body.data;
    expect(token).toBeTypeOf('string');
    expect(user.email).toBe(body.email.toLowerCase());
    expect(user.name).toBe('Lakshmi Devi');
    expect(user.onboarded).toBe(false);
    expect(user.role).toBe('user');
    expect(user.status).toBe('active');
    expect(user.hometown).toMatchObject({ village: 'Nunna', district: 'Krishna', state: 'Andhra Pradesh', country: 'India' });
    expect(user.currentCity).toBe('Hyderabad');
    expect(user.passwordHash).toBeUndefined();
    expect(user.__v).toBeUndefined();
    const cookie = cookieFrom(res);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('lets the cookie authenticate follow-up requests', async () => {
    const res = await api().post('/api/v1/auth/register').send(validRegistration());
    const cookie = cookieFrom(res).split(';')[0];
    const me = await api().get('/api/v1/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(me.body.data._id).toBe(res.body.data.user._id);
  });

  it('returns 409 when the email is already taken (case-insensitive)', async () => {
    const body = validRegistration({ email: 'dupe@example.com' });
    await api().post('/api/v1/auth/register').send(body).expect(201);
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ ...body, email: '  DUPE@Example.com ' });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/already exists/);
  });

  it.each([
    [{ name: 'A' }, 'name'],
    [{ name: 'x'.repeat(61) }, 'name'],
    [{ email: 'not-an-email' }, 'email'],
    [{ password: 'short1' }, 'password'],
    [{ password: 'onlyletters' }, 'password'],
    [{ password: '1234567890' }, 'password'],
    [{ password: `a1${'x'.repeat(71)}` }, 'password'],
  ])('rejects invalid input %o with 400', async (overrides, field) => {
    const res = await api().post('/api/v1/auth/register').send(validRegistration(overrides));
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.some((e) => e.field === field)).toBe(true);
  });

  it('rejects a missing body with 400', async () => {
    const res = await api().post('/api/v1/auth/register').send({});
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('does not allow role escalation through the body', async () => {
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ ...validRegistration(), role: 'platform_admin', status: 'active', onboarded: true });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.user.onboarded).toBe(false);
  });
});

describe('POST /auth/login', () => {
  it('logs in with the right credentials (email is case-insensitive)', async () => {
    const { user, password } = await createUser({ email: 'meena@test.dev', password: 'Secret1234' });
    const res = await api().post('/api/v1/auth/login').send({ email: 'MEENA@test.dev', password });
    expect(res.status).toBe(200);
    expect(res.body.data.user._id).toBe(String(user._id));
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.token).toBeTypeOf('string');
    expect(cookieFrom(res)).toBeDefined();
  });

  it('returns the same generic 401 for a wrong password and an unknown email', async () => {
    await createUser({ email: 'suresh@test.dev', password: 'Secret1234' });
    const wrongPassword = await api().post('/api/v1/auth/login').send({ email: 'suresh@test.dev', password: 'Wrong12345' });
    const unknownEmail = await api().post('/api/v1/auth/login').send({ email: 'nobody@test.dev', password: 'Secret1234' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe('Invalid email or password');
    expect(unknownEmail.body.message).toBe('Invalid email or password');
    expect(cookieFrom(wrongPassword)).toBeUndefined();
  });

  it('returns 403 for suspended accounts with the right password', async () => {
    await createUser({ email: 'blocked@test.dev', password: 'Secret1234', status: 'suspended' });
    const res = await api().post('/api/v1/auth/login').send({ email: 'blocked@test.dev', password: 'Secret1234' });
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Your account has been suspended. Contact the platform admin.');
    expect(res.body.code).toBe('ACCOUNT_SUSPENDED');
    expect(cookieFrom(res)).toBeUndefined();
  });

  it('returns 401 (not 403) for suspended accounts with a wrong password', async () => {
    await createUser({ email: 'blocked2@test.dev', password: 'Secret1234', status: 'suspended' });
    const res = await api().post('/api/v1/auth/login').send({ email: 'blocked2@test.dev', password: 'Nope123456' });
    expect(res.status).toBe(401);
  });

  it('validates the body', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: 'bad', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('ignores NoSQL operator injection in the body', async () => {
    await createUser({ email: 'target@test.dev', password: 'Secret1234' });
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'target@test.dev', password: { $ne: 'x' } });
    expect(res.status).toBe(400);
  });
});

describe('GET /auth/me', () => {
  it('returns the full user for a bearer token', async () => {
    const { user, auth } = await createUser();
    const res = await api().get('/api/v1/auth/me').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(String(user._id));
    expect(res.body.data.email).toBe(user.email);
    expect(res.body.data.passwordHash).toBeUndefined();
    expect(res.body.data.__v).toBeUndefined();
    expect(res.body.data).toHaveProperty('createdAt');
    expect(res.body.data).toHaveProperty('onboarded');
  });

  it('returns 401 without a token', async () => {
    const res = await api().get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns 401 with a garbage token', async () => {
    const res = await api().get('/api/v1/auth/me').set('Authorization', 'Bearer not.a.token');
    expect(res.status).toBe(401);
  });

  it('returns 401 when the user behind the token was deleted', async () => {
    const { user, auth } = await createUser();
    await User.deleteOne({ _id: user._id });
    const res = await api().get('/api/v1/auth/me').set(auth);
    expect(res.status).toBe(401);
  });

  it('returns 403 with code ACCOUNT_SUSPENDED for a suspended user', async () => {
    const { auth } = await createUser({ status: 'suspended' });
    const res = await api().get('/api/v1/auth/me').set(auth);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      success: false,
      message: 'Your account has been suspended. Contact the platform admin.',
      code: 'ACCOUNT_SUSPENDED',
    });
  });

  it('tags suspended platform admins with the same code on admin routes', async () => {
    const { auth } = await createAdmin({ status: 'suspended' });
    const res = await api().get('/api/v1/admin/stats').set(auth);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('does not add a code to other 401/403 errors', async () => {
    const guest = await api().get('/api/v1/auth/me');
    expect(guest.body.code).toBeUndefined();
    const { auth } = await createUser();
    const notAdmin = await api().get('/api/v1/admin/stats').set(auth);
    expect(notAdmin.status).toBe(403);
    expect(notAdmin.body.code).toBeUndefined();
  });

  it('never marks a suspended account as active', async () => {
    const { user, auth } = await createUser({ status: 'suspended' });
    const old = new Date('2026-01-01T00:00:00Z');
    await User.collection.updateOne({ _id: user._id }, { $set: { lastActiveAt: old } });
    expect((await api().get('/api/v1/auth/me').set(auth)).status).toBe(403);
    await new Promise((r) => setTimeout(r, 100));
    expect((await User.findById(user._id).lean()).lastActiveAt.toISOString()).toBe(old.toISOString());
  });

  it('still refreshes lastActiveAt for active accounts', async () => {
    const { user, auth } = await createUser();
    const old = new Date('2026-01-01T00:00:00Z');
    await User.collection.updateOne({ _id: user._id }, { $set: { lastActiveAt: old } });
    expect((await api().get('/api/v1/auth/me').set(auth)).status).toBe(200);
    await new Promise((r) => setTimeout(r, 100));
    expect((await User.findById(user._id).lean()).lastActiveAt.getTime()).toBeGreaterThan(old.getTime());
  });
});

describe('password hashing cost', () => {
  it('hashes new passwords with BCRYPT_ROUNDS (10)', async () => {
    expect(BCRYPT_ROUNDS).toBe(10);
    const res = await api().post('/api/v1/auth/register').send(validRegistration());
    expect(res.status).toBe(201);
    const stored = await User.findById(res.body.data.user._id).select('+passwordHash').lean();
    expect(bcrypt.getRounds(stored.passwordHash)).toBe(BCRYPT_ROUNDS);
  });

  it('still accepts older cost-12 hashes and upgrades them on login', async () => {
    const { user } = await createUser({ email: 'legacy-hash@test.dev' });
    await User.collection.updateOne({ _id: user._id }, { $set: { passwordHash: bcrypt.hashSync('Legacy12345', 12) } });

    const wrong = await api().post('/api/v1/auth/login').send({ email: 'legacy-hash@test.dev', password: 'Wrong12345' });
    expect(wrong.status).toBe(401);
    let stored = await User.findById(user._id).select('+passwordHash').lean();
    expect(bcrypt.getRounds(stored.passwordHash)).toBe(12);

    const res = await api().post('/api/v1/auth/login').send({ email: 'legacy-hash@test.dev', password: 'Legacy12345' });
    expect(res.status).toBe(200);
    stored = await User.findById(user._id).select('+passwordHash').lean();
    expect(bcrypt.getRounds(stored.passwordHash)).toBe(BCRYPT_ROUNDS);
    expect(await bcrypt.compare('Legacy12345', stored.passwordHash)).toBe(true);

    // The upgraded hash keeps working.
    const again = await api().post('/api/v1/auth/login').send({ email: 'legacy-hash@test.dev', password: 'Legacy12345' });
    expect(again.status).toBe(200);
  });
});

describe('POST /auth/logout', () => {
  it('clears the cookie and returns null, even when logged out', async () => {
    const res = await api().post('/api/v1/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: null });
    const cookie = cookieFrom(res);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});

describe('PUT /auth/password', () => {
  it('changes the password so only the new one works', async () => {
    const { user, auth, password } = await createUser({ password: 'OldPass123' });
    const res = await api().put('/api/v1/auth/password').set(auth).send({ currentPassword: password, newPassword: 'NewPass456' });
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();

    const oldLogin = await api().post('/api/v1/auth/login').send({ email: user.email, password: 'OldPass123' });
    expect(oldLogin.status).toBe(401);
    const newLogin = await api().post('/api/v1/auth/login').send({ email: user.email, password: 'NewPass456' });
    expect(newLogin.status).toBe(200);
  });

  it('returns 400 when the current password is wrong', async () => {
    const { auth } = await createUser({ password: 'OldPass123' });
    const res = await api().put('/api/v1/auth/password').set(auth).send({ currentPassword: 'Wrong1234', newPassword: 'NewPass456' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/current password is incorrect/);
  });

  it('validates the new password strength', async () => {
    const { auth, password } = await createUser({ password: 'OldPass123' });
    const res = await api().put('/api/v1/auth/password').set(auth).send({ currentPassword: password, newPassword: 'weak' });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('newPassword');
  });

  it('requires login', async () => {
    const res = await api().put('/api/v1/auth/password').send({ currentPassword: 'OldPass123', newPassword: 'NewPass456' });
    expect(res.status).toBe(401);
  });
});

describe('GET /auth/session', () => {
  it('returns null (200) for guests', async () => {
    const res = await api().get('/api/v1/auth/session');
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
  });

  it('returns null (200) for an invalid token', async () => {
    const res = await api().get('/api/v1/auth/session').set('Authorization', 'Bearer not-a-token');
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
  });

  it('returns the current user without the password hash', async () => {
    const { user, auth } = await createUser();
    const res = await api().get('/api/v1/auth/session').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(String(user._id));
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  it('returns null for suspended accounts', async () => {
    const { auth } = await createUser({ status: 'suspended' });
    const res = await api().get('/api/v1/auth/session').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
  });
});
