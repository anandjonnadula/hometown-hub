import { describe, it, expect, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { setupDB, api, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { Post, Comment, Report, Notification, User, Community } from '../src/models/index.js';

setupDB();

const fakeId = () => new mongoose.Types.ObjectId().toString();

let owner;
let mod;
let member;
let author;
let reporter;
let outsider;
let admin;
let community;
let otherCommunity;

async function makePost(user, comm, overrides = {}) {
  const post = await Post.create({ community: comm._id, author: user._id, content: 'Hello hometown', ...overrides });
  await Community.updateOne({ _id: comm._id }, { $inc: { postCount: 1 } });
  return post;
}

async function makeComment(user, post, overrides = {}) {
  const comment = await Comment.create({ post: post._id, community: post.community, author: user._id, content: 'Nice one', ...overrides });
  await Post.updateOne({ _id: post._id }, { $inc: { commentCount: 1 } });
  return comment;
}

const report = (who, body) => api().post('/api/v1/reports').set(who.auth).send(body);

beforeAll(async () => {
  owner = await createUser({ name: 'Owner Person' });
  mod = await createUser({ name: 'Moderator Person' });
  member = await createUser({ name: 'Member Person' });
  author = await createUser({ name: 'Author Person' });
  reporter = await createUser({ name: 'Reporter Person' });
  outsider = await createUser({ name: 'Outsider Person' });
  admin = await createAdmin({ name: 'Admin Person' });
  community = await createCommunity(owner.user, { name: 'Report Village' });
  otherCommunity = await createCommunity(outsider.user, { name: 'Other Town' });
  await addMember(community, mod.user, { role: 'moderator' });
  await addMember(community, member.user);
  await addMember(community, author.user);
  await addMember(community, reporter.user);
});

describe('POST /reports', () => {
  it('requires login', async () => {
    const res = await api().post('/api/v1/reports').send({ targetType: 'user', targetId: fakeId(), reason: 'spam' });
    expect(res.status).toBe(401);
  });

  it('validates the body', async () => {
    const bad = await report(reporter, { targetType: 'planet', targetId: fakeId(), reason: 'spam' });
    expect(bad.status).toBe(400);
    const badId = await report(reporter, { targetType: 'post', targetId: 'nope', reason: 'spam' });
    expect(badId.status).toBe(400);
    const badReason = await report(reporter, { targetType: 'post', targetId: fakeId(), reason: 'boring' });
    expect(badReason.status).toBe(400);
    const longDetails = await report(reporter, { targetType: 'post', targetId: fakeId(), reason: 'spam', details: 'x'.repeat(1001) });
    expect(longDetails.status).toBe(400);
    expect(longDetails.body.errors[0].field).toBe('details');
  });

  it('returns 404 when the target is missing', async () => {
    for (const targetType of ['post', 'comment', 'user', 'community']) {
      // eslint-disable-next-line no-await-in-loop
      const res = await report(reporter, { targetType, targetId: fakeId(), reason: 'spam' });
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    }
  });

  it('rejects reporting yourself or your own content', async () => {
    const post = await makePost(reporter.user, community);
    const comment = await makeComment(reporter.user, post);
    const own = await report(reporter, { targetType: 'post', targetId: post._id, reason: 'spam' });
    expect(own.status).toBe(400);
    expect(own.body.message).toBe("You can't report your own content");
    const ownComment = await report(reporter, { targetType: 'comment', targetId: comment._id, reason: 'spam' });
    expect(ownComment.status).toBe(400);
    const self = await report(reporter, { targetType: 'user', targetId: reporter.user._id, reason: 'spam' });
    expect(self.status).toBe(400);
    const ownCommunity = await report(owner, { targetType: 'community', targetId: community._id, reason: 'spam' });
    expect(ownCommunity.status).toBe(400);
  });

  it('creates a post report with the full DTO and blocks duplicates', async () => {
    const post = await makePost(author.user, community, { images: ['/uploads/posts/a.png'] });
    const res = await report(reporter, { targetType: 'post', targetId: post._id, reason: 'spam', details: '  buy now links  ' });
    expect(res.status).toBe(201);
    const dto = res.body.data;
    expect(dto).toMatchObject({
      targetType: 'post',
      targetId: String(post._id),
      reason: 'spam',
      details: 'buy now links',
      status: 'open',
      resolution: '',
      resolvedBy: null,
      resolvedAt: null,
    });
    expect(dto.reporter._id).toBe(String(reporter.user._id));
    expect(dto.reporter.name).toBe('Reporter Person');
    expect(dto.reporter.email).toBeUndefined();
    expect(dto.reporter.passwordHash).toBeUndefined();
    expect(dto.community).toMatchObject({ _id: String(community._id), name: 'Report Village', slug: community.slug });
    expect(dto.target).toMatchObject({ _id: String(post._id), content: 'Hello hometown', images: ['/uploads/posts/a.png'], isHidden: false });
    expect(dto.target.author.name).toBe('Author Person');
    expect(dto.target.likes).toBeUndefined();

    const dup = await report(reporter, { targetType: 'post', targetId: post._id, reason: 'harassment' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe("You've already reported this. Our moderators will review it.");

    // Someone else may still report the same post
    const other = await report(member, { targetType: 'post', targetId: post._id, reason: 'spam' });
    expect(other.status).toBe(201);
  });

  it('sets community for comment and community reports, none for user reports', async () => {
    const post = await makePost(author.user, community);
    const comment = await makeComment(author.user, post);
    const c = await report(reporter, { targetType: 'comment', targetId: comment._id, reason: 'harassment' });
    expect(c.status).toBe(201);
    expect(c.body.data.community._id).toBe(String(community._id));
    expect(c.body.data.target).toMatchObject({ _id: String(comment._id), content: 'Nice one', post: String(post._id), isHidden: false });
    expect(c.body.data.target.author.name).toBe('Author Person');

    const u = await report(reporter, { targetType: 'user', targetId: author.user._id, reason: 'impersonation' });
    expect(u.status).toBe(201);
    expect(u.body.data.community).toBeNull();
    expect(u.body.data.target).toMatchObject({ _id: String(author.user._id), name: 'Author Person', status: 'active' });
    expect(u.body.data.target.email).toBeUndefined();

    const comm = await report(reporter, { targetType: 'community', targetId: otherCommunity._id, reason: 'misinformation' });
    expect(comm.status).toBe(201);
    expect(comm.body.data.community._id).toBe(String(otherCommunity._id));
    expect(comm.body.data.target).toMatchObject({ _id: String(otherCommunity._id), name: 'Other Town' });
  });

  it('refuses to report (or reveal) content the reporter cannot view', async () => {
    const closed = await createCommunity(owner.user, { name: 'Closed Circle', privacy: 'approval_required' });
    await addMember(closed, author.user);
    await addMember(closed, mod.user, { role: 'moderator' });
    const banned = await createUser({ name: 'Banned Person' });
    await addMember(community, banned.user, { status: 'banned' });

    const secret = await makePost(author.user, closed, { content: 'Members only text' });
    const secretComment = await makeComment(author.user, secret);
    for (const [targetType, targetId] of [['post', secret._id], ['comment', secretComment._id]]) {
      // eslint-disable-next-line no-await-in-loop
      const res = await report(outsider, { targetType, targetId, reason: 'spam' });
      expect(res.status).toBe(404);
      expect(res.body.data).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('Members only text');
    }

    const publicPost = await makePost(author.user, community, { content: 'Public text' });
    expect((await report(banned, { targetType: 'post', targetId: publicPost._id, reason: 'spam' })).status).toBe(404);

    // Hidden content (and comments on a hidden post) are only reportable by moderators
    const hidden = await makePost(author.user, community, { content: 'Hidden text', isHidden: true });
    const onHidden = await makeComment(member.user, hidden);
    const hiddenComment = await makeComment(member.user, publicPost, { isHidden: true });
    expect((await report(reporter, { targetType: 'post', targetId: hidden._id, reason: 'spam' })).status).toBe(404);
    expect((await report(reporter, { targetType: 'comment', targetId: onHidden._id, reason: 'spam' })).status).toBe(404);
    expect((await report(reporter, { targetType: 'comment', targetId: hiddenComment._id, reason: 'spam' })).status).toBe(404);
    expect(await Report.countDocuments({ targetId: { $in: [secret._id, secretComment._id, hidden._id, onHidden._id, hiddenComment._id] } })).toBe(0);

    const asMod = await report(mod, { targetType: 'post', targetId: hidden._id, reason: 'spam' });
    expect(asMod.status).toBe(201);
    expect(asMod.body.data.target.isHidden).toBe(true);
  });

  it('allows a new report once the previous one is closed', async () => {
    const target = await createUser();
    const first = await report(reporter, { targetType: 'user', targetId: target.user._id, reason: 'spam' });
    expect(first.status).toBe(201);
    await Report.updateOne({ _id: first.body.data._id }, { status: 'dismissed' });
    const again = await report(reporter, { targetType: 'user', targetId: target.user._id, reason: 'spam' });
    expect(again.status).toBe(201);
  });
});

describe('GET /reports/mine', () => {
  const mine = (who, query) => api().get('/api/v1/reports/mine').query(query).set(who.auth);

  it('tells the caller whether they have an open report on a target', async () => {
    const post = await makePost(author.user, community, { content: 'Mine check' });
    expect((await mine(reporter, { targetType: 'post', targetId: String(post._id) })).body.data).toEqual({ reported: false });

    const created = await report(reporter, { targetType: 'post', targetId: post._id, reason: 'spam' });
    expect(created.status).toBe(201);
    const res = await mine(reporter, { targetType: 'post', targetId: String(post._id) });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ reported: true });

    // Only the caller's own report counts, and only for the matching type
    expect((await mine(member, { targetType: 'post', targetId: String(post._id) })).body.data.reported).toBe(false);
    expect((await mine(reporter, { targetType: 'comment', targetId: String(post._id) })).body.data.reported).toBe(false);

    // A closed report no longer counts
    await Report.updateOne({ _id: created.body.data._id }, { status: 'dismissed' });
    expect((await mine(reporter, { targetType: 'post', targetId: String(post._id) })).body.data.reported).toBe(false);
  });

  it('requires login and validates the query', async () => {
    expect((await api().get('/api/v1/reports/mine').query({ targetType: 'post', targetId: fakeId() })).status).toBe(401);
    expect((await mine(reporter, { targetType: 'planet', targetId: fakeId() })).status).toBe(400);
    expect((await mine(reporter, { targetType: 'post', targetId: 'nope' })).status).toBe(400);
    expect((await mine(reporter, { targetType: 'user' })).status).toBe(400);
  });
});

describe('GET /communities/:id/reports', () => {
  let isolated;
  let openReport;
  let resolvedReport;

  beforeAll(async () => {
    isolated = await createCommunity(owner.user, { name: 'Isolated Hamlet' });
    await addMember(isolated, mod.user, { role: 'moderator' });
    await addMember(isolated, member.user);
    await addMember(isolated, author.user);
    const p1 = await makePost(author.user, isolated);
    const p2 = await makePost(author.user, isolated);
    openReport = await Report.create({ reporter: reporter.user._id, targetType: 'post', targetId: p1._id, community: isolated._id, reason: 'spam' });
    resolvedReport = await Report.create({
      reporter: reporter.user._id,
      targetType: 'post',
      targetId: p2._id,
      community: isolated._id,
      reason: 'other',
      status: 'resolved',
    });
  });

  it('requires login and moderator rights', async () => {
    expect((await api().get(`/api/v1/communities/${isolated._id}/reports`)).status).toBe(401);
    const asMember = await api().get(`/api/v1/communities/${isolated._id}/reports`).set(member.auth);
    expect(asMember.status).toBe(403);
    const asOutsider = await api().get(`/api/v1/communities/${isolated._id}/reports`).set(outsider.auth);
    expect(asOutsider.status).toBe(403);
  });

  it('validates the id and returns 404 for a missing community', async () => {
    expect((await api().get('/api/v1/communities/not-an-id/reports').set(mod.auth)).status).toBe(400);
    expect((await api().get(`/api/v1/communities/${fakeId()}/reports`).set(mod.auth)).status).toBe(404);
    expect((await api().get(`/api/v1/communities/${isolated._id}/reports?status=weird`).set(mod.auth)).status).toBe(400);
  });

  it('lists open reports by default for moderators, paginated', async () => {
    const res = await api().get(`/api/v1/communities/${isolated._id}/reports`).set(mod.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]._id).toBe(String(openReport._id));
    expect(res.body.meta).toMatchObject({ page: 1, limit: 10, total: 1, totalPages: 1, hasMore: false });
  });

  it('filters by status and works for community admins and platform admins', async () => {
    const resolved = await api().get(`/api/v1/communities/${isolated._id}/reports?status=resolved`).set(owner.auth);
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.map((r) => r._id)).toEqual([String(resolvedReport._id)]);
    const asAdmin = await api().get(`/api/v1/communities/${isolated._id}/reports?status=all`).set(admin.auth);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.data).toHaveLength(2);
    // newest first
    expect(asAdmin.body.data[0]._id).toBe(String(resolvedReport._id));
  });
});

