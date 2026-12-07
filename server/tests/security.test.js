import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { api, app, setupDB, createUser, createAdmin } from './helpers.js';
import { User, Community } from '../src/models/index.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { uniqueSlug } from '../src/utils/slugify.js';

setupDB();

function cookieFrom(res) {
  const cookies = res.headers['set-cookie'] || [];
  const found = cookies.find((c) => c.startsWith('hh_token='));
  return found ? found.split(';')[0] : undefined;
}

/* ------------------------------------------------------------------ */
/* #15 token version: changing the password revokes older tokens       */
/* ------------------------------------------------------------------ */

describe('token revocation on password change', () => {
  it('rejects tokens issued before the change and keeps the current session signed in', async () => {
    const { user, auth, password } = await createUser({ password: 'OldPass123' });

    // A second session (another device) created by logging in.
    const other = await api().post('/api/v1/auth/login').send({ email: user.email, password });
    expect(other.status).toBe(200);
    const otherBearer = { Authorization: `Bearer ${other.body.data.token}` };
    expect((await api().get('/api/v1/auth/me').set(otherBearer)).status).toBe(200);

    const res = await api().put('/api/v1/auth/password').set(auth).send({ currentPassword: password, newPassword: 'NewPass456' });
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();

    // The response re-issues the cookie, so this tab stays logged in.
    const fresh = cookieFrom(res);
    expect(fresh).toBeTruthy();
    const me = await api().get('/api/v1/auth/me').set('Cookie', fresh);
    expect(me.status).toBe(200);
    expect(me.body.data._id).toBe(String(user._id));
    expect(me.body.data.tokenVersion).toBeUndefined();

    // Every token issued before the change is now treated as a guest.
    expect((await api().get('/api/v1/auth/me').set(auth)).status).toBe(401);
    expect((await api().get('/api/v1/auth/me').set(otherBearer)).status).toBe(401);
    const session = await api().get('/api/v1/auth/session').set(otherBearer);
    expect(session.status).toBe(200);
    expect(session.body.data).toBeNull();

    // Logging in with the new password issues a token that works.
    const login = await api().post('/api/v1/auth/login').send({ email: user.email, password: 'NewPass456' });
    expect(login.status).toBe(200);
    expect((await api().get('/api/v1/auth/me').set({ Authorization: `Bearer ${login.body.data.token}` })).status).toBe(200);
    expect(jwt.decode(login.body.data.token).tv).toBe(1);
  });

  it('accepts tokens without a tv claim (issued before token versions existed) as version 0', async () => {
    const { user } = await createUser();
    const legacy = jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1h' });
    const res = await api().get('/api/v1/auth/me').set({ Authorization: `Bearer ${legacy}` });
    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(String(user._id));
  });

  it('rejects a legacy token once the password has been changed', async () => {
    const { user, auth, password } = await createUser({ password: 'OldPass123' });
    const legacy = jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: '1h' });
    await api().put('/api/v1/auth/password').set(auth).send({ currentPassword: password, newPassword: 'NewPass456' }).expect(200);
    expect((await api().get('/api/v1/auth/me').set({ Authorization: `Bearer ${legacy}` })).status).toBe(401);
  });

  it('never exposes tokenVersion in responses', async () => {
    const admin = await createAdmin();
    const { user, auth, password } = await createUser({ password: 'OldPass123' });
    await api().put('/api/v1/auth/password').set(auth).send({ currentPassword: password, newPassword: 'NewPass456' }).expect(200);

    const login = await api().post('/api/v1/auth/login').send({ email: user.email, password: 'NewPass456' });
    expect(login.body.data.user.tokenVersion).toBeUndefined();
    const list = await api().get(`/api/v1/admin/users?search=${encodeURIComponent(user.email)}`).set(admin.auth);
    expect(list.status).toBe(200);
    expect(list.body.data[0]._id).toBe(String(user._id));
    expect(list.body.data[0].tokenVersion).toBeUndefined();
    const patched = await api().patch(`/api/v1/admin/users/${user._id}`).set(admin.auth).send({ status: 'active' });
    expect(patched.status).toBe(200);
    expect(patched.body.data.tokenVersion).toBeUndefined();
    expect((await User.findById(user._id).select('+tokenVersion').lean()).tokenVersion).toBe(1);
  });
});

