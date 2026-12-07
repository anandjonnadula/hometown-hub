import { describe, it, expect } from 'vitest';
import { api, setupDB, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { Community, Membership, Notification } from '../src/models/index.js';
import { notify, fitMessage } from '../src/services/notificationService.js';

setupDB();

const countOf = async (c) => (await Community.findById(c._id).lean()).memberCount;
const patch = (c, userId, auth, body) => api().patch(`/api/v1/communities/${c._id}/members/${userId}`).set(auth).send(body);

describe('POST /communities/:id/join', () => {
  it('joins a public community immediately and increments memberCount', async () => {
    const { user: owner } = await createUser();
    const { user, auth } = await createUser();
    const c = await createCommunity(owner);
    const res = await api().post(`/api/v1/communities/${c._id}/join`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ membership: { role: 'member', status: 'approved' }, memberCount: 2 });
    expect(await countOf(c)).toBe(2);
    const m = await Membership.findOne({ user: user._id, community: c._id }).lean();
    expect(m.joinedAt).toBeTruthy();
  });

  it('creates a pending request for approval_required and notifies managers', async () => {
    const { user: owner } = await createUser();
    const { user: mod } = await createUser();
    const { user: plain } = await createUser();
    const { user, auth } = await createUser({ name: 'Asha Rao' });
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    await addMember(c, mod, { role: 'moderator' });
    await addMember(c, plain);
    const res = await api().post(`/api/v1/communities/${c._id}/join`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ membership: { role: 'member', status: 'pending' }, memberCount: 3 });
    expect(await countOf(c)).toBe(3);
    const notes = await Notification.find({ type: 'join_request', refId: { $exists: true } }).lean();
    const recipients = notes.filter((n) => String(n.actor) === String(user._id)).map((n) => String(n.recipient));
    expect(recipients.sort()).toEqual([String(owner._id), String(mod._id)].sort());
    expect(notes[0].link).toBe(`/c/${c.slug}/manage`);
    expect(notes[0].message).toContain('Asha Rao');
  });

  it('returns 409 when already approved or pending', async () => {
    const { user: owner } = await createUser();
    const { auth } = await createUser();
    const pub = await createCommunity(owner);
    const priv = await createCommunity(owner, { privacy: 'approval_required' });
    await api().post(`/api/v1/communities/${pub._id}/join`).set(auth);
    await api().post(`/api/v1/communities/${priv._id}/join`).set(auth);
    const a = await api().post(`/api/v1/communities/${pub._id}/join`).set(auth);
    const b = await api().post(`/api/v1/communities/${priv._id}/join`).set(auth);
    expect(a.status).toBe(409);
    expect(b.status).toBe(409);
    expect(await countOf(pub)).toBe(2);
  });

  it('keeps memberCount accurate under concurrent joins', async () => {
    const { user: owner } = await createUser();
    const { auth } = await createUser();
    const c = await createCommunity(owner);
    const results = await Promise.all([1, 2, 3, 4].map(() => api().post(`/api/v1/communities/${c._id}/join`).set(auth)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await countOf(c)).toBe(2);
  });

  it('blocks banned users with 403', async () => {
    const { user: owner } = await createUser();
    const { user, auth } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, user, { status: 'banned' });
    const res = await api().post(`/api/v1/communities/${c._id}/join`).set(auth);
    expect(res.status).toBe(403);
    expect(res.body.message).toBe("You can't join this community");
  });

  it('lets rejected users request again', async () => {
    const { user: owner } = await createUser();
    const { user, auth } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    await addMember(c, user, { status: 'rejected' });
    const res = await api().post(`/api/v1/communities/${c._id}/join`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.membership.status).toBe('pending');
    expect(await Membership.countDocuments({ user: user._id, community: c._id })).toBe(1);
  });

  it('does not stack join_request notifications for the same person', async () => {
    const { user: owner, auth: ownerAuth } = await createUser();
    const { user, auth } = await createUser({ name: 'Loop Lakshmi' });
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    const unread = () => Notification.countDocuments({ recipient: owner._id, type: 'join_request', actor: user._id, isRead: false });

    // Join and cancel in a loop: a withdrawn request takes its notification with it
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      expect((await api().post(`/api/v1/communities/${c._id}/join`).set(auth)).status).toBe(200);
      // eslint-disable-next-line no-await-in-loop
      expect((await api().delete(`/api/v1/communities/${c._id}/leave`).set(auth)).status).toBe(200);
    }
    expect(await unread()).toBe(0);

    // Rejected, then asks again while the first notification is still unread: no duplicate
    expect((await api().post(`/api/v1/communities/${c._id}/join`).set(auth)).status).toBe(200);
    expect(await unread()).toBe(1);
    expect((await patch(c, user._id, ownerAuth, { action: 'reject' })).status).toBe(200);
    expect((await api().post(`/api/v1/communities/${c._id}/join`).set(auth)).status).toBe(200);
    expect(await unread()).toBe(1);

    // Once the manager has read it, a later request notifies again
    await Notification.updateMany({ recipient: owner._id }, { isRead: true });
    expect((await patch(c, user._id, ownerAuth, { action: 'reject' })).status).toBe(200);
    expect((await api().post(`/api/v1/communities/${c._id}/join`).set(auth)).status).toBe(200);
    expect(await unread()).toBe(1);
  });

  it('rejects joining a non-approved community with 400', async () => {
    const { user: owner } = await createUser();
    const { auth } = await createUser();
    const c = await createCommunity(owner, { status: 'pending' });
    const res = await api().post(`/api/v1/communities/${c._id}/join`).set(auth);
    expect(res.status).toBe(400);
  });

  it('requires login, a valid id and an existing community', async () => {
    const { auth } = await createUser();
    expect((await api().post('/api/v1/communities/507f1f77bcf86cd799439011/join')).status).toBe(401);
    expect((await api().post('/api/v1/communities/bad-id/join').set(auth)).status).toBe(400);
    expect((await api().post('/api/v1/communities/507f1f77bcf86cd799439011/join').set(auth)).status).toBe(404);
  });

  it('blocks suspended users', async () => {
    const { user: owner } = await createUser();
    const { auth } = await createUser({ status: 'suspended' });
    const c = await createCommunity(owner);
    expect((await api().post(`/api/v1/communities/${c._id}/join`).set(auth)).status).toBe(403);
  });
});