describe('GET /admin/reports', () => {
  it('is platform admin only', async () => {
    expect((await api().get('/api/v1/admin/reports')).status).toBe(401);
    expect((await api().get('/api/v1/admin/reports').set(mod.auth)).status).toBe(403);
  });

  it('lists open reports and filters by type', async () => {
    const res = await api().get('/api/v1/admin/reports').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.every((r) => r.status === 'open')).toBe(true);

    const users = await api().get('/api/v1/admin/reports?targetType=user&status=all').set(admin.auth);
    expect(users.status).toBe(200);
    expect(users.body.data.length).toBeGreaterThan(0);
    expect(users.body.data.every((r) => r.targetType === 'user')).toBe(true);

    expect((await api().get('/api/v1/admin/reports?targetType=nope').set(admin.auth)).status).toBe(400);
  });
});

describe('PATCH /reports/:id', () => {
  async function openPostReport(comm = community, postOverrides = {}) {
    const post = await makePost(author.user, comm, postOverrides);
    const r = await Report.create({ reporter: reporter.user._id, targetType: 'post', targetId: post._id, community: comm._id, reason: 'spam' });
    return { post, report: r };
  }

  it('validates the id and body, and 404s for a missing report', async () => {
    expect((await api().patch('/api/v1/reports/bad').set(mod.auth).send({ status: 'resolved' })).status).toBe(400);
    expect((await api().patch(`/api/v1/reports/${fakeId()}`).set(mod.auth).send({ status: 'open' })).status).toBe(400);
    expect((await api().patch(`/api/v1/reports/${fakeId()}`).set(mod.auth).send({ status: 'resolved', action: 'explode' })).status).toBe(400);
    expect((await api().patch(`/api/v1/reports/${fakeId()}`).set(mod.auth).send({ status: 'resolved' })).status).toBe(404);
  });

  it('forbids non-moderators', async () => {
    const { report: r } = await openPostReport();
    expect((await api().patch(`/api/v1/reports/${r._id}`).send({ status: 'resolved' })).status).toBe(401);
    expect((await api().patch(`/api/v1/reports/${r._id}`).set(member.auth).send({ status: 'resolved' })).status).toBe(403);
    expect((await api().patch(`/api/v1/reports/${r._id}`).set(outsider.auth).send({ status: 'resolved' })).status).toBe(403);
    // /admin/reports/:id is platform admin only, even for community moderators
    expect((await api().patch(`/api/v1/admin/reports/${r._id}`).set(mod.auth).send({ status: 'resolved' })).status).toBe(403);
  });

  it('lets a moderator hide content, notifies the reporter and refuses a second review', async () => {
    const { post, report: r } = await openPostReport();
    const res = await api()
      .patch(`/api/v1/reports/${r._id}`)
      .set(mod.auth)
      .send({ status: 'resolved', action: 'hide_content', resolution: 'Hidden for spam' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'resolved', resolution: 'Hidden for spam' });
    expect(res.body.data.resolvedBy._id).toBe(String(mod.user._id));
    expect(res.body.data.resolvedAt).toBeTruthy();
    expect(res.body.data.target.isHidden).toBe(true);
    expect((await Post.findById(post._id)).isHidden).toBe(true);

    const note = await Notification.findOne({ recipient: reporter.user._id, type: 'report_resolved', refId: r._id }).lean();
    expect(note).toBeTruthy();
    expect(note.message).toBe('Thanks for your report. We removed the post you reported.');
    // The post is hidden now, so the link opens its community instead
    expect(note.link).toBe(`/c/${community.slug}`);
    expect(String(note.actor)).toBe(String(mod.user._id));

    const again = await api().patch(`/api/v1/reports/${r._id}`).set(mod.auth).send({ status: 'dismissed' });
    expect(again.status).toBe(400);
  });

  it('dismisses without touching content', async () => {
    const { post, report: r } = await openPostReport();
    const res = await api().patch(`/api/v1/reports/${r._id}`).set(owner.auth).send({ status: 'dismissed' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('dismissed');
    expect((await Post.findById(post._id)).isHidden).toBe(false);
  });

  it('refuses an action on a dismissed report', async () => {
    const { report: r } = await openPostReport();
    const res = await api().patch(`/api/v1/reports/${r._id}`).set(mod.auth).send({ status: 'dismissed', action: 'hide_content' });
    expect(res.status).toBe(400);
    expect((await Report.findById(r._id)).status).toBe('open');
  });

  it('deletes a post with its comments and keeps postCount non-negative', async () => {
    const solo = await createCommunity(owner.user, { name: 'Counter Town' });
    await addMember(solo, author.user);
    const { post, report: r } = await openPostReport(solo);
    await makeComment(member.user, post);
    await makeComment(member.user, post);
    expect((await Community.findById(solo._id)).postCount).toBe(1);

    const res = await api().patch(`/api/v1/reports/${r._id}`).set(owner.auth).send({ status: 'resolved', action: 'delete_content' });
    expect(res.status).toBe(200);
    expect(res.body.data.target).toBeNull();
    expect(await Post.exists({ _id: post._id })).toBeNull();
    expect(await Comment.countDocuments({ post: post._id })).toBe(0);
    expect((await Community.findById(solo._id)).postCount).toBe(0);

    // A counter that is already 0 never goes negative
    const { report: r2, post: p2 } = await openPostReport(solo);
    await Community.updateOne({ _id: solo._id }, { postCount: 0 });
    const res2 = await api().patch(`/api/v1/reports/${r2._id}`).set(owner.auth).send({ status: 'resolved', action: 'delete_content' });
    expect(res2.status).toBe(200);
    expect(await Post.exists({ _id: p2._id })).toBeNull();
    expect((await Community.findById(solo._id)).postCount).toBe(0);
  });

  it('hides and deletes comments, decrementing commentCount', async () => {
    const post = await makePost(author.user, community);
    const c1 = await makeComment(author.user, post);
    const c2 = await makeComment(author.user, post);
    const r1 = await Report.create({ reporter: reporter.user._id, targetType: 'comment', targetId: c1._id, community: community._id, reason: 'spam' });
    const r2 = await Report.create({ reporter: reporter.user._id, targetType: 'comment', targetId: c2._id, community: community._id, reason: 'spam' });

    const hide = await api().patch(`/api/v1/reports/${r1._id}`).set(mod.auth).send({ status: 'resolved', action: 'hide_content' });
    expect(hide.status).toBe(200);
    expect((await Comment.findById(c1._id)).isHidden).toBe(true);

    const del = await api().patch(`/api/v1/reports/${r2._id}`).set(mod.auth).send({ status: 'resolved', action: 'delete_content' });
    expect(del.status).toBe(200);
    expect(await Comment.exists({ _id: c2._id })).toBeNull();
    // commentCount counts visible comments only: c1 is hidden and c2 is gone
    expect((await Post.findById(post._id)).commentCount).toBe(0);
  });

  it('keeps visible counters in sync for hide_content and delete_content', async () => {
    const town = await createCommunity(owner.user, { name: 'Sync Town' });
    await addMember(town, author.user);
    const p1 = await makePost(author.user, town);
    const p2 = await makePost(author.user, town);
    const postCount = async () => (await Community.findById(town._id)).postCount;
    expect(await postCount()).toBe(2);

    const r1 = await Report.create({ reporter: reporter.user._id, targetType: 'post', targetId: p1._id, community: town._id, reason: 'spam' });
    expect((await api().patch(`/api/v1/reports/${r1._id}`).set(owner.auth).send({ status: 'resolved', action: 'hide_content' })).status).toBe(200);
    expect(await postCount()).toBe(1);

    // A second report on the already hidden post does not lower the count again
    const r2 = await Report.create({ reporter: member.user._id, targetType: 'post', targetId: p1._id, community: town._id, reason: 'spam' });
    expect((await api().patch(`/api/v1/reports/${r2._id}`).set(owner.auth).send({ status: 'resolved', action: 'hide_content' })).status).toBe(200);
    expect(await postCount()).toBe(1);

    // Deleting the hidden post leaves the count alone; deleting a visible one lowers it
    const r3 = await Report.create({ reporter: reporter.user._id, targetType: 'post', targetId: p1._id, community: town._id, reason: 'other' });
    expect((await api().patch(`/api/v1/reports/${r3._id}`).set(owner.auth).send({ status: 'resolved', action: 'delete_content' })).status).toBe(200);
    expect(await postCount()).toBe(1);
    const r4 = await Report.create({ reporter: reporter.user._id, targetType: 'post', targetId: p2._id, community: town._id, reason: 'other' });
    expect((await api().patch(`/api/v1/reports/${r4._id}`).set(owner.auth).send({ status: 'resolved', action: 'delete_content' })).status).toBe(200);
    expect(await postCount()).toBe(0);

    // Comments: hiding twice lowers commentCount once, deleting a hidden comment leaves it alone
    const p3 = await makePost(author.user, town);
    const c1 = await makeComment(member.user, p3);
    await makeComment(member.user, p3);
    const commentCount = async () => (await Post.findById(p3._id)).commentCount;
    for (const who of [reporter, author]) {
      // eslint-disable-next-line no-await-in-loop
      const r = await Report.create({ reporter: who.user._id, targetType: 'comment', targetId: c1._id, community: town._id, reason: 'spam' });
      // eslint-disable-next-line no-await-in-loop
      expect((await api().patch(`/api/v1/reports/${r._id}`).set(owner.auth).send({ status: 'resolved', action: 'hide_content' })).status).toBe(200);
    }
    expect(await commentCount()).toBe(1);
    const r5 = await Report.create({ reporter: reporter.user._id, targetType: 'comment', targetId: c1._id, community: town._id, reason: 'spam' });
    expect((await api().patch(`/api/v1/reports/${r5._id}`).set(owner.auth).send({ status: 'resolved', action: 'delete_content' })).status).toBe(200);
    expect(await commentCount()).toBe(1);
  });

  it('removes notifications about a post deleted through a report', async () => {
    const post = await makePost(author.user, community);
    await Notification.create([
      { recipient: author.user._id, actor: member.user._id, type: 'like', message: 'Member liked your post', link: `/posts/${post._id}`, refModel: 'Post', refId: post._id },
      { recipient: author.user._id, actor: member.user._id, type: 'comment', message: 'Member commented', link: `/posts/${post._id}`, refModel: 'Post', refId: post._id },
    ]);
    const r = await Report.create({ reporter: reporter.user._id, targetType: 'post', targetId: post._id, community: community._id, reason: 'spam' });
    const res = await api().patch(`/api/v1/reports/${r._id}`).set(mod.auth).send({ status: 'resolved', action: 'delete_content' });
    expect(res.status).toBe(200);
    expect(await Notification.countDocuments({ refModel: 'Post', refId: post._id })).toBe(0);
    // The reporter's report_resolved notification is kept
    expect(await Notification.exists({ type: 'report_resolved', refId: r._id })).toBeTruthy();
  });

  it('rejects content actions on user reports and keeps user reports admin-only', async () => {
    const r = await Report.create({ reporter: reporter.user._id, targetType: 'user', targetId: member.user._id, reason: 'spam' });
    const asMod = await api().patch(`/api/v1/reports/${r._id}`).set(mod.auth).send({ status: 'resolved' });
    expect(asMod.status).toBe(403);
    const hide = await api().patch(`/api/v1/admin/reports/${r._id}`).set(admin.auth).send({ status: 'resolved', action: 'hide_content' });
    expect(hide.status).toBe(400);
    expect((await Report.findById(r._id)).status).toBe('open');
  });

  it('only lets platform admins suspend users', async () => {
    const { report: r } = await openPostReport();
    const asMod = await api().patch(`/api/v1/reports/${r._id}`).set(mod.auth).send({ status: 'resolved', action: 'suspend_user' });
    expect(asMod.status).toBe(403);
    expect((await Report.findById(r._id)).status).toBe('open');
    expect((await User.findById(author.user._id)).status).toBe('active');
  });

  it('suspends the content author (admin route) and the user target (shared route)', async () => {
    const spammer = await createUser({ name: 'Spammer' });
    await addMember(community, spammer.user);
    const post = await makePost(spammer.user, community);
    const r = await Report.create({ reporter: reporter.user._id, targetType: 'post', targetId: post._id, community: community._id, reason: 'spam' });
    const res = await api().patch(`/api/v1/admin/reports/${r._id}`).set(admin.auth).send({ status: 'resolved', action: 'suspend_user' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('resolved');
    expect((await User.findById(spammer.user._id)).status).toBe('suspended');

    const troll = await createUser({ name: 'Troll' });
    const ur = await Report.create({ reporter: reporter.user._id, targetType: 'user', targetId: troll.user._id, reason: 'harassment' });
    const res2 = await api().patch(`/api/v1/reports/${ur._id}`).set(admin.auth).send({ status: 'resolved', action: 'suspend_user' });
    expect(res2.status).toBe(200);
    expect(res2.body.data.target.status).toBe('suspended');
  });

  it('never suspends a platform admin', async () => {
    const other = await createAdmin({ name: 'Other Admin' });
    const r = await Report.create({ reporter: reporter.user._id, targetType: 'user', targetId: other.user._id, reason: 'other' });
    const res = await api().patch(`/api/v1/admin/reports/${r._id}`).set(admin.auth).send({ status: 'resolved', action: 'suspend_user' });
    expect(res.status).toBe(400);
    expect((await User.findById(other.user._id)).status).toBe('active');
    expect((await Report.findById(r._id)).status).toBe('open');
  });

  it('shows a null target when the reported content was deleted', async () => {
    const { post, report: r } = await openPostReport();
    await Post.deleteOne({ _id: post._id });
    const res = await api().patch(`/api/v1/reports/${r._id}`).set(mod.auth).send({ status: 'resolved', action: 'hide_content' });
    expect(res.status).toBe(200);
    expect(res.body.data.target).toBeNull();
    expect(res.body.data.community._id).toBe(String(community._id));
  });
});

describe('report outcomes: messages, links and other reports on the same target', () => {
  const noteFor = (who, reportId) => Notification.findOne({ recipient: who.user._id, type: 'report_resolved', refId: reportId }).lean();
  const openReport = (who, targetType, targetId, comm = community) =>
    Report.create({ reporter: who.user._id, targetType, targetId, community: comm?._id, reason: 'spam' });

  it('closes and notifies every open report on content that is hidden', async () => {
    const post = await makePost(author.user, community);
    const r1 = await openReport(reporter, 'post', post._id);
    const r2 = await openReport(member, 'post', post._id);
    const r3 = await openReport(outsider, 'post', post._id);
    const closedBefore = await Report.create({
      reporter: owner.user._id, targetType: 'post', targetId: post._id, community: community._id, reason: 'other', status: 'dismissed',
    });
    const otherPost = await makePost(author.user, community);
    const unrelated = await openReport(member, 'post', otherPost._id);

    const res = await api().patch(`/api/v1/reports/${r1._id}`).set(mod.auth).send({ status: 'resolved', action: 'hide_content', resolution: 'Spam' });
    expect(res.status).toBe(200);

    const siblings = await Report.find({ _id: { $in: [r2._id, r3._id] } }).lean();
    for (const r of siblings) {
      expect(r).toMatchObject({ status: 'resolved', resolution: 'Spam' });
      expect(String(r.resolvedBy)).toBe(String(mod.user._id));
      expect(r.resolvedAt).toBeTruthy();
    }
    expect((await Report.findById(closedBefore._id).lean()).status).toBe('dismissed');
    expect((await Report.findById(unrelated._id).lean()).status).toBe('open');

    for (const [who, r] of [[reporter, r1], [member, r2], [outsider, r3]]) {
      // eslint-disable-next-line no-await-in-loop
      const note = await noteFor(who, r._id);
      expect(note.message).toBe('Thanks for your report. We removed the post you reported.');
      expect(note.link).toBe(`/c/${community.slug}`);
    }
    expect(await noteFor(owner, closedBefore._id)).toBeNull();
  });

  it('closes sibling reports on deleted comments and suspended accounts too', async () => {
    const post = await makePost(author.user, community);
    const comment = await makeComment(author.user, post);
    const c1 = await openReport(reporter, 'comment', comment._id);
    const c2 = await openReport(member, 'comment', comment._id);
    expect((await api().patch(`/api/v1/reports/${c1._id}`).set(mod.auth).send({ status: 'resolved', action: 'delete_content' })).status).toBe(200);
    expect((await Report.findById(c2._id).lean()).status).toBe('resolved');
    const commentNote = await noteFor(member, c2._id);
    expect(commentNote.message).toBe('Thanks for your report. We removed the comment you reported.');
    // The post itself is still there, so the link opens it
    expect(commentNote.link).toBe(`/posts/${post._id}`);

    const troll = await createUser({ name: 'Sibling Troll' });
    const u1 = await openReport(reporter, 'user', troll.user._id, null);
    const u2 = await openReport(member, 'user', troll.user._id, null);
    expect((await api().patch(`/api/v1/admin/reports/${u1._id}`).set(admin.auth).send({ status: 'resolved', action: 'suspend_user' })).status).toBe(200);
    expect((await Report.findById(u2._id).lean()).status).toBe('resolved');
    for (const [who, r] of [[reporter, u1], [member, u2]]) {
      // eslint-disable-next-line no-await-in-loop
      const note = await noteFor(who, r._id);
      expect(note.message).toBe('Thanks for your report. We took action on the account you reported.');
      expect(note.link).toBe('/notifications');
    }
  });

  it('leaves other reports open when a report is dismissed or resolved without an action', async () => {
    const post = await makePost(author.user, community);
    const r1 = await openReport(reporter, 'post', post._id);
    const r2 = await openReport(member, 'post', post._id);
    const r3 = await openReport(outsider, 'post', post._id);

    expect((await api().patch(`/api/v1/reports/${r1._id}`).set(mod.auth).send({ status: 'dismissed' })).status).toBe(200);
    const dismissed = await noteFor(reporter, r1._id);
    expect(dismissed.message).toBe('We reviewed your report about a post in Report Village and found it does not break the rules.');
    expect(dismissed.link).toBe(`/posts/${post._id}`);

    expect((await api().patch(`/api/v1/reports/${r2._id}`).set(mod.auth).send({ status: 'resolved' })).status).toBe(200);
    const generic = await noteFor(member, r2._id);
    expect(generic.message).toBe('Thanks for your report. A moderator has reviewed it.');
    expect(generic.link).toBe(`/posts/${post._id}`);

    expect((await Report.findById(r3._id).lean()).status).toBe('open');
    expect(await noteFor(outsider, r3._id)).toBeNull();
  });

  it('names users and communities in dismissals and links to a live community', async () => {
    const target = await createUser({ name: 'Named Person' });
    const u = await openReport(reporter, 'user', target.user._id, null);
    expect((await api().patch(`/api/v1/admin/reports/${u._id}`).set(admin.auth).send({ status: 'dismissed' })).status).toBe(200);
    const userNote = await noteFor(reporter, u._id);
    expect(userNote.message).toBe('We reviewed your report about Named Person and found it does not break the rules.');
    expect(userNote.link).toBe('/notifications');

    const reported = await createCommunity(outsider.user, { name: 'Reported Hamlet' });
    const cr = await openReport(reporter, 'community', reported._id, reported);
    expect((await api().patch(`/api/v1/admin/reports/${cr._id}`).set(admin.auth).send({ status: 'dismissed' })).status).toBe(200);
    const communityNote = await noteFor(reporter, cr._id);
    expect(communityNote.message).toBe('We reviewed your report about Reported Hamlet and found it does not break the rules.');
    expect(communityNote.link).toBe(`/c/${reported.slug}`);
  });

  it('falls back to /notifications when the post and its community are gone', async () => {
    const gone = await createCommunity(owner.user, { name: 'Vanishing Village' });
    await addMember(gone, author.user);
    const post = await makePost(author.user, gone);
    const r = await openReport(reporter, 'post', post._id, gone);
    await Community.deleteOne({ _id: gone._id });
    expect((await api().patch(`/api/v1/admin/reports/${r._id}`).set(admin.auth).send({ status: 'resolved', action: 'delete_content' })).status).toBe(200);
    const note = await noteFor(reporter, r._id);
    expect(note.message).toBe('Thanks for your report. We removed the post you reported.');
    expect(note.link).toBe('/notifications');
  });
});

describe('conflict of interest: reports about a community or a moderator\'s own content', () => {
  let town;
  let modPostReport;
  let modCommentReport;
  let communityReport;
  let otherReport;

  beforeAll(async () => {
    town = await createCommunity(owner.user, { name: 'Conflict Town' });
    await addMember(town, mod.user, { role: 'moderator' });
    await addMember(town, author.user);
    await addMember(town, reporter.user);
    const modPost = await makePost(mod.user, town);
    const modComment = await makeComment(mod.user, modPost);
    const authorPost = await makePost(author.user, town);
    modPostReport = (await report(reporter, { targetType: 'post', targetId: modPost._id, reason: 'spam' })).body.data;
    modCommentReport = (await report(reporter, { targetType: 'comment', targetId: modComment._id, reason: 'harassment' })).body.data;
    communityReport = (await report(reporter, { targetType: 'community', targetId: town._id, reason: 'misinformation' })).body.data;
    otherReport = (await report(reporter, { targetType: 'post', targetId: authorPost._id, reason: 'spam' })).body.data;
  });

  it('keeps report.community set for these reports', () => {
    for (const r of [modPostReport, modCommentReport, communityReport, otherReport]) expect(r.community._id).toBe(String(town._id));
  });

  it('hides them from the moderator queue of the people concerned', async () => {
    const asMod = await api().get(`/api/v1/communities/${town._id}/reports`).set(mod.auth);
    expect(asMod.status).toBe(200);
    expect(asMod.body.data.map((r) => r._id)).toEqual([otherReport._id]);
    expect(asMod.body.meta.total).toBe(1);

    // The community admin did not write the moderator's content, so sees those, but not the community report
    const asOwner = await api().get(`/api/v1/communities/${town._id}/reports?status=all`).set(owner.auth);
    expect(asOwner.body.data.map((r) => r._id).sort()).toEqual([modPostReport._id, modCommentReport._id, otherReport._id].sort());

    const asAdmin = await api().get(`/api/v1/communities/${town._id}/reports`).set(admin.auth);
    expect(asAdmin.body.data).toHaveLength(4);
  });

  it('refuses to let the people concerned resolve or dismiss them, so they stay open', async () => {
    for (const r of [modPostReport, modCommentReport, communityReport]) {
      // eslint-disable-next-line no-await-in-loop
      const res = await api().patch(`/api/v1/reports/${r._id}`).set(mod.auth).send({ status: 'dismissed' });
      expect(res.status).toBe(403);
    }
    const asOwner = await api().patch(`/api/v1/reports/${communityReport._id}`).set(owner.auth).send({ status: 'dismissed' });
    expect(asOwner.status).toBe(403);
    expect(asOwner.body.message).toBe('Reports about a community are reviewed by platform admins');
    expect(await Report.countDocuments({ _id: { $in: [modPostReport._id, modCommentReport._id, communityReport._id] }, status: 'open' })).toBe(3);

    const queue = await api().get('/api/v1/admin/reports?limit=50').set(admin.auth);
    const open = queue.body.data.map((r) => r._id);
    expect(open).toEqual(expect.arrayContaining([modPostReport._id, modCommentReport._id, communityReport._id]));

    // Another moderator of the community (here the admin) may handle the moderator's content
    expect((await api().patch(`/api/v1/reports/${modPostReport._id}`).set(owner.auth).send({ status: 'dismissed' })).status).toBe(200);
    // Platform admins handle the community report
    expect((await api().patch(`/api/v1/admin/reports/${communityReport._id}`).set(admin.auth).send({ status: 'dismissed' })).status).toBe(200);
    // The moderator can still resolve unrelated reports
    expect((await api().patch(`/api/v1/reports/${otherReport._id}`).set(mod.auth).send({ status: 'resolved' })).status).toBe(200);
  });
});
