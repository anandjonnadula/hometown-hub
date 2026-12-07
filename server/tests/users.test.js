import { describe, it, expect, beforeAll } from 'vitest';
import { api, setupDB, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { User, Community, Post, Event } from '../src/models/index.js';

setupDB();

// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

const day = 24 * 60 * 60 * 1000;

describe('GET /users/me/communities', () => {
  let me;
  let owner;
  let joinedA;
  let joinedB;
  let pendingC;
  let pendingCommunity;

  beforeAll(async () => {
    me = await createUser();
    owner = await createUser();
    joinedA = await createCommunity(owner.user, { name: 'Joined Alpha' });
    joinedB = await createCommunity(owner.user, { name: 'Joined Beta' });
    pendingC = await createCommunity(owner.user, { name: 'Private Gamma', privacy: 'approval_required' });
    pendingCommunity = await createCommunity(owner.user, { name: 'Not Yet Approved', status: 'pending' });
    await addMember(joinedA, me.user);
    await addMember(joinedB, me.user, { role: 'moderator' });
    await addMember(pendingC, me.user, { status: 'pending' });
    await addMember(pendingCommunity, me.user);
  });

  it('lists my approved memberships in approved communities with myMembership', async () => {
    const res = await api().get('/api/v1/users/me/communities').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.meta).toBeUndefined();
    const names = res.body.data.map((c) => c.name).sort();
    expect(names).toEqual(['Joined Alpha', 'Joined Beta']);
    const beta = res.body.data.find((c) => c.name === 'Joined Beta');
    expect(beta.myMembership).toEqual({ role: 'moderator', status: 'approved' });
    expect(beta.__v).toBeUndefined();
    expect(beta.slug).toBeDefined();
    expect(beta.memberCount).toBe(2);
  });

  it('lists pending requests with ?status=pending', async () => {
    const res = await api().get('/api/v1/users/me/communities?status=pending').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.map((c) => c.name)).toEqual(['Private Gamma']);
    expect(res.body.data[0].myMembership).toEqual({ role: 'member', status: 'pending' });
  });

  it('returns an empty array when I have no memberships', async () => {
    const lonely = await createUser();
    const res = await api().get('/api/v1/users/me/communities').set(lonely.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('rejects an invalid status with 400', async () => {
    const res = await api().get('/api/v1/users/me/communities?status=banned').set(me.auth);
    expect(res.status).toBe(400);
  });

  it('requires login', async () => {
    const res = await api().get('/api/v1/users/me/communities');
    expect(res.status).toBe(401);
  });
});

describe('GET /users/me/community-requests', () => {
  it('lists communities I created in any status, newest first', async () => {
    const me = await createUser();
    const other = await createUser();
    const a = await createCommunity(me.user, { name: 'Request One', status: 'approved' });
    const b = await createCommunity(me.user, { name: 'Request Two', status: 'pending' });
    const c = await createCommunity(me.user, { name: 'Request Three', status: 'rejected' });
    await createCommunity(other.user, { name: 'Someone Else' });
    await Community.collection.updateOne({ _id: a._id }, { $set: { createdAt: new Date(Date.now() - 3 * day) } });
    await Community.collection.updateOne({ _id: b._id }, { $set: { createdAt: new Date(Date.now() - 1 * day) } });
    await Community.collection.updateOne({ _id: c._id }, { $set: { createdAt: new Date(Date.now() - 2 * day) } });

    const res = await api().get('/api/v1/users/me/community-requests').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.map((x) => x.name)).toEqual(['Request Two', 'Request Three', 'Request One']);
    expect(res.body.data.map((x) => x.status)).toEqual(['pending', 'rejected', 'approved']);
    expect(res.body.data[0].__v).toBeUndefined();
  });

  it('requires login', async () => {
    const res = await api().get('/api/v1/users/me/community-requests');
    expect(res.status).toBe(401);
  });
});

describe('PUT /users/me', () => {
  it('updates profile fields with JSON and merges hometown over existing values', async () => {
    const me = await createUser({ hometown: { village: 'Nunna', city: 'Vijayawada', state: 'Andhra Pradesh', country: 'India' } });
    const res = await api()
      .put('/api/v1/users/me')
      .set(me.auth)
      .send({
        name: '  Sita Rani ',
        bio: 'Proud Nunna girl living in Pune.',
        currentCity: 'Pune',
        hometown: { district: 'Krishna' },
        onboarded: true,
      });
    expect(res.status).toBe(200);
    const user = res.body.data;
    expect(user.name).toBe('Sita Rani');
    expect(user.bio).toBe('Proud Nunna girl living in Pune.');
    expect(user.currentCity).toBe('Pune');
    expect(user.onboarded).toBe(true);
    expect(user.hometown).toEqual({ village: 'Nunna', city: 'Vijayawada', district: 'Krishna', state: 'Andhra Pradesh', country: 'India' });
    expect(user.email).toBe(me.user.email);
    expect(user.passwordHash).toBeUndefined();
  });

  it('ignores fields that are not editable (role, status, email)', async () => {
    const me = await createUser();
    const res = await api()
      .put('/api/v1/users/me')
      .set(me.auth)
      .send({ role: 'platform_admin', status: 'active', email: 'hijack@test.dev', bio: 'hi' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('user');
    expect(res.body.data.email).toBe(me.user.email);
  });

  it('accepts multipart with avatar and cover files and string form values', async () => {
    const me = await createUser();
    const res = await api()
      .put('/api/v1/users/me')
      .set(me.auth)
      .field('name', 'Multipart Person')
      .field('onboarded', 'true')
      .field('hometown', JSON.stringify({ city: 'Tenali', state: 'Andhra Pradesh' }))
      .attach('avatar', PNG, 'avatar.png')
      .attach('cover', PNG, 'cover.png');
    expect(res.status).toBe(200);
    const user = res.body.data;
    expect(user.name).toBe('Multipart Person');
    expect(user.onboarded).toBe(true);
    expect(user.hometown.city).toBe('Tenali');
    expect(user.avatarUrl).toMatch(/\/uploads\/avatars\/.+\.png$/);
    expect(user.coverUrl).toMatch(/\/uploads\/covers\/.+\.png$/);

    const avatarPath = user.avatarUrl.slice(user.avatarUrl.indexOf('/uploads/'));
    const img = await api().get(avatarPath);
    expect(img.status).toBe(200);
  });

  it('removes avatar and cover with removeAvatar/removeCover', async () => {
    const me = await createUser();
    await User.updateOne({ _id: me.user._id }, { avatarUrl: 'https://img.test/a.png', coverUrl: 'https://img.test/c.png' });
    const res = await api().put('/api/v1/users/me').set(me.auth).send({ removeAvatar: true, removeCover: 'true' });
    expect(res.status).toBe(200);
    expect(res.body.data.avatarUrl).toBe('');
    expect(res.body.data.coverUrl).toBe('');
  });

  it('returns the current user unchanged for an empty body', async () => {
    const me = await createUser();
    const res = await api().put('/api/v1/users/me').set(me.auth).send({});
    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(String(me.user._id));
  });

  it('rejects non-image uploads with 400', async () => {
    const me = await createUser();
    const res = await api()
      .put('/api/v1/users/me')
      .set(me.auth)
      .attach('avatar', Buffer.from('hello'), { filename: 'x.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/JPG, PNG, WEBP or GIF/);
  });

  it.each([
    [{ bio: 'x'.repeat(301) }, 'bio'],
    [{ name: 'A' }, 'name'],
    [{ currentCity: 'x'.repeat(81) }, 'currentCity'],
  ])('validates %o', async (body, field) => {
    const me = await createUser();
    const res = await api().put('/api/v1/users/me').set(me.auth).send(body);
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe(field);
  });

  it.each([
    ['city', 'City'],
    ['village', 'Village'],
    ['district', 'District'],
    ['state', 'State'],
    ['country', 'Country'],
  ])('gives a friendly message for an over-long hometown %s', async (key, label) => {
    const me = await createUser();
    const res = await api()
      .put('/api/v1/users/me')
      .set(me.auth)
      .send({ hometown: { [key]: 'x'.repeat(81) } });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(`${label} must be at most 80 characters`);
    expect(res.body.errors[0].field).toBe(`hometown.${key}`);
  });

  it('rejects a hometown string that is not valid JSON instead of ignoring it', async () => {
    const me = await createUser();
    const res = await api().put('/api/v1/users/me').set(me.auth).send({ hometown: 'notjson' });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('hometown');
    expect(res.body.message).toMatch(/Location must be an object/);
    expect((await User.findById(me.user._id).lean()).hometown.city).toBe('Guntur');
  });

  it('still accepts a hometown sent as a JSON string (multipart forms)', async () => {
    const me = await createUser();
    const res = await api()
      .put('/api/v1/users/me')
      .set(me.auth)
      .field('hometown', JSON.stringify({ city: 'Tenali' }));
    expect(res.status).toBe(200);
    expect(res.body.data.hometown.city).toBe('Tenali');
  });

  it.each([
    ['true', true],
    ['On', true],
    ['yes', true],
    ['1', true],
    ['false', false],
    ['off', false],
    ['NO', false],
    ['0', false],
  ])('reads onboarded=%s as %s', async (value, expected) => {
    const me = await createUser({ onboarded: !expected });
    const res = await api().put('/api/v1/users/me').set(me.auth).field('onboarded', value);
    expect(res.status).toBe(200);
    expect(res.body.data.onboarded).toBe(expected);
  });

  it.each(['maybe', '', 'truthy', 2])('rejects onboarded=%o with 400 instead of treating it as false', async (value) => {
    const me = await createUser({ onboarded: true });
    const res = await api().put('/api/v1/users/me').set(me.auth).send({ onboarded: value });
    expect(res.status).toBe(400);
    expect(res.body.errors[0]).toEqual({ field: 'onboarded', message: 'Must be true or false' });
    expect((await User.findById(me.user._id).lean()).onboarded).toBe(true);
  });

  it('requires login', async () => {
    const res = await api().put('/api/v1/users/me').send({ bio: 'x' });
    expect(res.status).toBe(401);
  });
});

describe('GET /users/:id and /users/:id/posts', () => {
  let target;
  let viewer;
  let admin;
  let owner;
  let publicCommunity;
  let privateCommunity;
  let secondPublic;
  let bannedCommunity;
  let pendingCommunity;

  beforeAll(async () => {
    target = await createUser({ name: 'Profile Target' });
    viewer = await createUser({ name: 'Profile Viewer' });
    admin = await createAdmin();
    owner = await createUser();

    publicCommunity = await createCommunity(owner.user, { name: 'Public Place' });
    secondPublic = await createCommunity(owner.user, { name: 'Second Public' });
    privateCommunity = await createCommunity(owner.user, { name: 'Private Place', privacy: 'approval_required' });
    bannedCommunity = await createCommunity(owner.user, { name: 'Banned Place' });
    pendingCommunity = await createCommunity(target.user, { name: 'Pending Place', status: 'pending' });

    await addMember(publicCommunity, target.user, { role: 'moderator' });
    await addMember(secondPublic, target.user);
    await addMember(privateCommunity, target.user);
    await addMember(bannedCommunity, target.user);
    await addMember(bannedCommunity, viewer.user, { status: 'banned' });

    const now = Date.now();
    await Post.create([
      { community: publicCommunity._id, author: target.user._id, content: 'Public post 1', createdAt: new Date(now - 5000), likes: [viewer.user._id], likeCount: 1 },
      { community: publicCommunity._id, author: target.user._id, content: 'Public post 2', createdAt: new Date(now - 4000) },
      { community: secondPublic._id, author: target.user._id, content: 'Second public post', createdAt: new Date(now - 3000) },
      { community: publicCommunity._id, author: target.user._id, content: 'Hidden post', isHidden: true, createdAt: new Date(now - 2000) },
      { community: privateCommunity._id, author: target.user._id, content: 'Private post', createdAt: new Date(now - 1000) },
      { community: bannedCommunity._id, author: target.user._id, content: 'Post where viewer is banned', createdAt: new Date(now - 500) },
      { community: publicCommunity._id, author: owner.user._id, content: 'Someone else' },
    ]);

    await Event.create([
      {
        community: publicCommunity._id,
        createdBy: owner.user._id,
        title: 'Upcoming meet',
        startDateTime: new Date(now + 3 * day),
        attendees: [target.user._id],
        attendeeCount: 1,
      },
      {
        community: publicCommunity._id,
        createdBy: owner.user._id,
        title: 'Cancelled meet',
        startDateTime: new Date(now + 3 * day),
        status: 'cancelled',
        attendees: [target.user._id],
        attendeeCount: 1,
      },
      {
        community: publicCommunity._id,
        createdBy: owner.user._id,
        title: 'Past meet',
        startDateTime: new Date(now - 3 * day),
        endDateTime: new Date(now - 3 * day + 3600000),
        attendees: [target.user._id],
        attendeeCount: 1,
      },
      {
        community: publicCommunity._id,
        createdBy: owner.user._id,
        title: 'Ongoing meet',
        startDateTime: new Date(now - 3600000),
        endDateTime: new Date(now + 3600000),
        attendees: [target.user._id],
        attendeeCount: 1,
      },
    ]);
  });

  it('returns the public profile, stats and communities to another user (no email)', async () => {
    const res = await api().get(`/api/v1/users/${target.user._id}`).set(viewer.auth);
    expect(res.status).toBe(200);
    const { user, stats, communities } = res.body.data;
    expect(user._id).toBe(String(target.user._id));
    expect(user.name).toBe('Profile Target');
    expect(user).toHaveProperty('avatarUrl');
    expect(user).toHaveProperty('hometown');
    expect(user).toHaveProperty('currentCity');
    expect(user).toHaveProperty('bio');
    expect(user).toHaveProperty('coverUrl');
    expect(user).toHaveProperty('createdAt');
    expect(user.status).toBe('active');
    expect(user.role).toBe('user');
    expect(user.email).toBeUndefined();
    expect(user.passwordHash).toBeUndefined();
    expect(user.onboarded).toBeUndefined();

    // approved memberships in approved communities (pending community excluded)
    expect(stats.communities).toBe(4);
    // viewer can see 3 public posts (not hidden, not private, not where banned)
    expect(stats.posts).toBe(3);
    // upcoming + ongoing (cancelled and past excluded)
    expect(stats.eventsAttending).toBe(2);

    expect(communities).toHaveLength(4);
    expect(communities.map((c) => c.name)).not.toContain('Pending Place');
    const pub = communities.find((c) => c.name === 'Public Place');
    expect(pub.myRole).toBe('moderator');
    expect(pub.memberCount).toBe(2);
    expect(pub.slug).toBeDefined();
    expect(pub).toHaveProperty('location');
    expect(pub).toHaveProperty('privacy');
    expect(pub.__v).toBeUndefined();
  });

  it('includes the email for self and platform admins', async () => {
    const self = await api().get(`/api/v1/users/${target.user._id}`).set(target.auth);
    expect(self.body.data.user.email).toBe(target.user.email);
    const byAdmin = await api().get(`/api/v1/users/${target.user._id}`).set(admin.auth);
    expect(byAdmin.body.data.user.email).toBe(target.user.email);
  });

  it('caps the communities list at 12 while stats count all of them', async () => {
    const busy = await createUser();
    for (let i = 0; i < 14; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const c = await createCommunity(owner.user, { name: `Busy Community ${i}` });
      // eslint-disable-next-line no-await-in-loop
      await addMember(c, busy.user);
    }
    const res = await api().get(`/api/v1/users/${busy.user._id}`).set(viewer.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.communities).toHaveLength(12);
    expect(res.body.data.stats.communities).toBe(14);
  });

  it('returns 404 for an unknown user and 400 for an invalid id', async () => {
    const missing = await api().get('/api/v1/users/64b7f0c2a1b2c3d4e5f60718').set(viewer.auth);
    expect(missing.status).toBe(404);
    expect(missing.body.success).toBe(false);
    const bad = await api().get('/api/v1/users/not-an-id').set(viewer.auth);
    expect(bad.status).toBe(400);
  });

  it('requires login', async () => {
    const res = await api().get(`/api/v1/users/${target.user._id}`);
    expect(res.status).toBe(401);
  });

  it('lists only posts the viewer can see, newest first, as Post DTOs', async () => {
    const res = await api().get(`/api/v1/users/${target.user._id}/posts`).set(viewer.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.map((p) => p.content)).toEqual(['Second public post', 'Public post 2', 'Public post 1']);
    expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1, hasMore: false });
    const post = res.body.data[2];
    expect(post.likedByMe).toBe(true);
    expect(post.likes).toBeUndefined();
    expect(post.__v).toBeUndefined();
    expect(post.author.name).toBe('Profile Target');
    expect(post.author.email).toBeUndefined();
    expect(post.community.name).toBe('Public Place');
    expect(post.community.slug).toBeDefined();
  });

  it('shows private-community posts to approved members of that community', async () => {
    const insider = await createUser();
    await addMember(privateCommunity, insider.user);
    const res = await api().get(`/api/v1/users/${target.user._id}/posts`).set(insider.auth);
    expect(res.body.data.map((p) => p.content)).toEqual([
      'Post where viewer is banned',
      'Private post',
      'Second public post',
      'Public post 2',
      'Public post 1',
    ]);
  });

  it('shows everything including hidden posts to a platform admin', async () => {
    const res = await api().get(`/api/v1/users/${target.user._id}/posts`).set(admin.auth);
    expect(res.body.meta.total).toBe(6);
    expect(res.body.data.map((p) => p.content)).toContain('Hidden post');
  });

  it('hides hidden posts even from the author', async () => {
    const res = await api().get(`/api/v1/users/${target.user._id}/posts`).set(target.auth);
    expect(res.body.data.map((p) => p.content)).not.toContain('Hidden post');
    expect(res.body.meta.total).toBe(5);
  });

  it('paginates', async () => {
    const page1 = await api().get(`/api/v1/users/${target.user._id}/posts?limit=2`).set(viewer.auth);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2, hasMore: true });
    const page2 = await api().get(`/api/v1/users/${target.user._id}/posts?limit=2&page=2`).set(viewer.auth);
    expect(page2.body.data.map((p) => p.content)).toEqual(['Public post 1']);
    expect(page2.body.meta.hasMore).toBe(false);
  });

  it('validates pagination and ids', async () => {
    const tooBig = await api().get(`/api/v1/users/${target.user._id}/posts?limit=500`).set(viewer.auth);
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.message).toBe('Limit must be 50 or less');
    const zero = await api().get(`/api/v1/users/${target.user._id}/posts?page=0`).set(viewer.auth);
    expect(zero.status).toBe(400);
    expect(zero.body.message).toBe('Page must be 1 or more');
    const word = await api().get(`/api/v1/users/${target.user._id}/posts?page=abc`).set(viewer.auth);
    expect(word.status).toBe(400);
    expect(word.body.message).toBe('Page must be a number');
    const bad = await api().get('/api/v1/users/123/posts').set(viewer.auth);
    expect(bad.status).toBe(400);
  });

  it('returns 404 for posts of an unknown user and an empty list for a user without posts', async () => {
    const missing = await api().get('/api/v1/users/64b7f0c2a1b2c3d4e5f60718/posts').set(viewer.auth);
    expect(missing.status).toBe(404);
    const res = await api().get(`/api/v1/users/${viewer.user._id}/posts`).set(viewer.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.total).toBe(0);
  });

  it('requires login for posts', async () => {
    const res = await api().get(`/api/v1/users/${target.user._id}/posts`);
    expect(res.status).toBe(401);
  });
});