describe('DELETE /communities/:id/leave', () => {
  it('leaves and decrements memberCount', async () => {
    const { user: owner } = await createUser();
    const { user, auth } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, user);
    const res = await api().delete(`/api/v1/communities/${c._id}/leave`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ memberCount: 1 });
    expect(await Membership.countDocuments({ user: user._id, community: c._id })).toBe(0);
  });

  it('cancels a pending request without touching memberCount', async () => {
    const { user: owner } = await createUser();
    const { user, auth } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    await addMember(c, user, { status: 'pending' });
    const res = await api().delete(`/api/v1/communities/${c._id}/leave`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.memberCount).toBe(1);
    expect(await Membership.countDocuments({ user: user._id, community: c._id })).toBe(0);
  });

  it('blocks the only admin from leaving', async () => {
    const { auth, user: owner } = await createUser();
    const c = await createCommunity(owner);
    const res = await api().delete(`/api/v1/communities/${c._id}/leave`).set(auth);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Promote another admin before leaving');
  });

  it('lets an admin leave when another admin exists', async () => {
    const { auth, user: owner } = await createUser();
    const { user: other } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, other, { role: 'admin' });
    const res = await api().delete(`/api/v1/communities/${c._id}/leave`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.memberCount).toBe(1);
  });

  it('returns 404 when not a member and keeps bans in place', async () => {
    const { user: owner } = await createUser();
    const { auth } = await createUser();
    const { user: banned, auth: bannedAuth } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, banned, { status: 'banned' });
    expect((await api().delete(`/api/v1/communities/${c._id}/leave`).set(auth)).status).toBe(404);
    expect((await api().delete(`/api/v1/communities/${c._id}/leave`).set(bannedAuth)).status).toBe(404);
    expect(await Membership.countDocuments({ user: banned._id, community: c._id, status: 'banned' })).toBe(1);
  });

  it('never lets memberCount go negative', async () => {
    const { user: owner } = await createUser();
    const { user, auth } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, user);
    await Community.updateOne({ _id: c._id }, { memberCount: 0 });
    const res = await api().delete(`/api/v1/communities/${c._id}/leave`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.memberCount).toBe(0);
    expect(await countOf(c)).toBe(0);
  });
});

