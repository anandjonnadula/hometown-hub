import { describe, it, expect, beforeAll } from 'vitest';
import { api, setupDB, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { Community, Membership, Event, Post, Category, Notification } from '../src/models/index.js';

setupDB();

// Managed community categories, as seeded. "Heritage" was retired by an admin.
beforeAll(async () => {
  await Category.create([
    ...['Village', 'Town', 'City', 'Diaspora', 'Alumni', 'Culture'].map((name) => ({ name, slug: name.toLowerCase(), type: 'community' })),
    { name: 'Heritage', slug: 'heritage', type: 'community', isActive: false },
    { name: 'Help & Support', slug: 'help-support', type: 'post' },
  ]);
});

// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

const validBody = (overrides = {}) => ({
  name: 'Tenali Friends',
  description: 'A friendly place for people from Tenali',
  location: { city: 'Tenali', district: 'Guntur', state: 'Andhra Pradesh' },
  category: 'Town',
  tags: ['heritage', 'Food'],
  rules: ['Be kind', 'No spam'],
  privacy: 'public',
  ...overrides,
});

describe('POST /communities', () => {
  it('requires login', async () => {
    const res = await api().post('/api/v1/communities').send(validBody());
    expect(res.status).toBe(401);
  });

  it('creates a pending community with no members for a regular user', async () => {
    const { user, auth } = await createUser();
    const res = await api().post('/api/v1/communities').set(auth).send(validBody());
    expect(res.status).toBe(201);
    const c = res.body.data;
    expect(c.status).toBe('pending');
    expect(c.memberCount).toBe(0);
    expect(c.slug).toBe('tenali-friends');
    expect(c.tags).toEqual(['heritage', 'food']);
    expect(String(c.createdBy)).toBe(String(user._id));
    expect(c.__v).toBeUndefined();
    expect(await Membership.countDocuments({ community: c._id })).toBe(0);
  });

  it('generates a unique slug for duplicate names', async () => {
    const { auth } = await createUser();
    const { auth: otherAuth } = await createUser();
    const res = await api().post('/api/v1/communities').set(auth).send(validBody({ name: 'Slug Twin' }));
    const res2 = await api().post('/api/v1/communities').set(otherAuth).send(validBody({ name: 'Slug Twin' }));
    expect(res.body.data.slug).toBe('slug-twin');
    expect(res2.body.data.slug).toBe('slug-twin-2');
  });

  it('refuses a second pending request with the same name from the same person', async () => {
    const { auth } = await createUser();
    const first = await api().post('/api/v1/communities').set(auth).send(validBody({ name: 'Repeat Request Club' }));
    expect(first.status).toBe(201);
    const again = await api().post('/api/v1/communities').set(auth).send(validBody({ name: '  repeat REQUEST club ' }));
    expect(again.status).toBe(409);
    expect(again.body.message).toBe('You already have a pending request with this name');
    expect(await Community.countDocuments({ name: /^repeat request club$/i })).toBe(1);

    // Once the request is decided, the same name can be requested again
    await Community.updateOne({ _id: first.body.data._id }, { status: 'rejected' });
    expect((await api().post('/api/v1/communities').set(auth).send(validBody({ name: 'Repeat Request Club' }))).status).toBe(201);
  });

  it('only accepts managed, active community categories and stores the canonical name', async () => {
    const { auth } = await createUser();
    const bySlug = await api().post('/api/v1/communities').set(auth).send(validBody({ name: 'Category Slug Town', category: '  cITY ' }));
    expect(bySlug.status).toBe(201);
    expect(bySlug.body.data.category).toBe('City');

    for (const category of ['Hometown', 'Heritage', 'Help & Support']) {
      // eslint-disable-next-line no-await-in-loop
      const res = await api().post('/api/v1/communities').set(auth).send(validBody({ name: `Bad ${category} Place`, category }));
      expect(res.status).toBe(400);
      expect(res.body.message).toBe(`"${category}" is not one of our community categories. Please choose one from the list`);
      expect(res.body.errors[0].field).toBe('category');
    }
    expect(await Community.countDocuments({ category: { $in: ['Hometown', 'Heritage', 'Help & Support'] } })).toBe(0);
  });

  it('defaults to Village, or the first active category when Village is retired', async () => {
    const { auth } = await createUser();
    const body = validBody({ name: 'No Category Given' });
    delete body.category;
    const res = await api().post('/api/v1/communities').set(auth).send(body);
    expect(res.status).toBe(201);
    expect(res.body.data.category).toBe('Village');

    await Category.updateOne({ type: 'community', slug: 'village' }, { isActive: false });
    try {
      const res2 = await api().post('/api/v1/communities').set(auth).send({ ...body, name: 'Still No Category' });
      expect(res2.status).toBe(201);
      expect(res2.body.data.category).toBe('Alumni');
    } finally {
      await Category.updateOne({ type: 'community', slug: 'village' }, { isActive: true });
    }
  });

  it('approves immediately for a platform admin and makes them admin member', async () => {
    const { user, auth } = await createAdmin();
    const res = await api().post('/api/v1/communities').set(auth).send(validBody({ name: 'Admin Made Community' }));
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('approved');
    expect(res.body.data.memberCount).toBe(1);
    const m = await Membership.findOne({ community: res.body.data._id, user: user._id }).lean();
    expect(m.role).toBe('admin');
    expect(m.status).toBe('approved');
  });

  it('accepts multipart with a cover image and string fields', async () => {
    const { auth } = await createUser();
    const res = await api()
      .post('/api/v1/communities')
      .set(auth)
      .field('name', 'Multipart Village')
      .field('description', 'Created through a multipart form')
      .field('location', JSON.stringify({ city: 'Ongole', state: 'Andhra Pradesh' }))
      .field('tags', 'one, two')
      .field('rules', '["Rule A","Rule B"]')
      .field('privacy', 'approval_required')
      .attach('cover', PNG, 'x.png');
    expect(res.status).toBe(201);
    expect(res.body.data.coverImageUrl).toMatch(/\/uploads\/communities\/.+\.png$/);
    expect(res.body.data.tags).toEqual(['one', 'two']);
    expect(res.body.data.rules).toEqual(['Rule A', 'Rule B']);
    expect(res.body.data.privacy).toBe('approval_required');
    expect(res.body.data.location.city).toBe('Ongole');
  });

  it('rejects non-image uploads', async () => {
    const { auth } = await createUser();
    const res = await api()
      .post('/api/v1/communities')
      .set(auth)
      .field('name', 'Bad Upload')
      .field('description', 'Trying to upload a text file')
      .field('location', JSON.stringify({ city: 'Ongole', state: 'AP' }))
      .attach('cover', Buffer.from('hello'), { filename: 'x.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });

  it('validates required fields with friendly messages', async () => {
    const { auth } = await createUser();
    const res = await api().post('/api/v1/communities').set(auth).send({ name: 'ab', description: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['name', 'description']));

    const res2 = await api()
      .post('/api/v1/communities')
      .set(auth)
      .send(validBody({ location: { city: 'Tenali' } }));
    expect(res2.status).toBe(400);
    expect(res2.body.message).toBe('State is required');

    const res3 = await api().post('/api/v1/communities').set(auth).send(validBody({ privacy: 'secret' }));
    expect(res3.status).toBe(400);
  });
});

describe('GET /communities', () => {
  let owner;
  beforeAll(async () => {
    ({ user: owner } = await createUser());
    const a = await createCommunity(owner, {
      name: 'Bapatla Beach Lovers',
      location: { city: 'Bapatla', district: 'Bapatla', state: 'Andhra Pradesh' },
      category: 'Town',
    });
    const b = await createCommunity(owner, {
      name: 'Warangal Fort Club',
      location: { city: 'Warangal', village: 'Hanamkonda', state: 'Telangana' },
      category: 'City',
    });
    const c = await createCommunity(owner, {
      name: 'Madurai Temple Town',
      location: { city: 'Madurai', state: 'Tamil Nadu' },
      category: 'Heritage',
    });
    await Community.updateOne({ _id: a._id }, { memberCount: 50, lastActivityAt: new Date('2026-01-01'), tags: ['beach'] });
    await Community.updateOne({ _id: b._id }, { memberCount: 10, lastActivityAt: new Date('2026-11-01') });
    await Community.updateOne({ _id: c._id }, { memberCount: 30, lastActivityAt: new Date('2025-01-01') });
    await createCommunity(owner, { name: 'Hidden Pending Place', status: 'pending', location: { city: 'Bapatla', state: 'Andhra Pradesh' } });
    await createCommunity(owner, { name: 'Hidden Rejected Place', status: 'rejected', location: { city: 'Bapatla', state: 'Andhra Pradesh' } });
  });

  it('lists only approved communities for guests with myMembership null', async () => {
    const res = await api().get('/api/v1/communities?limit=50');
    expect(res.status).toBe(200);
    const names = res.body.data.map((c) => c.name);
    expect(names).not.toContain('Hidden Pending Place');
    expect(names).not.toContain('Hidden Rejected Place');
    expect(res.body.data.every((c) => c.status === 'approved')).toBe(true);
    expect(res.body.data.every((c) => c.myMembership === null)).toBe(true);
    expect(res.body.data.every((c) => c.__v === undefined)).toBe(true);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 50 });
  });

  it('uses default limit 12 and the pagination envelope', async () => {
    const res = await api().get('/api/v1/communities');
    expect(res.body.meta.limit).toBe(12);
    expect(res.body.meta).toHaveProperty('hasMore');
    expect(res.body.meta).toHaveProperty('totalPages');
  });

  it('sorts popular by memberCount desc by default', async () => {
    const res = await api().get('/api/v1/communities?search=a&limit=50');
    const counts = res.body.data.map((c) => c.memberCount);
    expect([...counts].sort((x, y) => y - x)).toEqual(counts);
  });

  it('sorts active by lastActivityAt desc', async () => {
    const res = await api().get('/api/v1/communities?sort=active&limit=50');
    const dates = res.body.data.map((c) => new Date(c.lastActivityAt).getTime());
    expect([...dates].sort((x, y) => y - x)).toEqual(dates);
  });

  it('sorts newest by createdAt desc', async () => {
    const res = await api().get('/api/v1/communities?sort=newest&limit=50');
    const dates = res.body.data.map((c) => new Date(c.createdAt).getTime());
    expect([...dates].sort((x, y) => y - x)).toEqual(dates);
  });

  it('searches partial words case-insensitively across fields', async () => {
    let res = await api().get('/api/v1/communities?search=warang');
    expect(res.body.data.map((c) => c.name)).toEqual(['Warangal Fort Club']);
    res = await api().get('/api/v1/communities?search=HANAM');
    expect(res.body.data.map((c) => c.name)).toEqual(['Warangal Fort Club']);
    res = await api().get('/api/v1/communities?search=tamil');
    expect(res.body.data.map((c) => c.name)).toEqual(['Madurai Temple Town']);
    res = await api().get('/api/v1/communities?search=beach');
    expect(res.body.data.map((c) => c.name)).toEqual(['Bapatla Beach Lovers']);
  });

  it('escapes regex characters in search', async () => {
    const res = await api().get('/api/v1/communities?search=' + encodeURIComponent('.*('));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('filters by state, city and category case-insensitively', async () => {
    let res = await api().get('/api/v1/communities?state=telangana');
    expect(res.body.data.map((c) => c.name)).toEqual(['Warangal Fort Club']);
    res = await api().get('/api/v1/communities?city=MADURAI');
    expect(res.body.data.map((c) => c.name)).toEqual(['Madurai Temple Town']);
    res = await api().get('/api/v1/communities?category=heritage');
    expect(res.body.data.map((c) => c.name)).toEqual(['Madurai Temple Town']);
    res = await api().get('/api/v1/communities?state=Andhra');
    expect(res.body.data.map((c) => c.name)).not.toContain('Bapatla Beach Lovers');
  });

  it('includes myMembership for logged-in users', async () => {
    const { user, auth } = await createUser();
    const c = await Community.findOne({ name: 'Warangal Fort Club' });
    await addMember(c, user);
    const res = await api().get('/api/v1/communities?search=warangal').set(auth);
    expect(res.body.data[0].myMembership).toEqual({ role: 'member', status: 'approved' });
  });

  it('rejects invalid query values', async () => {
    expect((await api().get('/api/v1/communities?sort=weird')).status).toBe(400);
    expect((await api().get('/api/v1/communities?limit=500')).status).toBe(400);
    expect((await api().get('/api/v1/communities?page=0')).status).toBe(400);
  });
});

describe('GET /communities/filters', () => {
  it('returns distinct sorted states and categories of approved communities', async () => {
    const { user } = await createUser();
    await createCommunity(user, { location: { city: 'Mysuru', state: 'Karnataka' }, category: 'Zeta' });
    await createCommunity(user, { location: { city: 'Kochi', state: 'Kerala' }, category: 'Alpha' });
    await createCommunity(user, { location: { city: 'Kochi', state: 'Zzz Secret State' }, category: 'Secret', status: 'pending' });
    const res = await api().get('/api/v1/communities/filters');
    expect(res.status).toBe(200);
    const { states, categories } = res.body.data;
    expect(states).toEqual(expect.arrayContaining(['Karnataka', 'Kerala']));
    expect(states).not.toContain('Zzz Secret State');
    expect(categories).not.toContain('Secret');
    expect([...states].sort((a, b) => a.localeCompare(b))).toEqual(states);
    expect([...categories].sort((a, b) => a.localeCompare(b))).toEqual(categories);
  });
});

describe('GET /communities/suggested', () => {
  it('requires login', async () => {
    expect((await api().get('/api/v1/communities/suggested')).status).toBe(401);
  });

  it('ranks hometown matches first, excludes my memberships and fills with popular', async () => {
    const { user: owner } = await createUser();
    const { user, auth } = await createUser({
      hometown: { village: 'Pedakakani', city: 'Rajahmundry', district: 'East Godavari', state: 'Goa' },
    });
    const villageMatch = await createCommunity(owner, {
      name: 'Pedakakani Village',
      location: { village: 'pedakakani', city: 'Somewhere', state: 'Elsewhere' },
    });
    const cityMatch = await createCommunity(owner, {
      name: 'Rajahmundry Riverside',
      location: { city: 'RAJAHMUNDRY', state: 'Elsewhere' },
    });
    const stateMatch = await createCommunity(owner, { name: 'Goa Beaches', location: { city: 'Panaji', state: 'goa' } });
    const joined = await createCommunity(owner, { name: 'Rajahmundry Joined', location: { city: 'Rajahmundry', state: 'Goa' } });
    const pending = await createCommunity(owner, { name: 'Rajahmundry Pending', location: { city: 'Rajahmundry', state: 'Goa' } });
    const rejectedMine = await createCommunity(owner, { name: 'Rajahmundry Rejected', location: { city: 'Rajahmundry', state: 'Elsewhere' } });
    await createCommunity(owner, { name: 'Rajahmundry Unapproved', status: 'pending', location: { city: 'Rajahmundry', state: 'Goa' } });
    await addMember(joined, user);
    await addMember(pending, user, { status: 'pending' });
    await addMember(rejectedMine, user, { status: 'rejected' });
    await Community.updateOne({ _id: villageMatch._id }, { memberCount: 1 });
    await Community.updateOne({ _id: stateMatch._id }, { memberCount: 999 });
    await Community.updateOne({ _id: cityMatch._id }, { memberCount: 5 });

    const res = await api().get('/api/v1/communities/suggested').set(auth);
    expect(res.status).toBe(200);
    const list = res.body.data;
    expect(list.length).toBeLessThanOrEqual(8);
    const names = list.map((c) => c.name);
    expect(names[0]).toBe('Pedakakani Village');
    expect(names[1]).toBe('Rajahmundry Riverside');
    expect(names).toContain('Goa Beaches');
    expect(names.indexOf('Goa Beaches')).toBeGreaterThan(names.indexOf('Rajahmundry Rejected'));
    expect(names).not.toContain('Rajahmundry Joined');
    expect(names).not.toContain('Rajahmundry Pending');
    expect(names).not.toContain('Rajahmundry Unapproved');
    expect(list[0].matchReason).toBe('Matches your hometown Pedakakani');
    expect(list[1].matchReason).toBe('Matches your hometown Rajahmundry');
    expect(list.find((c) => c.name === 'Goa Beaches').matchReason).toBe('In your home state Goa');
    const rej = list.find((c) => c.name === 'Rajahmundry Rejected');
    expect(rej.myMembership).toEqual({ role: 'member', status: 'rejected' });
    // Filled to 8 with popular ones (there are plenty of other approved communities in this DB)
    expect(list.length).toBe(8);
    const fillers = list.filter((c) => !c.matchReason);
    expect(fillers.every((c) => c.status === 'approved')).toBe(true);
    expect(new Set(list.map((c) => c._id)).size).toBe(list.length);
  });

  it('returns popular communities when the user has no hometown', async () => {
    const { auth } = await createUser({ hometown: { city: '', state: '' } });
    const res = await api().get('/api/v1/communities/suggested').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((c) => c.matchReason === undefined)).toBe(true);
    const counts = res.body.data.map((c) => c.memberCount);
    expect([...counts].sort((a, b) => b - a)).toEqual(counts);
  });
});

describe('GET /communities/:slug', () => {
  it('returns the full detail shape by slug for a guest', async () => {
    const { user: owner } = await createUser({ name: 'Owner Person' });
    const { user: mod } = await createUser({ name: 'Mod Person' });
    const { user: member } = await createUser();
    const c = await createCommunity(owner, { name: 'Detail Town' });
    await addMember(c, mod, { role: 'moderator' });
    await addMember(c, member);
    const future = new Date(Date.now() + 86400000);
    const past = new Date(Date.now() - 86400000);
    await Event.create([
      { community: c._id, createdBy: owner._id, title: 'Future fest', startDateTime: future },
      { community: c._id, createdBy: owner._id, title: 'Cancelled fest', startDateTime: future, status: 'cancelled' },
      { community: c._id, createdBy: owner._id, title: 'Old fest', startDateTime: past },
    ]);
    await Post.create([
      { community: c._id, author: owner._id, content: 'visible' },
      { community: c._id, author: owner._id, content: 'hidden', isHidden: true },
    ]);

    const res = await api().get(`/api/v1/communities/${c.slug}`);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.community.name).toBe('Detail Town');
    expect(d.community.createdBy.name).toBe('Owner Person');
    expect(d.community.createdBy.passwordHash).toBeUndefined();
    expect(d.community.createdBy.email).toBeUndefined();
    expect(d.membership).toBeNull();
    expect(d.permissions).toEqual({ canView: true, canPost: false, canModerate: false, isAdmin: false });
    expect(d.stats).toEqual({ upcomingEvents: 1, posts: 1, members: 3 });
    expect(d.team.map((m) => m.user.name)).toEqual(['Owner Person', 'Mod Person']);
    expect(d.team[0]).toMatchObject({ role: 'admin', status: 'approved' });
    expect(d.team[0].user.passwordHash).toBeUndefined();
    expect(d.team[0]).toHaveProperty('joinedAt');
  });

  it('works by id and reports permissions for members, moderators and admins', async () => {
    const { user: owner, auth: ownerAuth } = await createUser();
    const { user: mod, auth: modAuth } = await createUser();
    const { user: member, auth: memberAuth } = await createUser();
    const { auth: platformAuth } = await createAdmin();
    const c = await createCommunity(owner);
    await addMember(c, mod, { role: 'moderator' });
    await addMember(c, member);

    let res = await api().get(`/api/v1/communities/${c._id}`).set(memberAuth);
    expect(res.status).toBe(200);
    expect(res.body.data.membership).toEqual({ role: 'member', status: 'approved' });
    expect(res.body.data.permissions).toEqual({ canView: true, canPost: true, canModerate: false, isAdmin: false });

    res = await api().get(`/api/v1/communities/${c._id}`).set(modAuth);
    expect(res.body.data.permissions).toEqual({ canView: true, canPost: true, canModerate: true, isAdmin: false });

    res = await api().get(`/api/v1/communities/${c.slug}`).set(ownerAuth);
    expect(res.body.data.permissions).toEqual({ canView: true, canPost: true, canModerate: true, isAdmin: true });

    res = await api().get(`/api/v1/communities/${c.slug}`).set(platformAuth);
    expect(res.body.data.membership).toBeNull();
    expect(res.body.data.permissions).toEqual({ canView: true, canPost: true, canModerate: true, isAdmin: true });
  });

  it('hides approval_required content permissions from non-members', async () => {
    const { user: owner } = await createUser();
    const { user: pendingUser, auth } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    await addMember(c, pendingUser, { status: 'pending' });
    const res = await api().get(`/api/v1/communities/${c.slug}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.membership).toEqual({ role: 'member', status: 'pending' });
    expect(res.body.data.permissions.canView).toBe(false);
    expect(res.body.data.permissions.canPost).toBe(false);
  });

  it('treats a suspended account as a guest', async () => {
    const { user: owner } = await createUser();
    const { user: suspendedUser, auth } = await createUser({ status: 'suspended' });
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    await addMember(c, suspendedUser, { role: 'moderator' });
    const res = await api().get(`/api/v1/communities/${c.slug}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.membership).toBeNull();
    expect(res.body.data.permissions).toEqual({ canView: false, canPost: false, canModerate: false, isAdmin: false });

    const mine = await Community.create({
      name: 'Suspended Request',
      slug: 'suspended-request',
      description: 'Created before the suspension',
      location: { city: 'X', state: 'Y' },
      createdBy: suspendedUser._id,
      status: 'pending',
    });
    expect((await api().get(`/api/v1/communities/${mine.slug}`).set(auth)).status).toBe(404);
  });

  it('counts only visible posts, matching the postCount shown on community cards', async () => {
    const { user: owner } = await createUser();
    const c = await createCommunity(owner, { name: 'Stats Agree Town' });
    await Post.create({ community: c._id, author: owner._id, content: 'visible' });
    await Post.create({ community: c._id, author: owner._id, content: 'hidden', isHidden: true });
    await Community.updateOne({ _id: c._id }, { postCount: 1 });
    const detail = await api().get(`/api/v1/communities/${c.slug}`);
    const list = await api().get('/api/v1/communities?search=Stats%20Agree%20Town');
    expect(detail.body.data.stats.posts).toBe(1);
    expect(list.body.data[0].postCount).toBe(detail.body.data.stats.posts);
  });

  it('returns 404 for pending/rejected communities except to the creator and platform admin', async () => {
    const { user: creator, auth: creatorAuth } = await createUser();
    const { auth: otherAuth } = await createUser();
    const { auth: platformAuth } = await createAdmin();
    const c = await Community.create({
      name: 'Waiting Room',
      slug: 'waiting-room',
      description: 'Waiting for approval',
      location: { city: 'X', state: 'Y' },
      createdBy: creator._id,
      status: 'pending',
    });
    expect((await api().get(`/api/v1/communities/${c.slug}`)).status).toBe(404);
    expect((await api().get(`/api/v1/communities/${c.slug}`).set(otherAuth)).status).toBe(404);
    const mine = await api().get(`/api/v1/communities/${c.slug}`).set(creatorAuth);
    expect(mine.status).toBe(200);
    expect(mine.body.data.community.status).toBe('pending');
    expect(mine.body.data.permissions.canPost).toBe(false);
    expect((await api().get(`/api/v1/communities/${c._id}`).set(platformAuth)).status).toBe(200);

    await Community.updateOne({ _id: c._id }, { status: 'rejected', rejectionReason: 'Duplicate' });
    expect((await api().get(`/api/v1/communities/${c.slug}`).set(otherAuth)).status).toBe(404);
    const rej = await api().get(`/api/v1/communities/${c.slug}`).set(creatorAuth);
    expect(rej.body.data.community.rejectionReason).toBe('Duplicate');
  });

  it('returns 404 for unknown slugs and ids', async () => {
    expect((await api().get('/api/v1/communities/no-such-place')).status).toBe(404);
    expect((await api().get('/api/v1/communities/507f1f77bcf86cd799439011')).status).toBe(404);
  });
});

describe('PUT /communities/:id', () => {
  it('lets a moderator edit details without changing the slug', async () => {
    const { user: owner } = await createUser();
    const { user: mod, auth } = await createUser();
    const c = await createCommunity(owner, { name: 'Old Name Town' });
    await addMember(c, mod, { role: 'moderator' });
    const res = await api()
      .put(`/api/v1/communities/${c._id}`)
      .set(auth)
      .send({ name: 'New Name Town', rules: ['Respect elders'], description: 'Updated description here', location: { village: 'Kothapalli' } });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('New Name Town');
    expect(res.body.data.slug).toBe(c.slug);
    expect(res.body.data.rules).toEqual(['Respect elders']);
    expect(res.body.data.location).toMatchObject({ village: 'Kothapalli', city: 'Guntur', state: 'Andhra Pradesh' });
    // tags untouched when omitted
    const fresh = await Community.findById(c._id).lean();
    expect(fresh.tags).toEqual([]);
  });

  it('uploads and removes a cover via multipart', async () => {
    const { user: owner, auth } = await createUser();
    const c = await createCommunity(owner);
    let res = await api().put(`/api/v1/communities/${c._id}`).set(auth).field('privacy', 'approval_required').attach('cover', PNG, 'x.png');
    expect(res.status).toBe(200);
    expect(res.body.data.coverImageUrl).toMatch(/\/uploads\/communities\//);
    expect(res.body.data.privacy).toBe('approval_required');
    res = await api().put(`/api/v1/communities/${c._id}`).set(auth).field('removeCover', 'true');
    expect(res.status).toBe(200);
    expect(res.body.data.coverImageUrl).toBe('');
  });

  it('forbids regular members, non-members and guests', async () => {
    const { user: owner } = await createUser();
    const { user: member, auth: memberAuth } = await createUser();
    const { auth: otherAuth } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, member);
    expect((await api().put(`/api/v1/communities/${c._id}`).send({ name: 'Nope' })).status).toBe(401);
    expect((await api().put(`/api/v1/communities/${c._id}`).set(memberAuth).send({ name: 'Nope Nope' })).status).toBe(403);
    expect((await api().put(`/api/v1/communities/${c._id}`).set(otherAuth).send({ name: 'Nope Nope' })).status).toBe(403);
  });

  it('lets a platform admin edit and validates input', async () => {
    const { user: owner } = await createUser();
    const { auth } = await createAdmin();
    const c = await createCommunity(owner);
    expect((await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ category: 'culture' })).body.data.category).toBe('Culture');
    expect((await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ name: 'x' })).status).toBe(400);
    expect((await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ location: { city: '' } })).status).toBe(400);
    expect((await api().put('/api/v1/communities/not-an-id').set(auth).send({ name: 'Valid Name' })).status).toBe(400);
    expect((await api().put('/api/v1/communities/507f1f77bcf86cd799439011').set(auth).send({ name: 'Valid Name' })).status).toBe(404);
  });
});

