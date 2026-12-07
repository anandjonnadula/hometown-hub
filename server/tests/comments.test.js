import { describe, it, expect, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { api, setupDB, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { Post, Comment, Notification } from '../src/models/index.js';

setupDB();

const missingId = () => new mongoose.Types.ObjectId().toString();

describe('comments', () => {
  let owner;
  let mod;
  let member;
  let other;
  let outsider;
  let pending;
  let platformAdmin;
  let community;
  let privateCommunity;

  const makePost = (overrides = {}) =>
    Post.create({ community: community._id, author: member.user._id, content: 'A post', ...overrides });

  const makeComment = (post, author, overrides = {}) =>
    Comment.create({ post: post._id, community: post.community, author: author._id, content: 'A comment', ...overrides });

  beforeAll(async () => {
    owner = await createUser({ name: 'Owner Olivia' });
    mod = await createUser({ name: 'Mod Mohan' });
    member = await createUser({ name: 'Member Meena' });
    other = await createUser({ name: 'Other Ravi' });
    outsider = await createUser({ name: 'Outsider Omar' });
    pending = await createUser({ name: 'Pending Priya' });
    platformAdmin = await createAdmin({ name: 'Platform Pat' });
    community = await createCommunity(owner.user, { name: 'Comment Town' });
    await addMember(community, mod.user, { role: 'moderator' });
    await addMember(community, member.user);
    await addMember(community, other.user);
    await addMember(community, pending.user, { status: 'pending' });
    privateCommunity = await createCommunity(owner.user, { name: 'Private Comments', privacy: 'approval_required' });
  });

  describe('POST /posts/:id/comments', () => {
    it('adds a comment, increments commentCount and notifies the post author', async () => {
      const post = await makePost();
      const res = await api().post(`/api/v1/posts/${post._id}/comments`).set(other.auth).send({ content: '  Lovely photo!  ' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const c = res.body.data;
      expect(c.content).toBe('Lovely photo!');
      expect(c.post).toBe(String(post._id));
      expect(c.community).toBe(String(community._id));
      expect(c.isHidden).toBe(false);
      expect(c.author.name).toBe('Other Ravi');
      expect(c.author.passwordHash).toBeUndefined();
      expect(c.author.email).toBeUndefined();
      expect(c.__v).toBeUndefined();

      expect((await Post.findById(post._id).lean()).commentCount).toBe(1);
      const notes = await Notification.find({ type: 'comment', refId: post._id }).lean();
      expect(notes).toHaveLength(1);
      expect(String(notes[0].recipient)).toBe(String(member.user._id));
      expect(notes[0].message).toBe('Other Ravi commented on your post: "Lovely photo!"');
      expect(notes[0].link).toBe(`/posts/${post._id}`);
    });

    it('truncates long comments in the notification message', async () => {
      const post = await makePost();
      const text = 'x'.repeat(100);
      await api().post(`/api/v1/posts/${post._id}/comments`).set(other.auth).send({ content: text });
      const note = await Notification.findOne({ type: 'comment', refId: post._id }).lean();
      expect(note.message).toBe(`Other Ravi commented on your post: "${'x'.repeat(60)}..."`);
    });

    it('does not notify when commenting on your own post', async () => {
      const post = await makePost();
      const res = await api().post(`/api/v1/posts/${post._id}/comments`).set(member.auth).send({ content: 'Me again' });
      expect(res.status).toBe(201);
      expect(await Notification.countDocuments({ type: 'comment', refId: post._id })).toBe(0);
    });

    it('validates the content', async () => {
      const post = await makePost();
      const empty = await api().post(`/api/v1/posts/${post._id}/comments`).set(other.auth).send({ content: '   ' });
      expect(empty.status).toBe(400);
      expect(empty.body.message).toBe('Write a comment first');
      const missing = await api().post(`/api/v1/posts/${post._id}/comments`).set(other.auth).send({});
      expect(missing.status).toBe(400);
      const long = await api().post(`/api/v1/posts/${post._id}/comments`).set(other.auth).send({ content: 'a'.repeat(2001) });
      expect(long.status).toBe(400);
      expect(long.body.errors[0].field).toBe('content');
    });

    it('requires login and an approved membership', async () => {
      const post = await makePost();
      expect((await api().post(`/api/v1/posts/${post._id}/comments`).send({ content: 'x' })).status).toBe(401);
      expect((await api().post(`/api/v1/posts/${post._id}/comments`).set(outsider.auth).send({ content: 'x' })).status).toBe(403);
      expect((await api().post(`/api/v1/posts/${post._id}/comments`).set(pending.auth).send({ content: 'x' })).status).toBe(403);
    });

    it('returns 404 for missing posts and 400 for bad ids', async () => {
      expect((await api().post(`/api/v1/posts/${missingId()}/comments`).set(other.auth).send({ content: 'x' })).status).toBe(404);
      expect((await api().post('/api/v1/posts/bad/comments').set(other.auth).send({ content: 'x' })).status).toBe(400);
    });

    it('returns 404 when commenting on a hidden post as a non-moderator, even the author', async () => {
      const post = await makePost({ isHidden: true });
      expect((await api().post(`/api/v1/posts/${post._id}/comments`).set(other.auth).send({ content: 'x' })).status).toBe(404);
      expect((await api().post(`/api/v1/posts/${post._id}/comments`).set(member.auth).send({ content: 'x' })).status).toBe(404);
      expect((await api().post(`/api/v1/posts/${post._id}/comments`).set(mod.auth).send({ content: 'x' })).status).toBe(201);
    });
  });

  describe('GET /posts/:id/comments', () => {
    let post;
    let hiddenComment;

    beforeAll(async () => {
      post = await makePost({ content: 'Discussion' });
      const base = Date.now() - 100_000;
      for (let i = 0; i < 25; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await makeComment(post, i % 2 ? other.user : member.user, { content: `c${i}`, createdAt: new Date(base + i * 1000) });
      }
      hiddenComment = await makeComment(post, other.user, { content: 'hidden', isHidden: true, createdAt: new Date(base + 50_000) });
    });

    it('lists comments oldest first with a default limit of 20', async () => {
      const res = await api().get(`/api/v1/posts/${post._id}/comments`).set(outsider.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(20);
      expect(res.body.data[0].content).toBe('c0');
      expect(res.body.data[19].content).toBe('c19');
      expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 25, totalPages: 2, hasMore: true });
      expect(res.body.data[0].author.name).toBe('Member Meena');
      expect(res.body.data[0].author.email).toBeUndefined();
      expect(res.body.data[0].__v).toBeUndefined();
    });

    it('paginates', async () => {
      const res = await api().get(`/api/v1/posts/${post._id}/comments?page=2`).set(member.auth);
      expect(res.body.data.map((c) => c.content)).toEqual(['c20', 'c21', 'c22', 'c23', 'c24']);
      expect(res.body.meta.hasMore).toBe(false);
    });

    it('works for guests on public communities', async () => {
      const res = await api().get(`/api/v1/posts/${post._id}/comments?limit=5`);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(5);
    });

    it('includes hidden comments only for moderators', async () => {
      const regular = await api().get(`/api/v1/posts/${post._id}/comments?limit=50`).set(other.auth);
      expect(regular.body.data.map((c) => c._id)).not.toContain(String(hiddenComment._id));
      const moderator = await api().get(`/api/v1/posts/${post._id}/comments?limit=50`).set(mod.auth);
      expect(moderator.body.data.map((c) => c._id)).toContain(String(hiddenComment._id));
      expect(moderator.body.meta.total).toBe(26);
    });

    it('treats suspended accounts as guests', async () => {
      const suspended = await createUser({ status: 'suspended' });
      await addMember(privateCommunity, suspended.user);
      const post = await Post.create({ community: privateCommunity._id, author: owner.user._id, content: 'Private' });
      await makeComment(post, owner.user);
      expect((await api().get(`/api/v1/posts/${post._id}/comments`).set(suspended.auth)).status).toBe(401);
    });

    it('validates query values', async () => {
      expect((await api().get(`/api/v1/posts/${post._id}/comments?limit=51`).set(member.auth)).status).toBe(400);
      expect((await api().get(`/api/v1/posts/${post._id}/comments?page=0`).set(member.auth)).status).toBe(400);
    });

    it('respects post visibility', async () => {
      const hiddenPost = await makePost({ isHidden: true });
      expect((await api().get(`/api/v1/posts/${hiddenPost._id}/comments`).set(other.auth)).status).toBe(404);
      expect((await api().get(`/api/v1/posts/${hiddenPost._id}/comments`).set(mod.auth)).status).toBe(200);

      const privatePost = await Post.create({ community: privateCommunity._id, author: owner.user._id, content: 'p' });
      expect((await api().get(`/api/v1/posts/${privatePost._id}/comments`).set(outsider.auth)).status).toBe(403);
      expect((await api().get(`/api/v1/posts/${privatePost._id}/comments`)).status).toBe(401);
      expect((await api().get(`/api/v1/posts/${missingId()}/comments`).set(member.auth)).status).toBe(404);
    });
  });

  describe('DELETE /comments/:id', () => {
    it('lets the author delete and decrements commentCount', async () => {
      const post = await makePost({ commentCount: 1 });
      const c = await makeComment(post, other.user);
      const res = await api().delete(`/api/v1/comments/${c._id}`).set(other.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toBeNull();
      expect(await Comment.exists({ _id: c._id })).toBeNull();
      expect((await Post.findById(post._id).lean()).commentCount).toBe(0);
    });

    it('lets moderators and platform admins delete, never going negative', async () => {
      const post = await makePost({ commentCount: 0 });
      const c1 = await makeComment(post, other.user);
      const c2 = await makeComment(post, other.user);
      expect((await api().delete(`/api/v1/comments/${c1._id}`).set(mod.auth)).status).toBe(200);
      expect((await api().delete(`/api/v1/comments/${c2._id}`).set(platformAdmin.auth)).status).toBe(200);
      expect((await Post.findById(post._id).lean()).commentCount).toBe(0);
    });

    it('forbids other members', async () => {
      const post = await makePost({ commentCount: 1 });
      const c = await makeComment(post, other.user);
      expect((await api().delete(`/api/v1/comments/${c._id}`).set(member.auth)).status).toBe(403);
      expect((await api().delete(`/api/v1/comments/${c._id}`)).status).toBe(401);
      expect((await Post.findById(post._id).lean()).commentCount).toBe(1);
    });

    it('returns 404 for missing comments and 400 for bad ids', async () => {
      expect((await api().delete(`/api/v1/comments/${missingId()}`).set(member.auth)).status).toBe(404);
      expect((await api().delete('/api/v1/comments/xyz').set(member.auth)).status).toBe(400);
    });
  });

  describe('PATCH /comments/:id/hide', () => {
    it('toggles hidden for moderators', async () => {
      const post = await makePost();
      const c = await makeComment(post, other.user);
      const hide = await api().patch(`/api/v1/comments/${c._id}/hide`).set(mod.auth);
      expect(hide.status).toBe(200);
      expect(hide.body.data.isHidden).toBe(true);
      expect(hide.body.data.author.name).toBe('Other Ravi');
      const unhide = await api().patch(`/api/v1/comments/${c._id}/hide`).set(owner.auth);
      expect(unhide.body.data.isHidden).toBe(false);
      const explicit = await api().patch(`/api/v1/comments/${c._id}/hide`).set(platformAdmin.auth).send({ isHidden: 'true' });
      expect(explicit.body.data.isHidden).toBe(true);
    });

    it('keeps commentCount equal to the visible comments', async () => {
      const post = await makePost({ commentCount: 2 });
      const c1 = await makeComment(post, other.user);
      await makeComment(post, other.user);
      const count = async () => (await Post.findById(post._id).lean()).commentCount;

      expect((await api().patch(`/api/v1/comments/${c1._id}/hide`).set(mod.auth).send({ isHidden: true })).status).toBe(200);
      expect(await count()).toBe(1);
      // Hiding again does not change the count a second time
      expect((await api().patch(`/api/v1/comments/${c1._id}/hide`).set(mod.auth).send({ isHidden: true })).status).toBe(200);
      expect(await count()).toBe(1);

      // Members see a count that matches the comments they can load
      const asMember = await api().get(`/api/v1/posts/${post._id}`).set(other.auth);
      const thread = await api().get(`/api/v1/posts/${post._id}/comments`).set(other.auth);
      expect(asMember.body.data.commentCount).toBe(thread.body.meta.total);

      expect((await api().patch(`/api/v1/comments/${c1._id}/hide`).set(mod.auth).send({ isHidden: false })).status).toBe(200);
      expect(await count()).toBe(2);
      expect((await api().patch(`/api/v1/comments/${c1._id}/hide`).set(mod.auth).send({ isHidden: false })).status).toBe(200);
      expect(await count()).toBe(2);

      // Deleting a hidden comment leaves the count unchanged; deleting a visible one lowers it
      await api().patch(`/api/v1/comments/${c1._id}/hide`).set(mod.auth).send({ isHidden: true });
      expect(await count()).toBe(1);
      expect((await api().delete(`/api/v1/comments/${c1._id}`).set(mod.auth)).status).toBe(200);
      expect(await count()).toBe(1);
    });

    it('never drives commentCount negative when hiding', async () => {
      const post = await makePost({ commentCount: 0 });
      const c = await makeComment(post, other.user);
      expect((await api().patch(`/api/v1/comments/${c._id}/hide`).set(mod.auth)).status).toBe(200);
      expect((await Post.findById(post._id).lean()).commentCount).toBe(0);
    });

    it('forbids non-moderators, including the comment author', async () => {
      const post = await makePost();
      const c = await makeComment(post, other.user);
      expect((await api().patch(`/api/v1/comments/${c._id}/hide`).set(other.auth)).status).toBe(403);
      expect((await api().patch(`/api/v1/comments/${c._id}/hide`).set(outsider.auth)).status).toBe(403);
      expect((await api().patch(`/api/v1/comments/${c._id}/hide`)).status).toBe(401);
      expect((await api().patch(`/api/v1/comments/${missingId()}/hide`).set(mod.auth)).status).toBe(404);
    });

    it('validates the body', async () => {
      const post = await makePost();
      const c = await makeComment(post, other.user);
      const res = await api().patch(`/api/v1/comments/${c._id}/hide`).set(mod.auth).send({ isHidden: [1, 2] });
      expect(res.status).toBe(400);
    });
  });
});