describe('GET /communities/:id/members', () => {
  it('lists approved members sorted admins, moderators, then members by joinedAt', async () => {
    const { user: owner, auth } = await createUser({ name: 'Zed Admin' });
    const c = await createCommunity(owner);
    const { user: m1 } = await createUser({ name: 'Member One' });
    const { user: mod } = await createUser({ name: 'Mod Person' });
    const { user: m2 } = await createUser({ name: 'Member Two' });
    const { user: admin2 } = await createUser({ name: 'Second Admin' });
    const { user: pend } = await createUser({ name: 'Pending Person' });
    await addMember(c, m1);
    await new Promise((r) => setTimeout(r, 5));
    await addMember(c, mod, { role: 'moderator' });
    await new Promise((r) => setTimeout(r, 5));
    await addMember(c, m2);
    await new Promise((r) => setTimeout(r, 5));
    await addMember(c, admin2, { role: 'admin' });
    await addMember(c, pend, { status: 'pending' });

    const res = await api().get(`/api/v1/communities/${c._id}/members`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.map((m) => m.user.name)).toEqual(['Zed Admin', 'Second Admin', 'Mod Person', 'Member One', 'Member Two']);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 20, total: 5 });
    const first = res.body.data[0];
    expect(Object.keys(first).sort()).toEqual(['_id', 'joinedAt', 'requestedAt', 'role', 'status', 'user']);
    expect(first.user.passwordHash).toBeUndefined();
    expect(first.user.email).toBeUndefined();

    const byRole = await api().get(`/api/v1/communities/${c._id}/members?role=member`).set(auth);
    expect(byRole.body.data.map((m) => m.user.name)).toEqual(['Member One', 'Member Two']);

    const searched = await api().get(`/api/v1/communities/${c._id}/members?search=member%20t`).set(auth);
    expect(searched.body.data.map((m) => m.user.name)).toEqual(['Member Two']);

    const paged = await api().get(`/api/v1/communities/${c._id}/members?limit=2&page=2`).set(auth);
    expect(paged.body.data.map((m) => m.user.name)).toEqual(['Mod Person', 'Member One']);
    expect(paged.body.meta.hasMore).toBe(true);

    const pending = await api().get(`/api/v1/communities/${c._id}/members?status=pending`).set(auth);
    expect(pending.body.data.map((m) => m.user.name)).toEqual(['Pending Person']);
  });

  it('allows any logged-in user to see approved members of a public community', async () => {
    const { user: owner } = await createUser();
    const { auth } = await createUser();
    const c = await createCommunity(owner);
    expect((await api().get(`/api/v1/communities/${c._id}/members`).set(auth)).status).toBe(200);
    expect((await api().get(`/api/v1/communities/${c._id}/members`)).status).toBe(401);
  });

  it('restricts pending/banned lists to moderators', async () => {
    const { user: owner } = await createUser();
    const { user: member, auth } = await createUser();
    const { user: mod, auth: modAuth } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, member);
    await addMember(c, mod, { role: 'moderator' });
    expect((await api().get(`/api/v1/communities/${c._id}/members?status=pending`).set(auth)).status).toBe(403);
    expect((await api().get(`/api/v1/communities/${c._id}/members?status=banned`).set(auth)).status).toBe(403);
    expect((await api().get(`/api/v1/communities/${c._id}/members?status=banned`).set(modAuth)).status).toBe(200);
  });

  it('hides approval_required member lists from non-members and validates queries', async () => {
    const { user: owner, auth: ownerAuth } = await createUser();
    const { auth } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    expect((await api().get(`/api/v1/communities/${c._id}/members`).set(auth)).status).toBe(403);
    expect((await api().get(`/api/v1/communities/${c._id}/members?status=rejected`).set(ownerAuth)).status).toBe(400);
    expect((await api().get('/api/v1/communities/nope/members').set(ownerAuth)).status).toBe(400);
  });
});

