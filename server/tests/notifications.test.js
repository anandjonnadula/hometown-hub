import { describe, it, expect, beforeAll } from 'vitest';
import { api, setupDB, createUser, createCommunity, addMember } from './helpers.js';
import { Notification } from '../src/models/index.js';

setupDB();

describe('notifications', () => {
  let alice;
  let bob;
  let carol;

  /** Creates a notification for `recipient`, spaced in time so ordering is deterministic. */
  let tick = 0;
  async function makeNote(recipient, overrides = {}) {
    tick += 1;
    return Notification.create({
      recipient: recipient._id,
      actor: overrides.actor,
      type: overrides.type || 'like',
      message: overrides.message || `Note ${tick}`,
      link: overrides.link || '/posts/1',
      isRead: overrides.isRead ?? false,
      createdAt: new Date(Date.now() - 100000 + tick * 1000),
    });
  }

  beforeAll(async () => {
    alice = await createUser({ name: 'Alice Rao' });
    bob = await createUser({ name: 'Bob Naidu' });
    carol = await createUser({ name: 'Carol Das' });
  });

  describe('GET /notifications', () => {
    let latest;

    beforeAll(async () => {
      await makeNote(alice.user, { actor: bob.user._id, message: 'Bob Naidu liked your post' });
      await makeNote(alice.user, { isRead: true, message: 'Old read note' });
      latest = await makeNote(alice.user, { actor: carol.user._id, type: 'comment', message: 'Carol Das commented' });
      await makeNote(bob.user, { message: 'Not for Alice' });
    });

    it('lists my notifications newest first with actor populated and unreadCount', async () => {
      const res = await api().get('/api/v1/notifications').set(alice.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.map((n) => n.message)).toEqual(['Carol Das commented', 'Old read note', 'Bob Naidu liked your post']);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 20, total: 3, totalPages: 1, hasMore: false, unreadCount: 2 });

      const top = res.body.data[0];
      expect(top._id).toBe(String(latest._id));
      expect(top.type).toBe('comment');
      expect(top.isRead).toBe(false);
      expect(top.link).toBe('/posts/1');
      expect(top.actor.name).toBe('Carol Das');
      expect(top.actor.email).toBeUndefined();
      expect(top.actor.passwordHash).toBeUndefined();
      expect(top.recipient).toBeUndefined();
      expect(top.__v).toBeUndefined();
      expect(top.createdAt).toBeDefined();
      expect(res.body.data[1].actor).toBeNull();
    });

    it('filters unread only and paginates', async () => {
      const unread = await api().get('/api/v1/notifications?unread=true').set(alice.auth);
      expect(unread.body.data.map((n) => n.message)).toEqual(['Carol Das commented', 'Bob Naidu liked your post']);
      expect(unread.body.meta.total).toBe(2);
      expect(unread.body.meta.unreadCount).toBe(2);

      const page2 = await api().get('/api/v1/notifications?limit=1&page=2').set(alice.auth);
      expect(page2.body.data).toHaveLength(1);
      expect(page2.body.data[0].message).toBe('Old read note');
      expect(page2.body.meta).toMatchObject({ page: 2, limit: 1, total: 3, totalPages: 3, hasMore: true });
    });

    it('validates the query and requires login', async () => {
      const bad = await api().get('/api/v1/notifications?limit=500').set(alice.auth);
      expect(bad.status).toBe(400);
      const anon = await api().get('/api/v1/notifications');
      expect(anon.status).toBe(401);
    });

    it('reports the unread count', async () => {
      const res = await api().get('/api/v1/notifications/unread-count').set(alice.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ count: 2 });
      const anon = await api().get('/api/v1/notifications/unread-count');
      expect(anon.status).toBe(401);
    });
  });

  describe('PATCH /notifications/:id/read', () => {
    it('marks my notification read', async () => {
      const note = await makeNote(carol.user, { actor: alice.user._id });
      const res = await api().patch(`/api/v1/notifications/${note._id}/read`).set(carol.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.isRead).toBe(true);
      expect(res.body.data.actor.name).toBe('Alice Rao');
      expect(res.body.data.recipient).toBeUndefined();
      const stored = await Notification.findById(note._id).lean();
      expect(stored.isRead).toBe(true);
    });

    it("returns 404 for someone else's notification and 400 for a bad id", async () => {
      const note = await makeNote(carol.user);
      const res = await api().patch(`/api/v1/notifications/${note._id}/read`).set(bob.auth);
      expect(res.status).toBe(404);
      expect((await Notification.findById(note._id).lean()).isRead).toBe(false);

      const bad = await api().patch('/api/v1/notifications/abc/read').set(bob.auth);
      expect(bad.status).toBe(400);
      const missing = await api().patch('/api/v1/notifications/64b7f0f0f0f0f0f0f0f0f0f0/read').set(bob.auth);
      expect(missing.status).toBe(404);
    });
  });

  describe('PATCH /notifications/read-all', () => {
    it('marks only my unread notifications read', async () => {
      const dave = await createUser();
      const other = await createUser();
      await makeNote(dave.user);
      await makeNote(dave.user);
      await makeNote(dave.user, { isRead: true });
      await makeNote(other.user);

      const res = await api().patch('/api/v1/notifications/read-all').set(dave.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ updated: 2 });
      expect(await Notification.countDocuments({ recipient: dave.user._id, isRead: false })).toBe(0);
      expect(await Notification.countDocuments({ recipient: other.user._id, isRead: false })).toBe(1);

      const again = await api().patch('/api/v1/notifications/read-all').set(dave.auth);
      expect(again.body.data).toEqual({ updated: 0 });

      const anon = await api().patch('/api/v1/notifications/read-all');
      expect(anon.status).toBe(401);
    });
  });

  describe('DELETE /notifications/:id', () => {
    it('deletes my notification', async () => {
      const note = await makeNote(bob.user);
      const res = await api().delete(`/api/v1/notifications/${note._id}`).set(bob.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toBeNull();
      expect(await Notification.exists({ _id: note._id })).toBeNull();

      const again = await api().delete(`/api/v1/notifications/${note._id}`).set(bob.auth);
      expect(again.status).toBe(404);
    });

    it("cannot delete someone else's notification", async () => {
      const note = await makeNote(alice.user);
      const res = await api().delete(`/api/v1/notifications/${note._id}`).set(bob.auth);
      expect(res.status).toBe(404);
      expect(await Notification.exists({ _id: note._id })).toBeTruthy();
      const bad = await api().delete('/api/v1/notifications/not-valid').set(bob.auth);
      expect(bad.status).toBe(400);
    });
  });

  describe('notification types', () => {
    it('stores and lists the membership and event change types', async () => {
      const dave = await createUser({ name: 'Dave Types' });
      for (const type of ['membership_removed', 'event_updated', 'event_cancelled']) {
        // eslint-disable-next-line no-await-in-loop
        await makeNote(dave.user, { type, message: `A ${type} note` });
      }
      const res = await api().get('/api/v1/notifications').set(dave.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.map((n) => n.type).sort()).toEqual(['event_cancelled', 'event_updated', 'membership_removed']);
      await expect(makeNote(dave.user, { type: 'not_a_type' })).rejects.toThrow();
    });
  });

  describe('integration with events', () => {
    it('notifies approved members (not the creator, not pending members) when an event is created', async () => {
      const owner = await createUser({ name: 'Owner Person' });
      const creator = await createUser({ name: 'Event Maker' });
      const fan = await createUser({ name: 'Fan Member' });
      const waiting = await createUser({ name: 'Waiting Person' });
      const community = await createCommunity(owner.user, { name: 'Tenali Folks' });
      await addMember(community, creator.user);
      await addMember(community, fan.user);
      await addMember(community, waiting.user, { status: 'pending' });

      const created = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(creator.auth)
        .send({ title: 'Cricket Match', venue: 'School ground', startDateTime: new Date(Date.now() + 86400000).toISOString() });
      expect(created.status).toBe(201);
      const eventId = created.body.data._id;

      const fanList = await api().get('/api/v1/notifications').set(fan.auth);
      expect(fanList.body.data).toHaveLength(1);
      const note = fanList.body.data[0];
      expect(note.type).toBe('new_event');
      expect(note.message).toBe('Event Maker created an event in Tenali Folks: Cricket Match');
      expect(note.link).toBe(`/events/${eventId}`);
      expect(note.refModel).toBe('Event');
      expect(note.refId).toBe(eventId);
      expect(note.actor.name).toBe('Event Maker');
      expect(fanList.body.meta.unreadCount).toBe(1);

      const ownerCount = await api().get('/api/v1/notifications/unread-count').set(owner.auth);
      expect(ownerCount.body.data.count).toBe(1);

      const creatorCount = await api().get('/api/v1/notifications/unread-count').set(creator.auth);
      expect(creatorCount.body.data.count).toBe(0);
      const waitingCount = await api().get('/api/v1/notifications/unread-count').set(waiting.auth);
      expect(waitingCount.body.data.count).toBe(0);
    });
  });
});