describe('PUT /communities/:id category', () => {
  it('refuses unmanaged categories but keeps a retired current category unchanged', async () => {
    const { user: owner, auth } = await createUser();
    const c = await createCommunity(owner, { category: 'Heritage' });

    const bogus = await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ category: 'Totally Bogus Category' });
    expect(bogus.status).toBe(400);
    expect(bogus.body.errors[0].field).toBe('category');
    expect((await Community.findById(c._id).lean()).category).toBe('Heritage');

    // The form sends the current (now retired) category back with other edits: still fine
    const same = await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ category: 'Heritage', description: 'Edited while retired' });
    expect(same.status).toBe(200);
    expect(same.body.data.category).toBe('Heritage');
    expect(same.body.data.description).toBe('Edited while retired');

    const moved = await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ category: 'town' });
    expect(moved.body.data.category).toBe('Town');
    // Once moved away, the retired category cannot be picked again
    expect((await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ category: 'Heritage' })).status).toBe(400);
  });
});

describe('PUT /communities/:id privacy', () => {
  it('approves every pending request when a community switches to public', async () => {
    const { user: owner, auth } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required', name: 'Opening Up Town' });
    const waiting = await Promise.all([createUser(), createUser()]);
    const { user: rejected } = await createUser();
    const { user: banned } = await createUser();
    for (const w of waiting) {
      // eslint-disable-next-line no-await-in-loop
      await addMember(c, w.user, { status: 'pending' });
    }
    await addMember(c, rejected, { status: 'rejected' });
    await addMember(c, banned, { status: 'banned' });

    const res = await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ privacy: 'public' });
    expect(res.status).toBe(200);
    expect(res.body.data.privacy).toBe('public');
    expect(res.body.data.memberCount).toBe(3);
    expect((await Community.findById(c._id).lean()).memberCount).toBe(3);

    const rows = await Membership.find({ community: c._id, user: { $in: waiting.map((w) => w.user._id) } }).lean();
    expect(rows.every((m) => m.status === 'approved' && m.joinedAt)).toBe(true);
    expect((await Membership.findOne({ community: c._id, user: rejected._id }).lean()).status).toBe('rejected');
    expect((await Membership.findOne({ community: c._id, user: banned._id }).lean()).status).toBe('banned');

    const notes = await Notification.find({ type: 'join_approved', refId: c._id }).lean();
    expect(notes.map((n) => String(n.recipient)).sort()).toEqual(waiting.map((w) => String(w.user._id)).sort());
    expect(notes[0].link).toBe(`/c/${c.slug}`);

    const page = await api().get(`/api/v1/communities/${c.slug}`).set(waiting[0].auth);
    expect(page.body.data.membership).toEqual({ role: 'member', status: 'approved' });
    expect(page.body.data.permissions.canPost).toBe(true);

    // Saving again as public changes nothing
    const again = await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ privacy: 'public' });
    expect(again.body.data.memberCount).toBe(3);
  });

  it('leaves pending requests alone for other edits', async () => {
    const { user: owner, auth } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    const { user } = await createUser();
    await addMember(c, user, { status: 'pending' });
    expect((await api().put(`/api/v1/communities/${c._id}`).set(auth).send({ description: 'Only the text changes' })).status).toBe(200);
    expect((await Membership.findOne({ community: c._id, user: user._id }).lean()).status).toBe('pending');
    expect((await Community.findById(c._id).lean()).memberCount).toBe(1);
  });
});