describe('PATCH /communities/:id/members/:userId', () => {
  it('approves a pending request, bumps memberCount and notifies', async () => {
    const { user: owner, auth } = await createUser();
    const { user } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    await addMember(c, user, { status: 'pending' });
    const res = await patch(c, user._id, auth, { action: 'approve' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ role: 'member', status: 'approved' });
    expect(res.body.data.user.name).toBe(user.name);
    expect(res.body.data.joinedAt).toBeTruthy();
    expect(await countOf(c)).toBe(2);
    const n = await Notification.findOne({ recipient: user._id, type: 'join_approved' }).lean();
    expect(n.link).toBe(`/c/${c.slug}`);

    const again = await patch(c, user._id, auth, { action: 'approve' });
    expect(again.status).toBe(400);
    expect(await countOf(c)).toBe(2);
  });

  it('rejects a pending request and notifies with /explore link', async () => {
    const { user: owner, auth } = await createUser();
    const { user } = await createUser();
    const c = await createCommunity(owner, { privacy: 'approval_required' });
    await addMember(c, user, { status: 'pending' });
    const res = await patch(c, user._id, auth, { action: 'reject' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('rejected');
    const n = await Notification.findOne({ recipient: user._id, type: 'join_rejected' }).lean();
    expect(n.link).toBe('/explore');
    expect((await patch(c, user._id, auth, { action: 'reject' })).status).toBe(400);
  });

  it('bans approved members (decrementing) and pending users, and unban deletes the record', async () => {
    const { user: owner, auth } = await createUser();
    const { user: member, auth: memberAuth } = await createUser();
    const { user: pend } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, member);
    await addMember(c, pend, { status: 'pending' });
    expect(await countOf(c)).toBe(2);

    let res = await patch(c, member._id, auth, { action: 'ban' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('banned');
    expect(await countOf(c)).toBe(1);

    res = await patch(c, pend._id, auth, { action: 'ban' });
    expect(res.status).toBe(200);
    expect(await countOf(c)).toBe(1);

    expect((await patch(c, member._id, auth, { action: 'ban' })).status).toBe(400);
    expect((await api().post(`/api/v1/communities/${c._id}/join`).set(memberAuth)).status).toBe(403);

    res = await patch(c, member._id, auth, { action: 'unban' });
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    expect(await Membership.countDocuments({ user: member._id, community: c._id })).toBe(0);
    expect((await api().post(`/api/v1/communities/${c._id}/join`).set(memberAuth)).status).toBe(200);
    expect((await patch(c, member._id, auth, { action: 'unban' })).status).toBe(400);
  });

  it('removes approved members only', async () => {
    const { user: owner, auth } = await createUser();
    const { user: member } = await createUser();
    const { user: pend } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, member);
    await addMember(c, pend, { status: 'pending' });
    expect((await patch(c, pend._id, auth, { action: 'remove' })).status).toBe(400);
    const res = await patch(c, member._id, auth, { action: 'remove' });
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    expect(await countOf(c)).toBe(1);
  });

  it('lets an admin change roles and notifies', async () => {
    const { user: owner, auth } = await createUser();
    const { user: member } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, member);
    const res = await patch(c, member._id, auth, { action: 'set_role', role: 'moderator' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('moderator');
    const n = await Notification.findOne({ recipient: member._id, type: 'role_changed' }).lean();
    expect(n.link).toBe(`/c/${c.slug}`);
    expect(n.message).toContain('moderator');
    expect((await patch(c, member._id, auth, { action: 'set_role' })).status).toBe(400);
  });

  it('restricts moderators to plain members and forbids set_role', async () => {
    const { user: owner } = await createUser();
    const { user: mod, auth: modAuth } = await createUser();
    const { user: mod2 } = await createUser();
    const { user: member } = await createUser();
    const { user: pend } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, mod, { role: 'moderator' });
    await addMember(c, mod2, { role: 'moderator' });
    await addMember(c, member);
    await addMember(c, pend, { status: 'pending' });

    expect((await patch(c, member._id, modAuth, { action: 'set_role', role: 'moderator' })).status).toBe(403);
    expect((await patch(c, mod2._id, modAuth, { action: 'remove' })).status).toBe(403);
    expect((await patch(c, owner._id, modAuth, { action: 'ban' })).status).toBe(403);
    expect((await patch(c, pend._id, modAuth, { action: 'approve' })).status).toBe(200);
    expect((await patch(c, member._id, modAuth, { action: 'remove' })).status).toBe(200);
  });

  it('forbids plain members, guests and acting on yourself', async () => {
    const { user: owner, auth: ownerAuth } = await createUser();
    const { user: member, auth } = await createUser();
    const { user: other } = await createUser();
    const c = await createCommunity(owner);
    await addMember(c, member);
    await addMember(c, other);
    expect((await api().patch(`/api/v1/communities/${c._id}/members/${other._id}`).send({ action: 'remove' })).status).toBe(401);
    expect((await patch(c, other._id, auth, { action: 'remove' })).status).toBe(403);
    expect((await patch(c, owner._id, ownerAuth, { action: 'remove' })).status).toBe(400);
  });

  it('protects the last admin from demotion, removal and bans', async () => {
    const { user: owner } = await createUser();
    const { auth: platformAuth } = await createAdmin();
    const c = await createCommunity(owner);
    expect((await patch(c, owner._id, platformAuth, { action: 'set_role', role: 'member' })).status).toBe(400);
    expect((await patch(c, owner._id, platformAuth, { action: 'remove' })).status).toBe(400);
    expect((await patch(c, owner._id, platformAuth, { action: 'ban' })).status).toBe(400);

    const { user: second } = await createUser();
    await addMember(c, second);
    expect((await patch(c, second._id, platformAuth, { action: 'set_role', role: 'admin' })).status).toBe(200);
    const demote = await patch(c, owner._id, platformAuth, { action: 'set_role', role: 'moderator' });
    expect(demote.status).toBe(200);
    expect(demote.body.data.role).toBe('moderator');
  });

  it('notifies members who are removed or banned', async () => {
    const { user: owner, auth } = await createUser();
    const { user: removed } = await createUser();
    const { user: banned } = await createUser();
    const { user: bannedRequest } = await createUser();
    const c = await createCommunity(owner, { name: 'Notice Village' });
    await addMember(c, removed);
    await addMember(c, banned);
    await addMember(c, bannedRequest, { status: 'pending' });

    expect((await patch(c, removed._id, auth, { action: 'remove' })).status).toBe(200);
    expect((await patch(c, banned._id, auth, { action: 'ban' })).status).toBe(200);
    expect((await patch(c, bannedRequest._id, auth, { action: 'ban' })).status).toBe(200);

    const noteFor = (u) => Notification.findOne({ recipient: u._id, type: 'membership_removed' }).lean();
    const [n1, n2, n3] = await Promise.all([noteFor(removed), noteFor(banned), noteFor(bannedRequest)]);
    expect(n1).toMatchObject({ message: 'You were removed from Notice Village', link: '/explore', refModel: 'Community' });
    expect(String(n1.refId)).toBe(String(c._id));
    expect(String(n1.actor)).toBe(String(owner._id));
    expect(n2.message).toBe('You were removed from Notice Village and can no longer rejoin it');
    expect(n3.message).toBe('Your request to join Notice Village was declined and you can no longer join it');

    // Unbanning sends nothing new
    expect((await patch(c, banned._id, auth, { action: 'unban' })).status).toBe(200);
    expect(await Notification.countDocuments({ recipient: banned._id })).toBe(1);
  });

  it('protects the founding admin from other community admins', async () => {
    const { user: founder, auth: founderAuth } = await createUser();
    const { user: second, auth: secondAuth } = await createUser();
    const { auth: platformAuth } = await createAdmin();
    const c = await createCommunity(founder);
    await addMember(c, second, { role: 'admin' });

    for (const body of [{ action: 'set_role', role: 'member' }, { action: 'set_role', role: 'moderator' }, { action: 'remove' }, { action: 'ban' }]) {
      // eslint-disable-next-line no-await-in-loop
      const res = await patch(c, founder._id, secondAuth, body);
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('The founding admin cannot be changed');
    }
    const m = await Membership.findOne({ community: c._id, user: founder._id }).lean();
    expect(m).toMatchObject({ role: 'admin', status: 'approved' });

    // The founder can still manage the second admin, and a platform admin can still step in
    expect((await patch(c, second._id, founderAuth, { action: 'set_role', role: 'moderator' })).status).toBe(200);
    expect((await patch(c, second._id, founderAuth, { action: 'set_role', role: 'admin' })).status).toBe(200);
    const demote = await patch(c, founder._id, platformAuth, { action: 'set_role', role: 'moderator' });
    expect(demote.status).toBe(200);
    // Restoring the founder to admin is allowed
    expect((await patch(c, founder._id, secondAuth, { action: 'set_role', role: 'admin' })).status).toBe(200);

    // The community payload carries createdBy so the UI can hide these actions
    const page = await api().get(`/api/v1/communities/${c.slug}`).set(secondAuth);
    expect(page.body.data.community.createdBy._id).toBe(String(founder._id));
  });

  it('returns 404 for unknown targets and 400 for bad input', async () => {
    const { user: owner, auth } = await createUser();
    const { user: stranger } = await createUser();
    const c = await createCommunity(owner);
    expect((await patch(c, stranger._id, auth, { action: 'approve' })).status).toBe(404);
    expect((await patch(c, stranger._id, auth, { action: 'explode' })).status).toBe(400);
    expect((await api().patch(`/api/v1/communities/${c._id}/members/bad`).set(auth).send({ action: 'approve' })).status).toBe(400);
    expect((await api().patch(`/api/v1/communities/507f1f77bcf86cd799439011/members/${stranger._id}`).set(auth).send({ action: 'approve' })).status).toBe(404);
  });
});

describe('POST /communities/:id/members/bulk', () => {
  const bulk = (c, auth, body) => api().post(`/api/v1/communities/${c._id}/members/bulk`).set(auth).send(body);

  async function withRequests(owner, n, overrides = {}) {
    const c = await createCommunity(owner, { privacy: 'approval_required', ...overrides });
    const people = [];
    for (let i = 0; i < n; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const p = await createUser();
      // eslint-disable-next-line no-await-in-loop
      await addMember(c, p.user, { status: 'pending' });
      people.push(p);
    }
    return { c, people };
  }

  it('approves every pending request (beyond one page), updates memberCount and notifies each person', async () => {
    const { user: owner } = await createUser();
    const { user: mod, auth: modAuth } = await createUser();
    const { c, people } = await withRequests(owner, 23, { name: 'Bulk Town' });
    await addMember(c, mod, { role: 'moderator' });
    const { user: banned } = await createUser();
    await addMember(c, banned, { status: 'banned' });
    expect(await countOf(c)).toBe(2);

    const res = await bulk(c, modAuth, { action: 'approve' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ action: 'approve', updated: 23 });
    expect(await countOf(c)).toBe(25);
    expect(await Membership.countDocuments({ community: c._id, status: 'pending' })).toBe(0);
    expect(await Membership.countDocuments({ community: c._id, status: 'approved', joinedAt: { $ne: null } })).toBe(25);
    expect((await Membership.findOne({ community: c._id, user: banned._id }).lean()).status).toBe('banned');

    const notes = await Notification.find({ type: 'join_approved', refId: c._id }).lean();
    expect(notes.map((n) => String(n.recipient)).sort()).toEqual(people.map((p) => String(p.user._id)).sort());
    expect(notes[0]).toMatchObject({ link: `/c/${c.slug}`, message: 'Your request to join Bulk Town was approved. Welcome aboard!' });

    // Nothing left to do
    const again = await bulk(c, modAuth, { action: 'approve' });
    expect(again.body.data).toEqual({ action: 'approve', updated: 0 });
    expect(await countOf(c)).toBe(25);
  });

  it('declines every pending request without touching memberCount', async () => {
    const { user: owner, auth } = await createUser();
    const { c, people } = await withRequests(owner, 3);
    const res = await bulk(c, auth, { action: 'reject' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ action: 'reject', updated: 3 });
    expect(await countOf(c)).toBe(1);
    expect(await Membership.countDocuments({ community: c._id, status: 'rejected' })).toBe(3);
    const notes = await Notification.find({ type: 'join_rejected', refId: c._id }).lean();
    expect(notes).toHaveLength(3);
    expect(notes.every((n) => n.link === '/explore')).toBe(true);

    // A declined person can ask again
    const rejoin = await api().post(`/api/v1/communities/${c._id}/join`).set(people[0].auth);
    expect(rejoin.status).toBe(200);
    expect(rejoin.body.data.membership.status).toBe('pending');
  });

  it('is limited to moderators and admins of the community and validates input', async () => {
    const { user: owner, auth: ownerAuth } = await createUser();
    const { user: member, auth: memberAuth } = await createUser();
    const { auth: outsiderAuth } = await createUser();
    const { auth: platformAuth } = await createAdmin();
    const { c } = await withRequests(owner, 2);
    await addMember(c, member);

    expect((await api().post(`/api/v1/communities/${c._id}/members/bulk`).send({ action: 'approve' })).status).toBe(401);
    expect((await bulk(c, memberAuth, { action: 'approve' })).status).toBe(403);
    expect((await bulk(c, outsiderAuth, { action: 'reject' })).status).toBe(403);
    expect(await Membership.countDocuments({ community: c._id, status: 'pending' })).toBe(2);

    const bad = await bulk(c, ownerAuth, { action: 'ban' });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('Choose approve or reject');
    expect((await bulk(c, ownerAuth, {})).status).toBe(400);
    expect((await api().post('/api/v1/communities/nope/members/bulk').set(ownerAuth).send({ action: 'approve' })).status).toBe(400);
    expect((await api().post('/api/v1/communities/507f1f77bcf86cd799439011/members/bulk').set(ownerAuth).send({ action: 'approve' })).status).toBe(404);

    const res = await bulk(c, platformAuth, { action: 'approve' });
    expect(res.body.data.updated).toBe(2);
  });
});

describe('notify message length', () => {
  it('shortens long messages with an ellipsis instead of cutting them off', async () => {
    expect(fitMessage('short')).toBe('short');
    expect(fitMessage('x'.repeat(300))).toBe('x'.repeat(300));
    const long = `Your community was not approved. Reason: ${'word '.repeat(100)}`;
    const { user } = await createUser();
    await notify({ recipients: user._id, type: 'community_rejected', message: long });
    const note = await Notification.findOne({ recipient: user._id, type: 'community_rejected' }).lean();
    expect(note.message.length).toBeLessThanOrEqual(300);
    expect(note.message.endsWith('...')).toBe(true);
    expect(note.message.startsWith('Your community was not approved. Reason: word')).toBe(true);
  });
});
