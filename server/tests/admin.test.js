import { describe, it, expect, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { setupDB, api, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { User, Community, Membership, Post, Comment, Event, Report, Notification, Category } from '../src/models/index.js';
import { env } from '../src/config/env.js';

setupDB();

const DAY = 24 * 60 * 60 * 1000;
const fakeId = () => new mongoose.Types.ObjectId().toString();
const daysAgo = (n) => new Date(Date.now() - n * DAY);
// Day buckets follow APP_TIMEZONE (default Asia/Kolkata), not UTC.
const dateKey = (d, timeZone = env.appTimezone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

let admin;
let plain;

beforeAll(async () => {
  admin = await createAdmin({ name: 'Platform Boss' });
  plain = await createUser({ name: 'Plain User' });
});

describe('admin access control', () => {
  it('requires login, an active account and the platform admin role', async () => {
    expect((await api().get('/api/v1/admin/stats')).status).toBe(401);
    const asUser = await api().get('/api/v1/admin/stats').set(plain.auth);
    expect(asUser.status).toBe(403);
    expect(asUser.body.message).toBe('Platform admin access only');

    const suspendedAdmin = await createAdmin({ status: 'suspended' });
    expect((await api().get('/api/v1/admin/users').set(suspendedAdmin.auth)).status).toBe(403);
    await User.deleteOne({ _id: suspendedAdmin.user._id });

    for (const [method, path] of [
      ['get', '/api/v1/admin/communities'],
      ['patch', `/api/v1/admin/communities/${fakeId()}`],
      ['delete', `/api/v1/admin/communities/${fakeId()}`],
      ['get', '/api/v1/admin/users'],
      ['patch', `/api/v1/admin/users/${fakeId()}`],
      ['get', '/api/v1/admin/categories'],
      ['post', '/api/v1/admin/categories'],
      ['put', `/api/v1/admin/categories/${fakeId()}`],
      ['delete', `/api/v1/admin/categories/${fakeId()}`],
    ]) {
      // eslint-disable-next-line no-await-in-loop
      const res = await api()[method](path).set(plain.auth).send({});
      expect(res.status, `${method} ${path}`).toBe(403);
    }
  });
});

describe('GET /admin/stats', () => {
  let c1;
  let c4;
  let u1;
  let u2;

  beforeAll(async () => {
    u1 = await createUser({ name: 'Active Today' });
    u2 = await createUser({ name: 'Active This Week' });
    const u3 = await createUser({ name: 'Dormant' });
    // Bypass Mongoose timestamps to backdate fields
    await User.collection.updateOne({ _id: u2.user._id }, { $set: { lastActiveAt: daysAgo(3), createdAt: daysAgo(10) } });
    await User.collection.updateOne({ _id: u3.user._id }, { $set: { lastActiveAt: daysAgo(20), createdAt: daysAgo(40) } });
    // The plain user from the top-level setup: make them dormant and old so counts stay predictable
    await User.collection.updateOne({ _id: plain.user._id }, { $set: { lastActiveAt: daysAgo(20), createdAt: daysAgo(40) } });

    c1 = await createCommunity(u1.user, { name: 'Stats Town One', category: 'Town' });
    const c2 = await createCommunity(admin.user, { name: 'Stats Village', category: 'Village' });
    const c3 = await createCommunity(u1.user, { name: 'Stats Town Two', category: 'Town' });
    c4 = await createCommunity(u1.user, { name: 'Pending Temple', category: 'Temple', status: 'pending' });
    await addMember(c1, u2.user);
    await Membership.collection.updateOne({ community: c3._id }, { $set: { joinedAt: daysAgo(10) } });

    await Post.create({ community: c1._id, author: u1.user._id, content: 'one', likeCount: 4, commentCount: 2, shareCount: 1 });
    await Post.create({ community: c1._id, author: u1.user._id, content: 'two' });
    const old = await Post.create({ community: c2._id, author: admin.user._id, content: 'old', likeCount: 10 });
    await Post.collection.updateOne({ _id: old._id }, { $set: { createdAt: daysAgo(40) } });
    // Hidden by a moderator: must not count anywhere (c3 has no other post, so it stays inactive).
    await Post.create({ community: c3._id, author: u1.user._id, content: 'hidden', likeCount: 50, commentCount: 9, isHidden: true });

    const base = { community: c1._id, createdBy: u1.user._id, startDateTime: new Date(Date.now() + DAY) };
    await Event.create({ ...base, title: 'Fair', attendeeCount: 3 });
    await Event.create({ ...base, title: 'Puja', attendeeCount: 2 });
    await Event.create({ ...base, title: 'Cancelled Meet', attendeeCount: 10, status: 'cancelled' });

    await Report.create({ reporter: u2.user._id, targetType: 'user', targetId: u1.user._id, reason: 'spam' });
    await Report.create({ reporter: u2.user._id, targetType: 'user', targetId: u1.user._id, reason: 'spam', status: 'resolved' });
  });

  it('returns totals, KPIs, charts and recent items', async () => {
    const res = await api().get('/api/v1/admin/stats').set(admin.auth);
    expect(res.status).toBe(200);
    const { totals, kpis, charts, recent } = res.body.data;

    expect(totals).toEqual({
      users: 5,
      communities: 3,
      pendingCommunities: 1,
      posts: 3, // the hidden post is excluded
      events: 3,
      openReports: 1,
      memberships: 5,
    });

    expect(kpis).toEqual({
      dau: 2, // admin + u1
      wau: 3, // + u2
      activeCommunities: 1, // only c1 has a visible post in the last 30 days (c3's is hidden)
      engagementRate: 3.5, // (4+2+1 + 0) / 2, hidden post ignored
      eventParticipationRate: 2.5, // (3 + 2) / 2, cancelled ignored
      participationEvents: 2, // the events behind that average
      communityGrowthRate: 300, // 4 joins this week vs 1 the week before
      joinsThisWeek: 4,
      joinsLastWeek: 1,
      newUsersThisWeek: 2,
    });

    expect(charts.daily).toHaveLength(30);
    const today = charts.daily[29];
    expect(today.date).toBe(dateKey(new Date()));
    expect(today).toMatchObject({ users: 2, posts: 2, memberships: 4, activeCommunities: 1 });
    expect(charts.daily[0].date).toBe(dateKey(daysAgo(29)));
    const tenDaysAgo = charts.daily.find((d) => d.date === dateKey(daysAgo(10)));
    expect(tenDaysAgo).toMatchObject({ users: 1, memberships: 1, posts: 0, activeCommunities: 0 });
    expect(charts.daily.reduce((sum, d) => sum + d.posts, 0)).toBe(2);
    expect(charts.daily.reduce((sum, d) => sum + d.activeCommunities, 0)).toBe(1);

    expect(charts.communitiesByCategory).toEqual([
      { name: 'Town', value: 2 },
      { name: 'Village', value: 1 },
    ]);

    expect(charts.topCommunities).toHaveLength(3);
    expect(charts.topCommunities[0]).toMatchObject({ _id: String(c1._id), name: 'Stats Town One', slug: c1.slug, memberCount: 2 });
    expect(charts.topCommunities[0].__v).toBeUndefined();

    expect(recent.reports).toBe(1);
    expect(recent.communities).toHaveLength(1);
    expect(recent.communities[0]._id).toBe(String(c4._id));
    expect(recent.communities[0].createdBy).toMatchObject({ name: 'Active Today', email: u1.user.email });
    expect(recent.communities[0].createdBy.passwordHash).toBeUndefined();
    expect(recent.communities[0].__v).toBeUndefined();
  });
});

describe('GET /admin/stats edge cases', () => {
  const stats = async () => (await api().get('/api/v1/admin/stats').set(admin.auth)).body.data;

  it('returns null growth when last week had no joins, and 0 when both weeks are empty', async () => {
    await Membership.collection.updateMany({}, { $set: { joinedAt: daysAgo(40) } });
    let { kpis } = await stats();
    expect(kpis).toMatchObject({ communityGrowthRate: 0, joinsThisWeek: 0, joinsLastWeek: 0 });

    const [a, b] = await Membership.find({ status: 'approved' }).limit(2).lean();
    await Membership.collection.updateOne({ _id: a._id }, { $set: { joinedAt: daysAgo(1) } });
    ({ kpis } = await stats());
    expect(kpis).toMatchObject({ communityGrowthRate: null, joinsThisWeek: 1, joinsLastWeek: 0 });

    await Membership.collection.updateOne({ _id: b._id }, { $set: { joinedAt: daysAgo(9) } });
    ({ kpis } = await stats());
    expect(kpis).toMatchObject({ communityGrowthRate: 0, joinsThisWeek: 1, joinsLastWeek: 1 });
  });

  it('counts the participation denominator without cancelled events', async () => {
    const before = (await stats()).kpis;
    const someone = await createUser();
    const c = await createCommunity(someone.user);
    const base = { community: c._id, createdBy: someone.user._id, startDateTime: new Date(Date.now() + DAY) };
    await Event.create({ ...base, title: 'Counted', attendeeCount: 1 });
    await Event.create({ ...base, title: 'Called off', attendeeCount: 40, status: 'cancelled' });
    const after = (await stats()).kpis;
    expect(after.participationEvents).toBe(before.participationEvents + 1);
  });

  it('buckets the daily chart by APP_TIMEZONE days', async () => {
    const original = env.appTimezone;
    try {
      // 19:00 UTC twenty days ago is 00:30 the next day in Asia/Kolkata (UTC+5:30, no DST).
      const twentyAgo = daysAgo(20);
      const instant = new Date(Date.UTC(twentyAgo.getUTCFullYear(), twentyAgo.getUTCMonth(), twentyAgo.getUTCDate(), 19, 0));
      const someone = await createUser();
      await User.collection.updateOne({ _id: someone.user._id }, { $set: { createdAt: instant, lastActiveAt: daysAgo(40) } });

      env.appTimezone = 'Asia/Kolkata';
      let { charts } = await stats();
      const istKey = dateKey(instant, 'Asia/Kolkata');
      const utcKey = instant.toISOString().slice(0, 10);
      expect(istKey).not.toBe(utcKey);
      expect(charts.daily.find((d) => d.date === istKey).users).toBe(1);
      expect(charts.daily.find((d) => d.date === utcKey).users).toBe(0);
      expect(charts.daily[29].date).toBe(dateKey(new Date(), 'Asia/Kolkata'));

      env.appTimezone = 'UTC';
      ({ charts } = await stats());
      expect(charts.daily.find((d) => d.date === utcKey).users).toBe(1);
      expect(charts.daily.find((d) => d.date === istKey)?.users ?? 0).toBe(0);
      expect(charts.daily[29].date).toBe(new Date().toISOString().slice(0, 10));
    } finally {
      env.appTimezone = original;
    }
  });

  it('counts DAU from local midnight in APP_TIMEZONE', async () => {
    const original = env.appTimezone;
    try {
      env.appTimezone = 'Asia/Kolkata';
      const IST = 330 * 60 * 1000;
      const localNow = new Date(Date.now() + IST);
      const midnight = Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()) - IST;
      const before = (await stats()).kpis;

      const lateYesterday = await createUser();
      await User.collection.updateOne({ _id: lateYesterday.user._id }, { $set: { lastActiveAt: new Date(midnight - 60 * 1000) } });
      const after = (await stats()).kpis;
      expect(after.dau).toBe(before.dau);
      expect(after.wau).toBe(before.wau + 1);
    } finally {
      env.appTimezone = original;
    }
  });
});

describe('admin communities', () => {
  let creator;
  let pendingA;
  let pendingB;
  let approved;

  beforeAll(async () => {
    creator = await createUser({ name: 'Community Creator' });
    pendingA = await Community.create({
      name: 'Alpha (Pending) Village',
      slug: 'alpha-pending-village',
      description: 'Waiting for review',
      location: { city: 'Tenali', state: 'Andhra Pradesh' },
      createdBy: creator.user._id,
    });
    pendingB = await Community.create({
      name: 'Beta Hamlet',
      slug: 'beta-hamlet',
      description: 'Also waiting',
      location: { city: 'Madurai', state: 'Tamil Nadu' },
      createdBy: creator.user._id,
    });
    approved = await createCommunity(creator.user, { name: 'Gamma Approved' });
  });

  it('lists pending communities by default, newest first, with the creator email', async () => {
    const res = await api().get('/api/v1/admin/communities').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.every((c) => c.status === 'pending')).toBe(true);
    const ids = res.body.data.map((c) => c._id);
    expect(ids.indexOf(String(pendingB._id))).toBeLessThan(ids.indexOf(String(pendingA._id)));
    const b = res.body.data.find((c) => c._id === String(pendingB._id));
    expect(b.createdBy).toMatchObject({ _id: String(creator.user._id), name: 'Community Creator', email: creator.user.email });
    expect(b.__v).toBeUndefined();
    expect(res.body.meta).toMatchObject({ page: 1, limit: 10 });
  });

  it('filters by status and searches safely by name, city and state', async () => {
    const all = await api().get('/api/v1/admin/communities?status=all&limit=50').set(admin.auth);
    expect(all.body.data.map((c) => c._id)).toEqual(expect.arrayContaining([String(pendingA._id), String(approved._id)]));

    const appr = await api().get('/api/v1/admin/communities?status=approved&limit=50').set(admin.auth);
    expect(appr.body.data.every((c) => c.status === 'approved')).toBe(true);

    const byCity = await api().get('/api/v1/admin/communities?search=madurai').set(admin.auth);
    expect(byCity.body.data.map((c) => c._id)).toEqual([String(pendingB._id)]);

    const byState = await api().get('/api/v1/admin/communities?search=tamil').set(admin.auth);
    expect(byState.body.data.map((c) => c._id)).toEqual([String(pendingB._id)]);

    const regexChars = await api().get('/api/v1/admin/communities?search=(Pending)').set(admin.auth);
    expect(regexChars.status).toBe(200);
    expect(regexChars.body.data.map((c) => c._id)).toEqual([String(pendingA._id)]);

    expect((await api().get('/api/v1/admin/communities?status=weird').set(admin.auth)).status).toBe(400);
  });

  it('validates the review body and id', async () => {
    expect((await api().patch(`/api/v1/admin/communities/${pendingA._id}`).set(admin.auth).send({ status: 'pending' })).status).toBe(400);
    expect((await api().patch('/api/v1/admin/communities/xyz').set(admin.auth).send({ status: 'approved' })).status).toBe(400);
    expect((await api().patch(`/api/v1/admin/communities/${fakeId()}`).set(admin.auth).send({ status: 'approved' })).status).toBe(404);
  });

  it('approves a community, makes the creator its admin and notifies them', async () => {
    const joiner = await createUser();
    await Membership.create({ user: joiner.user._id, community: pendingA._id, role: 'member', status: 'approved', joinedAt: new Date() });

    const res = await api().patch(`/api/v1/admin/communities/${pendingA._id}`).set(admin.auth).send({ status: 'approved' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ _id: String(pendingA._id), status: 'approved', memberCount: 2, rejectionReason: '' });
    expect(res.body.data.createdBy.email).toBe(creator.user.email);

    const m = await Membership.findOne({ user: creator.user._id, community: pendingA._id }).lean();
    expect(m).toMatchObject({ role: 'admin', status: 'approved' });
    expect(m.joinedAt).toBeTruthy();

    const notes = await Notification.find({ recipient: creator.user._id, type: 'community_approved' }).lean();
    expect(notes).toHaveLength(1);
    expect(notes[0].link).toBe('/c/alpha-pending-village');
    expect(notes[0].message).toBe('Your community "Alpha (Pending) Village" has been approved!');

    // Re-approving is a no-op
    const again = await api().patch(`/api/v1/admin/communities/${pendingA._id}`).set(admin.auth).send({ status: 'approved' });
    expect(again.status).toBe(200);
    expect(again.body.data.memberCount).toBe(2);
    expect(await Notification.countDocuments({ recipient: creator.user._id, type: 'community_approved' })).toBe(1);
  });

  it('upgrades an existing membership of the creator on approval', async () => {
    const c = await Community.create({ name: 'Upsert Town', slug: 'upsert-town', createdBy: creator.user._id });
    await Membership.create({ user: creator.user._id, community: c._id, role: 'member', status: 'pending' });
    const res = await api().patch(`/api/v1/admin/communities/${c._id}`).set(admin.auth).send({ status: 'approved' });
    expect(res.status).toBe(200);
    expect(res.body.data.memberCount).toBe(1);
    expect(await Membership.countDocuments({ community: c._id })).toBe(1);
    expect(await Membership.findOne({ community: c._id }).lean()).toMatchObject({ role: 'admin', status: 'approved' });
  });

  it('rejects a community with or without a reason', async () => {
    const res = await api()
      .patch(`/api/v1/admin/communities/${pendingB._id}`)
      .set(admin.auth)
      .send({ status: 'rejected', rejectionReason: 'Duplicate of an existing community' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'rejected', rejectionReason: 'Duplicate of an existing community' });
    const note = await Notification.findOne({ recipient: creator.user._id, type: 'community_rejected' }).lean();
    expect(note.link).toBe('/communities/new');
    expect(note.message).toContain('Duplicate of an existing community');

    const c = await Community.create({ name: 'No Reason Town', slug: 'no-reason-town', createdBy: creator.user._id });
    const plainReject = await api().patch(`/api/v1/admin/communities/${c._id}`).set(admin.auth).send({ status: 'rejected' });
    expect(plainReject.status).toBe(200);
    const note2 = await Notification.findOne({ recipient: creator.user._id, type: 'community_rejected', refId: c._id }).lean();
    expect(note2.message).toBe('Your community "No Reason Town" was not approved.');
  });

  it('only rejects pending requests, never a live or already rejected community', async () => {
    const live = await createCommunity(creator.user, { name: 'Live Town' });
    const res = await api().patch(`/api/v1/admin/communities/${live._id}`).set(admin.auth).send({ status: 'rejected', rejectionReason: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Only pending requests can be rejected');
    expect((await Community.findById(live._id).lean()).status).toBe('approved');
    expect(await Notification.countDocuments({ refId: live._id, type: 'community_rejected' })).toBe(0);

    const done = await Community.create({ name: 'Done Town', slug: 'done-town', createdBy: creator.user._id, status: 'rejected' });
    const again = await api().patch(`/api/v1/admin/communities/${done._id}`).set(admin.auth).send({ status: 'rejected' });
    expect(again.status).toBe(400);
    expect(await Notification.countDocuments({ refId: done._id })).toBe(0);
  });

  it('deletes a community and everything inside it', async () => {
    const owner = await createUser();
    const doomed = await createCommunity(owner.user, { name: 'Doomed Village' });
    const keep = await createCommunity(owner.user, { name: 'Kept Village' });
    await addMember(doomed, plain.user);
    const post = await Post.create({ community: doomed._id, author: owner.user._id, content: 'bye' });
    const keptPost = await Post.create({ community: keep._id, author: owner.user._id, content: 'stay' });
    await Comment.create({ post: post._id, community: doomed._id, author: plain.user._id, content: 'sad' });
    const ev = await Event.create({ community: doomed._id, createdBy: owner.user._id, title: 'Last fair', startDateTime: new Date(Date.now() + DAY) });
    await Report.create({ reporter: plain.user._id, targetType: 'post', targetId: post._id, community: doomed._id, reason: 'spam' });
    await Notification.create({ recipient: owner.user._id, type: 'community_approved', message: 'yay', refModel: 'Community', refId: doomed._id });
    await Notification.create({ recipient: owner.user._id, type: 'new_event', message: 'event', refModel: 'Event', refId: ev._id });
    await Notification.create({ recipient: owner.user._id, type: 'like', message: 'like', refModel: 'Post', refId: keptPost._id });

    const res = await api().delete(`/api/v1/admin/communities/${doomed._id}`).set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: null });

    expect(await Community.exists({ _id: doomed._id })).toBeNull();
    expect(await Membership.countDocuments({ community: doomed._id })).toBe(0);
    expect(await Post.countDocuments({ community: doomed._id })).toBe(0);
    expect(await Comment.countDocuments({ community: doomed._id })).toBe(0);
    expect(await Event.countDocuments({ community: doomed._id })).toBe(0);
    expect(await Report.countDocuments({ community: doomed._id })).toBe(0);
    expect(await Notification.countDocuments({ refId: { $in: [doomed._id, ev._id] } })).toBe(0);
    // Other communities are untouched
    expect(await Post.exists({ _id: keptPost._id })).toBeTruthy();
    expect(await Notification.countDocuments({ refId: keptPost._id })).toBe(1);
    expect(await Membership.countDocuments({ community: keep._id })).toBe(1);

    expect((await api().delete(`/api/v1/admin/communities/${doomed._id}`).set(admin.auth)).status).toBe(404);
  });
});

describe('admin users', () => {
  let target;

  beforeAll(async () => {
    target = await createUser({ name: 'Searchable Sita', email: 'sita.search@test.dev' });
    const c = await createCommunity(target.user, { name: 'Sita Town' });
    const c2 = await createCommunity(admin.user, { name: 'Other Sita Place' });
    await addMember(c2, target.user);
    await Post.create({ community: c._id, author: target.user._id, content: 'a' });
    await Post.create({ community: c._id, author: target.user._id, content: 'b' });
    await Post.create({ community: c._id, author: target.user._id, content: 'c' });
  });

  it('lists users newest first with counts and without secrets', async () => {
    const res = await api().get('/api/v1/admin/users?limit=50').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.meta.limit).toBe(50);
    const row = res.body.data.find((u) => u._id === String(target.user._id));
    expect(row).toMatchObject({ name: 'Searchable Sita', email: 'sita.search@test.dev', communityCount: 2, postCount: 3, status: 'active' });
    expect(row.passwordHash).toBeUndefined();
    expect(row.__v).toBeUndefined();
    const times = res.body.data.map((u) => new Date(u.createdAt).getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it('searches by name or email and filters by role and status', async () => {
    const byName = await api().get('/api/v1/admin/users?search=searchable').set(admin.auth);
    expect(byName.body.data.map((u) => u._id)).toEqual([String(target.user._id)]);
    const byEmail = await api().get('/api/v1/admin/users?search=sita.search@').set(admin.auth);
    expect(byEmail.body.data.map((u) => u._id)).toEqual([String(target.user._id)]);
    const regex = await api().get('/api/v1/admin/users?search=.*').set(admin.auth);
    expect(regex.status).toBe(200);
    expect(regex.body.data).toHaveLength(0);

    const admins = await api().get('/api/v1/admin/users?role=platform_admin').set(admin.auth);
    expect(admins.body.data.length).toBeGreaterThan(0);
    expect(admins.body.data.every((u) => u.role === 'platform_admin')).toBe(true);

    expect((await api().get('/api/v1/admin/users?role=king').set(admin.auth)).status).toBe(400);
    expect((await api().get('/api/v1/admin/users?status=gone').set(admin.auth)).status).toBe(400);
  });

  it('suspends, reactivates and promotes other users', async () => {
    const res = await api().patch(`/api/v1/admin/users/${target.user._id}`).set(admin.auth).send({ status: 'suspended' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ _id: String(target.user._id), status: 'suspended', role: 'user' });
    expect(res.body.data.passwordHash).toBeUndefined();

    const suspended = await api().get('/api/v1/admin/users?status=suspended').set(admin.auth);
    expect(suspended.body.data.map((u) => u._id)).toContain(String(target.user._id));

    // A suspended user is locked out of protected routes
    expect((await api().post('/api/v1/reports').set(target.auth).send({ targetType: 'user', targetId: admin.user._id, reason: 'spam' })).status).toBe(403);

    const back = await api().patch(`/api/v1/admin/users/${target.user._id}`).set(admin.auth).send({ status: 'active', role: 'platform_admin' });
    expect(back.status).toBe(200);
    expect(back.body.data).toMatchObject({ status: 'active', role: 'platform_admin' });
  });

  it('refuses changes to yourself, bad values, empty bodies and missing users', async () => {
    const self = await api().patch(`/api/v1/admin/users/${admin.user._id}`).set(admin.auth).send({ status: 'suspended' });
    expect(self.status).toBe(400);
    expect(self.body.message).toBe("You can't change your own account here");
    expect((await api().patch(`/api/v1/admin/users/${target.user._id}`).set(admin.auth).send({ role: 'king' })).status).toBe(400);
    expect((await api().patch(`/api/v1/admin/users/${target.user._id}`).set(admin.auth).send({})).status).toBe(400);
    expect((await api().patch('/api/v1/admin/users/123').set(admin.auth).send({ status: 'active' })).status).toBe(400);
    expect((await api().patch(`/api/v1/admin/users/${fakeId()}`).set(admin.auth).send({ status: 'active' })).status).toBe(404);
  });
});

describe('admin categories', () => {
  let temple;

  it('creates a category with a slug', async () => {
    const res = await api()
      .post('/api/v1/admin/categories')
      .set(admin.auth)
      .send({ name: '  Temple Town ', type: 'community', description: 'Pilgrim places', icon: 'landmark' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Temple Town', slug: 'temple-town', type: 'community', description: 'Pilgrim places', icon: 'landmark', isActive: true });
    expect(res.body.data.__v).toBeUndefined();
    temple = res.body.data;
  });

  it('rejects duplicates in the same type but allows them across types', async () => {
    const dup = await api().post('/api/v1/admin/categories').set(admin.auth).send({ name: 'temple town', type: 'community' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('A category with this name already exists');
    const otherType = await api().post('/api/v1/admin/categories').set(admin.auth).send({ name: 'Temple Town', type: 'post', isActive: 'false' });
    expect(otherType.status).toBe(201);
    expect(otherType.body.data.isActive).toBe(false);
  });

  it('validates input', async () => {
    expect((await api().post('/api/v1/admin/categories').set(admin.auth).send({ name: 'A', type: 'community' })).status).toBe(400);
    expect((await api().post('/api/v1/admin/categories').set(admin.auth).send({ name: 'Valid', type: 'thing' })).status).toBe(400);
    expect((await api().post('/api/v1/admin/categories').set(admin.auth).send({ type: 'post' })).status).toBe(400);
    const symbols = await api().post('/api/v1/admin/categories').set(admin.auth).send({ name: '!!!', type: 'post' });
    expect(symbols.status).toBe(400);
    expect((await api().put(`/api/v1/admin/categories/${temple._id}`).set(admin.auth).send({})).status).toBe(400);
  });

  it('lists all categories including inactive ones, optionally by type', async () => {
    await api().post('/api/v1/admin/categories').set(admin.auth).send({ name: 'Agriculture', type: 'post' });
    const all = await api().get('/api/v1/admin/categories').set(admin.auth);
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(3);
    expect(all.body.data.some((c) => c.isActive === false)).toBe(true);
    const posts = await api().get('/api/v1/admin/categories?type=post').set(admin.auth);
    expect(posts.body.data.map((c) => c.name)).toEqual(['Agriculture', 'Temple Town']);
    expect((await api().get('/api/v1/admin/categories?type=x').set(admin.auth)).status).toBe(400);
  });

  it('updates a category, re-slugging on rename and refusing clashes', async () => {
    const res = await api().put(`/api/v1/admin/categories/${temple._id}`).set(admin.auth).send({ name: 'Pilgrim Town', isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Pilgrim Town', slug: 'pilgrim-town', isActive: false });

    await Category.create({ name: 'Fishing Village', slug: 'fishing-village', type: 'community' });
    const clash = await api().put(`/api/v1/admin/categories/${temple._id}`).set(admin.auth).send({ name: 'Fishing  Village' });
    expect(clash.status).toBe(409);

    const descOnly = await api().put(`/api/v1/admin/categories/${temple._id}`).set(admin.auth).send({ description: 'Updated' });
    expect(descOnly.status).toBe(200);
    expect(descOnly.body.data).toMatchObject({ slug: 'pilgrim-town', description: 'Updated' });

    expect((await api().put(`/api/v1/admin/categories/${fakeId()}`).set(admin.auth).send({ name: 'Ghost' })).status).toBe(404);
  });

  it('deletes a category', async () => {
    const res = await api().delete(`/api/v1/admin/categories/${temple._id}`).set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    expect(await Category.exists({ _id: temple._id })).toBeNull();
    expect((await api().delete(`/api/v1/admin/categories/${temple._id}`).set(admin.auth)).status).toBe(404);
    expect((await api().delete('/api/v1/admin/categories/nope').set(admin.auth)).status).toBe(400);
  });
});
