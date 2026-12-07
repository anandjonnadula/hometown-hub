import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { api, setupDB, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { Post, Comment, Community, Notification } from '../src/models/index.js';
import { UPLOAD_ROOT } from '../src/services/uploadService.js';

setupDB();

// 1x1 transparent PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

const missingId = () => new mongoose.Types.ObjectId().toString();

/** Disk path of a URL returned for a local upload (relative or absolute). */
const uploadedFile = (url) => path.join(UPLOAD_ROOT, url.slice(url.indexOf('/uploads/') + '/uploads/'.length));
const exists = (file) => fs.access(file).then(() => true, () => false);

async function makePost(community, author, overrides = {}) {
  const post = await Post.create({ community: community._id, author: author._id, content: 'Hello town', ...overrides });
  await Community.updateOne({ _id: community._id }, { $inc: { postCount: 1 } });
  return post;
}

describe('posts', () => {
  let owner;
  let mod;
  let member;
  let outsider;
  let pending;
  let banned;
  let platformAdmin;
  let community;
  let privateCommunity;

  beforeAll(async () => {
    owner = await createUser({ name: 'Owner Olivia' });
    mod = await createUser({ name: 'Mod Mohan' });
    member = await createUser({ name: 'Member Meena' });
    outsider = await createUser({ name: 'Outsider Omar' });
    pending = await createUser({ name: 'Pending Priya' });
    banned = await createUser({ name: 'Banned Bala' });
    platformAdmin = await createAdmin({ name: 'Platform Pat' });
    community = await createCommunity(owner.user, { name: 'Guntur Friends' });
    await addMember(community, mod.user, { role: 'moderator' });
    await addMember(community, member.user);
    await addMember(community, pending.user, { status: 'pending' });
    await addMember(community, banned.user, { status: 'banned' });
    privateCommunity = await createCommunity(owner.user, { name: 'Private Circle', privacy: 'approval_required' });
  });

  describe('POST /communities/:id/posts', () => {
    it('lets an approved member create a post and updates community counters', async () => {
      const before = await Community.findById(community._id).lean();
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .send({ content: '  First post!  ', tags: ['News', 'news', 'Fun'], category: 'General' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const post = res.body.data;
      expect(post.content).toBe('First post!');
      expect(post.type).toBe('post');
      expect(post.tags).toEqual(['news', 'fun']);
      expect(post.author.name).toBe('Member Meena');
      expect(post.author.passwordHash).toBeUndefined();
      expect(post.author.email).toBeUndefined();
      expect(post.community.slug).toBe(community.slug);
      expect(post.likedByMe).toBe(false);
      expect(post.likes).toBeUndefined();
      expect(post.__v).toBeUndefined();
      expect(post.likeCount).toBe(0);
      const after = await Community.findById(community._id).lean();
      expect(after.postCount).toBe(before.postCount + 1);
      expect(new Date(after.lastActivityAt).getTime()).toBeGreaterThanOrEqual(new Date(before.lastActivityAt).getTime());
    });

    it('accepts multipart uploads with images and string fields', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .field('content', 'Look at this')
        .field('tags', 'temple,festival')
        .attach('images', PNG, 'x.png')
        .attach('images', PNG, 'y.png');
      expect(res.status).toBe(201);
      expect(res.body.data.images).toHaveLength(2);
      expect(res.body.data.images[0]).toMatch(/\/uploads\/posts\/.+\.png$/);
      expect(res.body.data.tags).toEqual(['temple', 'festival']);
    });

    it('allows an image-only post', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .attach('images', PNG, 'only.png');
      expect(res.status).toBe(201);
      expect(res.body.data.content).toBe('');
    });

    it('rejects more than 4 images', async () => {
      let req = api().post(`/api/v1/communities/${community._id}/posts`).set(member.auth).field('content', 'many');
      for (let i = 0; i < 5; i += 1) req = req.attach('images', PNG, `p${i}.png`);
      const res = await req;
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/up to 4 images/);
    });

    it('rejects non-image uploads', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .attach('images', Buffer.from('hello'), { filename: 'x.txt', contentType: 'text/plain' });
      expect(res.status).toBe(400);
    });

    it('rejects files whose bytes are not an image, whatever type the client claims', async () => {
      const before = await Post.countDocuments({ author: member.user._id });
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .field('content', 'Sneaky')
        .attach('images', PNG, 'real.png')
        .attach('images', Buffer.from('<html><script>alert(1)</script></html>'), { filename: 'evil.png', contentType: 'image/png' });
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Only JPG, PNG, WEBP or GIF images are allowed');
      expect(await Post.countDocuments({ author: member.user._id })).toBe(before);
    });

    it('checks membership before reading any uploaded file', async () => {
      // A non-image would be refused by the upload step with a 400: getting the 403 proves the check ran first.
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(outsider.auth)
        .attach('images', Buffer.from('hello'), { filename: 'x.txt', contentType: 'text/plain' });
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('Only approved members of this community can do that');

      const imageRes = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(pending.auth)
        .attach('images', PNG, 'x.png');
      expect(imageRes.status).toBe(403);

      const missing = await api()
        .post(`/api/v1/communities/${missingId()}/posts`)
        .set(member.auth)
        .attach('images', PNG, 'x.png');
      expect(missing.status).toBe(404);
      expect(missing.body.message).toBe('Community not found');

      const pendingCommunity = await createCommunity(owner.user, { status: 'pending' });
      const notApproved = await api()
        .post(`/api/v1/communities/${pendingCommunity._id}/posts`)
        .set(owner.auth)
        .attach('images', PNG, 'x.png');
      expect(notApproved.status).toBe(403);

      // ids are still validated first
      const bad = await api().post('/api/v1/communities/not-an-id/posts').set(member.auth).attach('images', PNG, 'x.png');
      expect(bad.status).toBe(400);
    });

    it('requires content or an image', async () => {
      const res = await api().post(`/api/v1/communities/${community._id}/posts`).set(member.auth).send({ content: '   ' });
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Write something or add a photo');
    });

    it('validates content length and type', async () => {
      const long = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .send({ content: 'a'.repeat(5001) });
      expect(long.status).toBe(400);
      const badType = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .send({ content: 'x', type: 'poll' });
      expect(badType.status).toBe(400);
    });

    it('returns 400 for a malformed community id and 404 for a missing one', async () => {
      const bad = await api().post('/api/v1/communities/not-an-id/posts').set(member.auth).send({ content: 'x' });
      expect(bad.status).toBe(400);
      const missing = await api().post(`/api/v1/communities/${missingId()}/posts`).set(member.auth).send({ content: 'x' });
      expect(missing.status).toBe(404);
    });

    it('requires login', async () => {
      const res = await api().post(`/api/v1/communities/${community._id}/posts`).send({ content: 'x' });
      expect(res.status).toBe(401);
    });

    it('forbids non-members, pending and banned users', async () => {
      for (const u of [outsider, pending, banned]) {
        // eslint-disable-next-line no-await-in-loop
        const res = await api().post(`/api/v1/communities/${community._id}/posts`).set(u.auth).send({ content: 'x' });
        expect(res.status).toBe(403);
      }
    });

    it('forbids suspended users', async () => {
      const suspended = await createUser({ status: 'suspended' });
      await addMember(community, suspended.user);
      const res = await api().post(`/api/v1/communities/${community._id}/posts`).set(suspended.auth).send({ content: 'x' });
      expect(res.status).toBe(403);
    });

    it('forbids posting in a community that is not approved', async () => {
      const pendingCommunity = await createCommunity(owner.user, { status: 'pending' });
      const res = await api()
        .post(`/api/v1/communities/${pendingCommunity._id}/posts`)
        .set(owner.auth)
        .send({ content: 'x' });
      expect(res.status).toBe(403);
    });

    it('only lets moderators post announcements', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .send({ content: 'Big news', type: 'announcement' });
      expect(res.status).toBe(403);
    });

    it('notifies all approved members when a moderator posts an announcement', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(mod.auth)
        .send({ content: 'Festival on Sunday', type: 'announcement' });
      expect(res.status).toBe(201);
      expect(res.body.data.type).toBe('announcement');
      const notes = await Notification.find({ type: 'announcement', refId: res.body.data._id }).lean();
      const recipients = notes.map((n) => String(n.recipient)).sort();
      expect(recipients).toContain(String(owner.user._id));
      expect(recipients).toContain(String(member.user._id));
      expect(recipients).not.toContain(String(mod.user._id));
      expect(recipients).not.toContain(String(pending.user._id));
      expect(recipients).not.toContain(String(banned.user._id));
      expect(notes[0].message).toBe('Mod Mohan posted an announcement in Guntur Friends');
      expect(notes[0].link).toBe(`/posts/${res.body.data._id}`);
    });

    it('lets a platform admin post without a membership', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(platformAdmin.auth)
        .send({ content: 'Admin here', type: 'announcement' });
      expect(res.status).toBe(201);
    });
  });

  describe('GET /communities/:id/posts', () => {
    let c;
    let pinned;
    let hidden;

    beforeAll(async () => {
      c = await createCommunity(owner.user, { name: 'Feed Order Town' });
      await addMember(c, member.user);
      await addMember(c, mod.user, { role: 'moderator' });
      pinned = await makePost(c, owner.user, { content: 'Pinned rules', isPinned: true, createdAt: new Date(Date.now() - 60_000) });
      await makePost(c, member.user, { content: 'Older', createdAt: new Date(Date.now() - 30_000) });
      await makePost(c, member.user, { content: 'Newest', type: 'post' });
      await makePost(c, owner.user, { content: 'An announcement', type: 'announcement', createdAt: new Date(Date.now() - 10_000) });
      hidden = await makePost(c, member.user, { content: 'Hidden one', isHidden: true });
    });

    it('lists pinned first then newest, excluding hidden for regular viewers', async () => {
      const res = await api().get(`/api/v1/communities/${c._id}/posts`).set(outsider.auth);
      expect(res.status).toBe(200);
      const contents = res.body.data.map((p) => p.content);
      expect(contents).toEqual(['Pinned rules', 'Newest', 'An announcement', 'Older']);
      expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 4, totalPages: 1, hasMore: false });
      expect(res.body.data[0]._id).toBe(String(pinned._id));
      expect(res.body.data[0].author.name).toBe('Owner Olivia');
      expect(res.body.data[0].likes).toBeUndefined();
    });

    it('shows hidden posts to moderators and platform admins', async () => {
      const res = await api().get(`/api/v1/communities/${c._id}/posts`).set(mod.auth);
      expect(res.body.data.map((p) => p._id)).toContain(String(hidden._id));
      const resAdmin = await api().get(`/api/v1/communities/${c._id}/posts`).set(platformAdmin.auth);
      expect(resAdmin.body.meta.total).toBe(5);
    });

    it('filters by type and paginates', async () => {
      const ann = await api().get(`/api/v1/communities/${c._id}/posts?type=announcement`).set(member.auth);
      expect(ann.body.data.map((p) => p.content)).toEqual(['An announcement']);
      const page2 = await api().get(`/api/v1/communities/${c._id}/posts?page=2&limit=3`).set(member.auth);
      expect(page2.body.data.map((p) => p.content)).toEqual(['Older']);
      expect(page2.body.meta).toMatchObject({ page: 2, limit: 3, total: 4, totalPages: 2, hasMore: false });
    });

    it('reports likedByMe for the viewer', async () => {
      await Post.updateOne({ _id: pinned._id }, { $addToSet: { likes: member.user._id }, $inc: { likeCount: 1 } });
      const res = await api().get(`/api/v1/communities/${c._id}/posts`).set(member.auth);
      expect(res.body.data[0].likedByMe).toBe(true);
      expect(res.body.data[1].likedByMe).toBe(false);
    });

    it('validates query values', async () => {
      const res = await api().get(`/api/v1/communities/${c._id}/posts?type=poll`).set(member.auth);
      expect(res.status).toBe(400);
      const res2 = await api().get(`/api/v1/communities/${c._id}/posts?limit=500`).set(member.auth);
      expect(res2.status).toBe(400);
    });

    it('blocks private communities for non-members, banned users and guests', async () => {
      await makePost(privateCommunity, owner.user, { content: 'Secret' });
      const outsiderRes = await api().get(`/api/v1/communities/${privateCommunity._id}/posts`).set(outsider.auth);
      expect(outsiderRes.status).toBe(403);
      const guest = await api().get(`/api/v1/communities/${privateCommunity._id}/posts`);
      expect(guest.status).toBe(401);
      const bannedRes = await api().get(`/api/v1/communities/${community._id}/posts`).set(banned.auth);
      expect(bannedRes.status).toBe(403);
      const ownerRes = await api().get(`/api/v1/communities/${privateCommunity._id}/posts`).set(owner.auth);
      expect(ownerRes.status).toBe(200);
      expect(ownerRes.body.data).toHaveLength(1);
    });

    it('returns 404 for an unknown community', async () => {
      const res = await api().get(`/api/v1/communities/${missingId()}/posts`).set(member.auth);
      expect(res.status).toBe(404);
    });
  });

  describe('GET /feed', () => {
    it('returns newest posts from my approved communities only, hidden excluded', async () => {
      const viewer = await createUser({ name: 'Feed Fiona' });
      const a = await createCommunity(owner.user, { name: 'Feed A' });
      const b = await createCommunity(owner.user, { name: 'Feed B' });
      const notJoined = await createCommunity(owner.user, { name: 'Feed C' });
      const pendingIn = await createCommunity(owner.user, { name: 'Feed D' });
      const unapproved = await createCommunity(owner.user, { name: 'Feed E', status: 'rejected' });
      await addMember(a, viewer.user);
      await addMember(b, viewer.user);
      await addMember(pendingIn, viewer.user, { status: 'pending' });
      await addMember(unapproved, viewer.user);

      await makePost(a, owner.user, { content: 'A old', createdAt: new Date(Date.now() - 20_000) });
      await makePost(b, owner.user, { content: 'B new' });
      await makePost(a, owner.user, { content: 'A hidden', isHidden: true });
      await makePost(notJoined, owner.user, { content: 'C' });
      await makePost(pendingIn, owner.user, { content: 'D' });
      await makePost(unapproved, owner.user, { content: 'E' });

      const res = await api().get('/api/v1/feed').set(viewer.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.map((p) => p.content)).toEqual(['B new', 'A old']);
      expect(res.body.meta.total).toBe(2);
      expect(res.body.data[0].community.name).toBe('Feed B');
    });

    it('returns an empty page when I have no communities', async () => {
      const loner = await createUser();
      const res = await api().get('/api/v1/feed').set(loner.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 0, totalPages: 1, hasMore: false });
    });

    it('requires login', async () => {
      const res = await api().get('/api/v1/feed');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /posts/:id', () => {
    it('returns the post to anyone who can view the community (guests included for public ones)', async () => {
      const post = await makePost(community, member.user, { content: 'Viewable' });
      const res = await api().get(`/api/v1/posts/${post._id}`).set(outsider.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.content).toBe('Viewable');
      expect(res.body.data.author.name).toBe('Member Meena');
      expect(res.body.data.community.name).toBe('Guntur Friends');
      const guest = await api().get(`/api/v1/posts/${post._id}`);
      expect(guest.status).toBe(200);
      expect(guest.body.data.likedByMe).toBe(false);
    });

    it('hides hidden posts from everyone but the author and moderators', async () => {
      const post = await makePost(community, member.user, { content: 'Hidden', isHidden: true });
      expect((await api().get(`/api/v1/posts/${post._id}`).set(outsider.auth)).status).toBe(404);
      expect((await api().get(`/api/v1/posts/${post._id}`).set(member.auth)).status).toBe(200);
      expect((await api().get(`/api/v1/posts/${post._id}`).set(mod.auth)).status).toBe(200);
      expect((await api().get(`/api/v1/posts/${post._id}`).set(platformAdmin.auth)).status).toBe(200);
    });

    it('protects posts in private communities', async () => {
      const post = await makePost(privateCommunity, owner.user, { content: 'Private' });
      expect((await api().get(`/api/v1/posts/${post._id}`).set(outsider.auth)).status).toBe(403);
      expect((await api().get(`/api/v1/posts/${post._id}`)).status).toBe(401);
    });

    it('returns 400 for a bad id and 404 for a missing post', async () => {
      expect((await api().get('/api/v1/posts/123').set(member.auth)).status).toBe(400);
      const missing = await api().get(`/api/v1/posts/${missingId()}`).set(member.auth);
      expect(missing.status).toBe(404);
      expect(missing.body.success).toBe(false);
    });
  });

  describe('PUT /posts/:id', () => {
    it('lets the author edit and sets editedAt', async () => {
      const post = await makePost(community, member.user, { content: 'Typo' });
      const res = await api()
        .put(`/api/v1/posts/${post._id}`)
        .set(member.auth)
        .send({ content: 'Fixed', tags: 'one, two', category: 'News' });
      expect(res.status).toBe(200);
      expect(res.body.data.content).toBe('Fixed');
      expect(res.body.data.tags).toEqual(['one', 'two']);
      expect(res.body.data.category).toBe('News');
      expect(res.body.data.editedAt).toBeTruthy();
      expect(res.body.data.author.name).toBe('Member Meena');
    });

    it('keeps fields that were not sent', async () => {
      const post = await makePost(community, member.user, { content: 'Keep', tags: ['a'], category: 'Cat' });
      const res = await api().put(`/api/v1/posts/${post._id}`).set(member.auth).send({ content: 'Changed' });
      expect(res.body.data.tags).toEqual(['a']);
      expect(res.body.data.category).toBe('Cat');
    });

    it('rejects emptying a post that has no images', async () => {
      const post = await makePost(community, member.user, { content: 'Something' });
      const res = await api().put(`/api/v1/posts/${post._id}`).set(member.auth).send({ content: '  ' });
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Write something or add a photo');
    });

    it('forbids anyone but the author, even moderators', async () => {
      const post = await makePost(community, member.user, { content: 'Mine' });
      expect((await api().put(`/api/v1/posts/${post._id}`).set(mod.auth).send({ content: 'x' })).status).toBe(403);
      expect((await api().put(`/api/v1/posts/${post._id}`).send({ content: 'x' })).status).toBe(401);
      expect((await api().put(`/api/v1/posts/${missingId()}`).set(member.auth).send({ content: 'x' })).status).toBe(404);
    });

    it('validates the body', async () => {
      const post = await makePost(community, member.user, { content: 'Mine' });
      const res = await api().put(`/api/v1/posts/${post._id}`).set(member.auth).send({ content: 'a'.repeat(5001) });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /posts/:id', () => {
    it('lets the author delete, removing comments and decrementing postCount', async () => {
      const c = await createCommunity(owner.user, { name: 'Delete Town' });
      await addMember(c, member.user);
      const post = await makePost(c, member.user, { content: 'Bye' });
      await Comment.create({ post: post._id, community: c._id, author: owner.user._id, content: 'c1' });
      await Comment.create({ post: post._id, community: c._id, author: owner.user._id, content: 'c2' });
      const res = await api().delete(`/api/v1/posts/${post._id}`).set(member.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toBeNull();
      expect(await Post.exists({ _id: post._id })).toBeNull();
      expect(await Comment.countDocuments({ post: post._id })).toBe(0);
      expect((await Community.findById(c._id).lean()).postCount).toBe(0);
    });

    it('lets moderators delete and never drives postCount negative', async () => {
      const c = await createCommunity(owner.user, { name: 'Zero Town' });
      await addMember(c, mod.user, { role: 'moderator' });
      const post = await Post.create({ community: c._id, author: owner.user._id, content: 'x' }); // postCount stays 0
      const res = await api().delete(`/api/v1/posts/${post._id}`).set(mod.auth);
      expect(res.status).toBe(200);
      expect((await Community.findById(c._id).lean()).postCount).toBe(0);
    });

    it('removes the uploaded photos with the post', async () => {
      const created = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .field('content', 'Photos to clean up')
        .attach('images', PNG, 'a.png')
        .attach('images', PNG, 'b.png');
      expect(created.status).toBe(201);
      const files = created.body.data.images.map(uploadedFile);
      for (const file of files) expect(await exists(file)).toBe(true); // eslint-disable-line no-await-in-loop

      const res = await api().delete(`/api/v1/posts/${created.body.data._id}`).set(mod.auth);
      expect(res.status).toBe(200);
      for (const file of files) expect(await exists(file)).toBe(false); // eslint-disable-line no-await-in-loop
    });

    it('still deletes the post when its photos are already gone or hosted elsewhere', async () => {
      const created = await api()
        .post(`/api/v1/communities/${community._id}/posts`)
        .set(member.auth)
        .attach('images', PNG, 'gone.png');
      const [url] = created.body.data.images;
      await fs.unlink(uploadedFile(url));
      await Post.updateOne(
        { _id: created.body.data._id },
        { $push: { images: { $each: ['https://upload.wikimedia.org/x.jpg', '/uploads/../package.json'] } } }
      );

      const res = await api().delete(`/api/v1/posts/${created.body.data._id}`).set(member.auth);
      expect(res.status).toBe(200);
      expect(await Post.exists({ _id: created.body.data._id })).toBeNull();
      // a path outside /uploads is never touched
      expect(await exists(path.resolve(UPLOAD_ROOT, '../package.json'))).toBe(true);
    });

    it('forbids other members and returns 404 when missing', async () => {
      const post = await makePost(community, owner.user, { content: 'Not yours' });
      expect((await api().delete(`/api/v1/posts/${post._id}`).set(member.auth)).status).toBe(403);
      expect((await api().delete(`/api/v1/posts/${post._id}`)).status).toBe(401);
      expect((await api().delete(`/api/v1/posts/${missingId()}`).set(owner.auth)).status).toBe(404);
    });
  });

  describe('POST /posts/:id/like', () => {
    it('toggles like on and off and notifies the author once', async () => {
      const post = await makePost(community, owner.user, { content: 'Like me' });
      const on = await api().post(`/api/v1/posts/${post._id}/like`).set(member.auth);
      expect(on.status).toBe(200);
      expect(on.body.data).toEqual({ liked: true, likeCount: 1 });
      const off = await api().post(`/api/v1/posts/${post._id}/like`).set(member.auth);
      expect(off.body.data).toEqual({ liked: false, likeCount: 0 });
      const again = await api().post(`/api/v1/posts/${post._id}/like`).set(member.auth);
      expect(again.body.data).toEqual({ liked: true, likeCount: 1 });

      const notes = await Notification.find({ type: 'like', refId: post._id }).lean();
      expect(notes).toHaveLength(1);
      expect(String(notes[0].recipient)).toBe(String(owner.user._id));
      expect(notes[0].message).toBe('Member Meena liked your post');
      expect(notes[0].link).toBe(`/posts/${post._id}`);

      const detail = await api().get(`/api/v1/posts/${post._id}`).set(member.auth);
      expect(detail.body.data.likedByMe).toBe(true);
      expect(detail.body.data.likeCount).toBe(1);
    });

    it('does not notify when liking your own post', async () => {
      const post = await makePost(community, member.user, { content: 'Self like' });
      const res = await api().post(`/api/v1/posts/${post._id}/like`).set(member.auth);
      expect(res.body.data.liked).toBe(true);
      expect(await Notification.countDocuments({ type: 'like', refId: post._id })).toBe(0);
    });

    it('stays consistent under concurrent likes from many users', async () => {
      const post = await makePost(community, owner.user, { content: 'Popular' });
      const fans = await Promise.all(Array.from({ length: 6 }, () => createUser()));
      await Promise.all(fans.map((f) => addMember(community, f.user)));
      await Promise.all(fans.map((f) => api().post(`/api/v1/posts/${post._id}/like`).set(f.auth)));
      const fresh = await Post.findById(post._id).lean();
      expect(fresh.likeCount).toBe(6);
      expect(fresh.likes).toHaveLength(6);
    });

    it('never lets likeCount go negative when counters are out of sync', async () => {
      const post = await makePost(community, owner.user, { content: 'Broken counter', likes: [member.user._id], likeCount: 0 });
      const res = await api().post(`/api/v1/posts/${post._id}/like`).set(member.auth);
      expect(res.body.data).toEqual({ liked: false, likeCount: 0 });
      const fresh = await Post.findById(post._id).lean();
      expect(fresh.likeCount).toBe(0);
      expect(fresh.likes).toHaveLength(0);
    });

    it('requires an approved membership', async () => {
      const post = await makePost(community, owner.user, { content: 'Members only likes' });
      expect((await api().post(`/api/v1/posts/${post._id}/like`).set(outsider.auth)).status).toBe(403);
      expect((await api().post(`/api/v1/posts/${post._id}/like`).set(pending.auth)).status).toBe(403);
      expect((await api().post(`/api/v1/posts/${post._id}/like`)).status).toBe(401);
      expect((await api().post(`/api/v1/posts/${missingId()}/like`).set(member.auth)).status).toBe(404);
      expect((await api().post('/api/v1/posts/nope/like').set(member.auth)).status).toBe(400);
    });

    it('returns 404 when liking a hidden post as a non-moderator', async () => {
      const post = await makePost(community, owner.user, { content: 'Hidden', isHidden: true });
      expect((await api().post(`/api/v1/posts/${post._id}/like`).set(member.auth)).status).toBe(404);
    });
  });

  describe('suspended accounts on optional-auth routes', () => {
    it('get guest visibility: refused in private communities, guest access in public ones', async () => {
      const suspended = await createUser({ status: 'suspended' });
      await addMember(privateCommunity, suspended.user);
      await addMember(community, suspended.user);
      const privatePost = await makePost(privateCommunity, owner.user, { content: 'Members only' });
      const publicPost = await makePost(community, owner.user, { content: 'Open to all' });

      expect((await api().get(`/api/v1/communities/${privateCommunity._id}/posts`).set(suspended.auth)).status).toBe(401);
      expect((await api().get(`/api/v1/posts/${privatePost._id}`).set(suspended.auth)).status).toBe(401);
      // sharing needs an active account
      const share = await api().post(`/api/v1/posts/${privatePost._id}/share`).set(suspended.auth);
      expect(share.status).toBe(403);
      expect(share.body.code).toBe('ACCOUNT_SUSPENDED');
      expect((await Post.findById(privatePost._id).lean()).shareCount).toBe(0);

      const pub = await api().get(`/api/v1/posts/${publicPost._id}`).set(suspended.auth);
      expect(pub.status).toBe(200);
      expect(pub.body.data.likedByMe).toBe(false);
      expect((await api().get(`/api/v1/communities/${community._id}/posts`).set(suspended.auth)).status).toBe(200);
    });
  });

  describe('POST /posts/:id/share', () => {
    it('increments shareCount and returns the client url', async () => {
      const post = await makePost(community, owner.user, { content: 'Share me' });
      const res = await api().post(`/api/v1/posts/${post._id}/share`).set(outsider.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.shareCount).toBe(1);
      expect(res.body.data.url).toMatch(new RegExp(`^https?://.+/posts/${post._id}$`));
      const again = await api().post(`/api/v1/posts/${post._id}/share`).set(member.auth);
      expect(again.body.data.shareCount).toBe(2);
    });

    it('requires login (guests cannot inflate the counter)', async () => {
      const post = await makePost(community, owner.user, { content: 'Guest share' });
      const res = await api().post(`/api/v1/posts/${post._id}/share`);
      expect(res.status).toBe(401);
      expect((await Post.findById(post._id).lean()).shareCount).toBe(0);
    });

    it('requires view access', async () => {
      const post = await makePost(privateCommunity, owner.user, { content: 'Private share' });
      expect((await api().post(`/api/v1/posts/${post._id}/share`).set(outsider.auth)).status).toBe(403);
      expect((await api().post(`/api/v1/posts/${missingId()}/share`).set(outsider.auth)).status).toBe(404);
    });
  });

  describe('PATCH /posts/:id/pin and /hide', () => {
    it('toggles pin when no body is sent and sets it explicitly when given', async () => {
      const post = await makePost(community, member.user, { content: 'Pin me' });
      const on = await api().patch(`/api/v1/posts/${post._id}/pin`).set(mod.auth);
      expect(on.status).toBe(200);
      expect(on.body.data.isPinned).toBe(true);
      expect(on.body.data.author.name).toBe('Member Meena');
      const off = await api().patch(`/api/v1/posts/${post._id}/pin`).set(mod.auth);
      expect(off.body.data.isPinned).toBe(false);
      const explicit = await api().patch(`/api/v1/posts/${post._id}/pin`).set(owner.auth).send({ isPinned: true });
      expect(explicit.body.data.isPinned).toBe(true);
      const same = await api().patch(`/api/v1/posts/${post._id}/pin`).set(owner.auth).send({ isPinned: true });
      expect(same.body.data.isPinned).toBe(true);
    });

    it('hides and unhides posts', async () => {
      const post = await makePost(community, member.user, { content: 'Hide me' });
      const hide = await api().patch(`/api/v1/posts/${post._id}/hide`).set(mod.auth).send({ isHidden: true });
      expect(hide.body.data.isHidden).toBe(true);
      expect((await api().get(`/api/v1/posts/${post._id}`).set(outsider.auth)).status).toBe(404);
      const unhide = await api().patch(`/api/v1/posts/${post._id}/hide`).set(platformAdmin.auth);
      expect(unhide.body.data.isHidden).toBe(false);
    });

    it('keeps postCount equal to the visible posts when hiding, unhiding and deleting', async () => {
      const c = await createCommunity(owner.user, { name: 'Visible Count Town' });
      await addMember(c, mod.user, { role: 'moderator' });
      await addMember(c, member.user);
      const p1 = await makePost(c, member.user, { content: 'One' });
      await makePost(c, member.user, { content: 'Two' });
      const count = async () => (await Community.findById(c._id).lean()).postCount;
      expect(await count()).toBe(2);

      expect((await api().patch(`/api/v1/posts/${p1._id}/hide`).set(mod.auth).send({ isHidden: true })).status).toBe(200);
      expect(await count()).toBe(1);
      // Hiding again (or pinning) does not change the count
      await api().patch(`/api/v1/posts/${p1._id}/hide`).set(mod.auth).send({ isHidden: true });
      await api().patch(`/api/v1/posts/${p1._id}/pin`).set(mod.auth);
      expect(await count()).toBe(1);

      // Explore card and community page agree
      const list = await api().get('/api/v1/communities?search=Visible%20Count%20Town').set(member.auth);
      const card = list.body.data.find((x) => x._id === String(c._id));
      const detail = await api().get(`/api/v1/communities/${c.slug}`).set(member.auth);
      expect(card.postCount).toBe(detail.body.data.stats.posts);

      expect((await api().patch(`/api/v1/posts/${p1._id}/hide`).set(mod.auth)).status).toBe(200);
      expect(await count()).toBe(2);

      // Deleting a hidden post leaves the count unchanged
      await api().patch(`/api/v1/posts/${p1._id}/hide`).set(mod.auth).send({ isHidden: true });
      expect(await count()).toBe(1);
      expect((await api().delete(`/api/v1/posts/${p1._id}`).set(mod.auth)).status).toBe(200);
      expect(await count()).toBe(1);
    });

    it('never drives postCount negative when hiding', async () => {
      const c = await createCommunity(owner.user, { name: 'Hidden Zero Town' });
      const post = await Post.create({ community: c._id, author: owner.user._id, content: 'x' }); // postCount stays 0
      expect((await api().patch(`/api/v1/posts/${post._id}/hide`).set(owner.auth)).status).toBe(200);
      expect((await Community.findById(c._id).lean()).postCount).toBe(0);
    });

    it('forbids regular members, even the author', async () => {
      const post = await makePost(community, member.user, { content: 'No pin' });
      expect((await api().patch(`/api/v1/posts/${post._id}/pin`).set(member.auth)).status).toBe(403);
      expect((await api().patch(`/api/v1/posts/${post._id}/hide`).set(member.auth)).status).toBe(403);
      expect((await api().patch(`/api/v1/posts/${post._id}/pin`)).status).toBe(401);
      expect((await api().patch(`/api/v1/posts/${missingId()}/pin`).set(mod.auth)).status).toBe(404);
    });

    it('validates the body', async () => {
      const post = await makePost(community, member.user, { content: 'Bad body' });
      const res = await api().patch(`/api/v1/posts/${post._id}/pin`).set(mod.auth).send({ isPinned: { yes: 1 } });
      expect(res.status).toBe(400);
    });
  });
});