/* ------------------------------------------------------------------ */
/* #12 demo mode protects the seeded demo accounts                     */
/* ------------------------------------------------------------------ */

describe('DEMO_MODE', () => {
  const DEMO_MESSAGE = 'Demo accounts are protected so everyone can keep using them';
  const demo = {};
  let admin;
  const userPath = (created) => `/api/v1/admin/users/${created.user._id}`;

  beforeAll(async () => {
    admin = await createAdmin();
    demo.admin = await createAdmin({ email: 'admin@hometownhub.dev', password: 'Admin@1234' });
    demo.priya = await createUser({ email: 'priya@hometownhub.dev', password: 'Demo@1234' });
    demo.kiran = await createUser({ email: 'kiran@hometownhub.dev', password: 'Demo@1234' });
    demo.ravi = await createUser({ email: 'ravi@hometownhub.dev', password: 'Demo@1234' });
  });

  beforeEach(() => {
    env.demoMode = true;
  });
  afterEach(() => {
    env.demoMode = false;
  });

  it.each(['admin', 'priya', 'kiran', 'ravi'])('blocks password changes for the %s demo account', async (key) => {
    const { user, auth, password } = demo[key];
    const res = await api().put('/api/v1/auth/password').set(auth).send({ currentPassword: password, newPassword: 'NewPass456' });
    expect(res.status).toBe(403);
    expect(res.body.message).toBe(DEMO_MESSAGE);

    const login = await api().post('/api/v1/auth/login').send({ email: user.email, password });
    expect(login.status).toBe(200);
    // No version bump happened, so the original token still works.
    expect((await api().get('/api/v1/auth/me').set(auth)).status).toBe(200);
  });

  it('blocks suspending or changing the role of demo accounts', async () => {
    const suspend = await api().patch(userPath(demo.priya)).set(admin.auth).send({ status: 'suspended' });
    expect(suspend.status).toBe(403);
    expect(suspend.body.message).toBe(DEMO_MESSAGE);
    const promote = await api().patch(userPath(demo.kiran)).set(admin.auth).send({ role: 'platform_admin' });
    expect(promote.status).toBe(403);
    const demote = await api().patch(userPath(demo.admin)).set(admin.auth).send({ role: 'user' });
    expect(demote.status).toBe(403);
    const suspendRavi = await api().patch(userPath(demo.ravi)).set(admin.auth).send({ status: 'suspended' });
    expect(suspendRavi.status).toBe(403);

    const after = await User.find({ email: /@hometownhub\.dev$/ }).lean();
    expect(after).toHaveLength(4);
    for (const u of after) expect(u.status).toBe('active');
    const byEmail = Object.fromEntries(after.map((u) => [u.email, u]));
    expect(byEmail['kiran@hometownhub.dev'].role).toBe('user');
    expect(byEmail['admin@hometownhub.dev'].role).toBe('platform_admin');
  });

  it('still lets admins manage other users and still returns 404 for unknown users', async () => {
    const someone = await createUser();
    const res = await api().patch(userPath(someone)).set(admin.auth).send({ status: 'suspended' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('suspended');
    const missing = await api().patch('/api/v1/admin/users/507f1f77bcf86cd799439011').set(admin.auth).send({ status: 'suspended' });
    expect(missing.status).toBe(404);
  });

  it('lets demo accounts edit their profile but never their email or password', async () => {
    const res = await api()
      .put('/api/v1/users/me')
      .set(demo.ravi.auth)
      .send({ name: 'Ravi K', email: 'someone.else@test.dev', password: 'Hacked1234', passwordHash: 'x' });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Ravi K');
    expect(res.body.data.email).toBe('ravi@hometownhub.dev');
    const login = await api().post('/api/v1/auth/login').send({ email: 'ravi@hometownhub.dev', password: demo.ravi.password });
    expect(login.status).toBe(200);
  });

  it('does nothing when DEMO_MODE is off', async () => {
    env.demoMode = false;
    const res = await api().patch(userPath(demo.ravi)).set(admin.auth).send({ status: 'suspended' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('suspended');
    await User.updateOne({ _id: demo.ravi.user._id }, { $set: { status: 'active' } });
  });
});

/* ------------------------------------------------------------------ */
/* #2 trust proxy                                                       */
/* ------------------------------------------------------------------ */

describe('trust proxy', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('defaults to 0 (no proxy) even in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('MONGO_URI', 'mongodb://example.invalid/db');
    vi.stubEnv('JWT_SECRET', 'x'.repeat(40));
    vi.stubEnv('TRUST_PROXY', '');
    vi.resetModules();
    const fresh = await import('../src/config/env.js');
    expect(fresh.env.isProd).toBe(true);
    expect(fresh.env.trustProxy).toBe(0);
  });

  it('uses TRUST_PROXY when it is set', async () => {
    vi.stubEnv('TRUST_PROXY', '2');
    vi.resetModules();
    const fresh = await import('../src/config/env.js');
    expect(fresh.env.trustProxy).toBe(2);
  });

  it('is applied to the app, so X-Forwarded-For is ignored by default', () => {
    expect(app.get('trust proxy')).toBe(0);
    const fn = app.get('trust proxy fn');
    expect(fn('203.0.113.9', 0)).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* #16 HSTS / upgrade-insecure-requests only over HTTPS                 */
/* ------------------------------------------------------------------ */

describe('helmet over plain HTTP vs HTTPS', () => {
  const saved = { cookieSecure: env.cookieSecure, serveClient: env.serveClient };
  afterEach(() => {
    env.cookieSecure = saved.cookieSecure;
    env.serveClient = saved.serveClient;
  });

  it('omits HSTS and upgrade-insecure-requests when cookies are not secure', async () => {
    env.cookieSecure = false;
    env.serveClient = true;
    const res = await request(createApp()).get('/api/v1/health');
    expect(res.headers['strict-transport-security']).toBeUndefined();
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).not.toContain('upgrade-insecure-requests');
  });

  it('sends HSTS and upgrade-insecure-requests when served over HTTPS', async () => {
    env.cookieSecure = true;
    env.serveClient = true;
    const res = await request(createApp()).get('/api/v1/health');
    expect(res.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    expect(res.headers['content-security-policy']).toContain('upgrade-insecure-requests');
  });
});

/* ------------------------------------------------------------------ */
/* #21 reserved community slugs                                         */
/* ------------------------------------------------------------------ */

describe('reserved community slugs', () => {
  it.each(['Filters', 'Suggested', 'New'])('gives a community named "%s" a slug the API can serve', async (name) => {
    const admin = await createAdmin();
    const res = await api()
      .post('/api/v1/communities')
      .set(admin.auth)
      .send({ name, description: 'Village group for testing', category: 'Town', location: { city: 'Guntur', state: 'Andhra Pradesh' } });
    expect(res.status).toBe(201);
    const { slug } = res.body.data;
    expect(slug).toBe(`${name.toLowerCase()}-2`);

    if (name !== 'New') {
      const page = await api().get(`/api/v1/communities/${slug}`).set(admin.auth);
      expect(page.status).toBe(200);
      expect(page.body.data.community.name).toBe(name);
    }
  });

  it('keeps counting past existing suffixed slugs', async () => {
    // The previous test may already have created "filters-2".
    if (!(await Community.exists({ slug: 'filters-2' }))) await Community.create({
      name: 'Filters old',
      slug: 'filters-2',
      description: 'Existing',
      location: { city: 'Guntur', state: 'Andhra Pradesh' },
      category: 'Town',
      createdBy: (await createUser()).user._id,
    });
    expect(await uniqueSlug(Community, 'Filters')).toBe('filters-3');
    expect(await uniqueSlug(Community, 'Filtered')).toBe('filtered');
  });
});

/* ------------------------------------------------------------------ */
/* /uploads never leaks the server's file system path                  */
/* ------------------------------------------------------------------ */

describe('/uploads 404s', () => {
  it.each(['/uploads/nope.png', '/uploads/posts/missing.jpg', '/uploads/posts/', '/uploads/../package.json'])(
    'returns a generic JSON 404 for %s',
    async (url) => {
      const res = await api().get(url);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ success: false, message: 'File not found' });
      expect(JSON.stringify(res.body)).not.toMatch(/ENOENT|stat|HomeTown_Hub|node_modules/);
    }
  );

  it('maps stray ENOENT and other file system errors to messages without paths', async () => {
    const { errorHandler } = await import('../src/middleware/errorHandler.js');
    const run = (err) => {
      const out = {};
      const res = {
        status(code) {
          out.status = code;
          return this;
        },
        json(body) {
          out.body = body;
          return this;
        },
      };
      errorHandler(err, {}, res, () => {});
      return out;
    };
    const enoent = Object.assign(new Error("ENOENT: no such file or directory, stat '/srv/secret/uploads/x.png'"), {
      code: 'ENOENT',
      syscall: 'stat',
      path: '/srv/secret/uploads/x.png',
      status: 404,
    });
    expect(run(enoent)).toEqual({ status: 404, body: { success: false, message: 'File not found' } });

    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const eacces = Object.assign(new Error("EACCES: permission denied, open '/srv/app/uploads/x.png'"), { code: 'EACCES', syscall: 'open' });
    const out = run(eacces);
    spy.mockRestore();
    expect(out.status).toBe(500);
    expect(out.body).toEqual({ success: false, message: 'Something went wrong. Please try again.' });
  });
});

/* ------------------------------------------------------------------ */
/* Broken multipart bodies are a 400, not a 500                        */
/* ------------------------------------------------------------------ */

describe('malformed multipart bodies', () => {
  const INVALID = 'Invalid upload. Please try again.';
  let auth;

  beforeAll(async () => {
    ({ auth } = await createUser());
  });

  it('returns 400 when the boundary is missing', async () => {
    const res = await api().put('/api/v1/users/me').set(auth).set('Content-Type', 'multipart/form-data').send('abc');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: INVALID });
  });

  it('returns 400 for a truncated part (Unexpected end of form)', async () => {
    const body = '--xx\r\nContent-Disposition: form-data; name="bio"\r\n\r\nhello';
    const res = await api().put('/api/v1/users/me').set(auth).set('Content-Type', 'multipart/form-data; boundary=xx').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: INVALID });
  });

  it('returns 400 for a malformed part header', async () => {
    const body = `--xx\r\n${'X'.repeat(90000)}\r\n\r\nvalue\r\n--xx--\r\n`;
    const res = await api().put('/api/v1/users/me').set(auth).set('Content-Type', 'multipart/form-data; boundary=xx').send(body);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(INVALID);
  });

  it('returns 400 with a friendly message for multer limits', async () => {
    const files = Array.from({ length: 6 }, (_, i) => i);
    let req = api().put('/api/v1/users/me').set(auth);
    for (const i of files) req = req.attach('avatar', Buffer.from('x'), { filename: `a${i}.png`, contentType: 'image/png' });
    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.stack).toBeUndefined();
  });

  it('still accepts a well-formed multipart body', async () => {
    const res = await api().put('/api/v1/users/me').set(auth).field('bio', 'Multipart works');
    expect(res.status).toBe(200);
    expect(res.body.data.bio).toBe('Multipart works');
  });
});

/* ------------------------------------------------------------------ */
/* Write rate limit key                                                */
/* ------------------------------------------------------------------ */

describe('writeLimiter key', () => {
  it('uses the account id when signed in and the IP otherwise', async () => {
    const { writeKey } = await import('../src/middleware/rateLimit.js');
    expect(writeKey({ user: { _id: 'abc123' }, ip: '10.0.0.1' })).toBe('user:abc123');
    expect(writeKey({ ip: '10.0.0.1' })).toBe('ip:10.0.0.1');
    expect(writeKey({ ip: '10.0.0.2' })).not.toBe(writeKey({ ip: '10.0.0.1' }));
    // Two accounts behind the same IP get separate budgets.
    expect(writeKey({ user: { _id: 'a' }, ip: '10.0.0.1' })).not.toBe(writeKey({ user: { _id: 'b' }, ip: '10.0.0.1' }));
    // IPv6 addresses are grouped by /56 subnet so a client can't rotate through its own range.
    expect(writeKey({ ip: '2001:db8:abcd:12::1' })).toBe(writeKey({ ip: '2001:db8:abcd:12::ffff' }));
  });
});
