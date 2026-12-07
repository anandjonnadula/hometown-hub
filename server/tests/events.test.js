import { describe, it, expect, beforeAll } from 'vitest';
import { api, setupDB, createUser, createAdmin, createCommunity, addMember } from './helpers.js';
import { Event, Notification, Community } from '../src/models/index.js';
import { markEndedEventsCompleted } from '../src/models/Event.js';

setupDB();

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const inFuture = (ms = DAY) => new Date(Date.now() + ms).toISOString();
const inPast = (ms = DAY) => new Date(Date.now() - ms).toISOString();

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const validBody = (overrides = {}) => ({
  title: 'Village Sankranti Meetup',
  description: 'Kites, food and music',
  venue: 'Temple grounds',
  startDateTime: inFuture(2 * DAY),
  endDateTime: inFuture(2 * DAY + 3 * HOUR),
  ...overrides,
});

/** Creates an event straight in the DB (allows past dates). */
async function makeEvent(community, creator, overrides = {}) {
  return Event.create({
    community: community._id,
    createdBy: creator._id,
    title: overrides.title || 'Direct Event',
    venue: 'Hall',
    startDateTime: overrides.startDateTime || new Date(Date.now() + DAY),
    endDateTime: overrides.endDateTime,
    capacity: overrides.capacity ?? 0,
    attendees: overrides.attendees || [creator._id],
    attendeeCount: overrides.attendees ? overrides.attendees.length : 1,
    status: overrides.status || 'upcoming',
  });
}

describe('events', () => {
  let owner;
  let member;
  let member2;
  let outsider;
  let moderator;
  let community;

  beforeAll(async () => {
    owner = await createUser({ name: 'Ravi Owner' });
    member = await createUser({ name: 'Meena Member' });
    member2 = await createUser({ name: 'Kiran Member' });
    outsider = await createUser({ name: 'Out Sider' });
    moderator = await createUser({ name: 'Mod Erator' });
    community = await createCommunity(owner.user, { name: 'Guntur Friends' });
    await addMember(community, member.user);
    await addMember(community, member2.user);
    await addMember(community, moderator.user, { role: 'moderator' });
  });

  describe('POST /communities/:id/events', () => {
    it('creates an event, auto-attends the creator and notifies members (not the creator)', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ capacity: 50 }));
      expect(res.status).toBe(201);
      const ev = res.body.data;
      expect(ev.title).toBe('Village Sankranti Meetup');
      expect(ev.attendeeCount).toBe(1);
      expect(ev.isAttending).toBe(true);
      expect(ev.isFull).toBe(false);
      expect(ev.isPast).toBe(false);
      expect(ev.status).toBe('upcoming');
      expect(ev.capacity).toBe(50);
      expect(ev.community.name).toBe('Guntur Friends');
      expect(ev.community.slug).toBe(community.slug);
      expect(ev.createdBy.name).toBe('Meena Member');
      expect(ev.createdBy.passwordHash).toBeUndefined();
      expect(ev.attendees).toBeUndefined();
      expect(ev.__v).toBeUndefined();
      expect(ev.attendeesPreview).toHaveLength(1);
      expect(ev.permissions.canEdit).toBe(true);

      const notes = await Notification.find({ refId: ev._id }).lean();
      const recipients = notes.map((n) => String(n.recipient)).sort();
      expect(recipients).toEqual([String(owner.user._id), String(member2.user._id), String(moderator.user._id)].sort());
      expect(notes[0].type).toBe('new_event');
      expect(notes[0].message).toBe('Meena Member created an event in Guntur Friends: Village Sankranti Meetup');
      expect(notes[0].link).toBe(`/events/${ev._id}`);
      expect(notes.some((n) => String(n.recipient) === String(member.user._id))).toBe(false);
      expect(notes.some((n) => String(n.recipient) === String(outsider.user._id))).toBe(false);
    });

    it('accepts multipart with a cover image and string fields', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .field('title', 'Online Alumni Call')
        .field('isOnline', 'true')
        .field('meetingLink', 'https://meet.example.com/abc')
        .field('startDateTime', inFuture(3 * DAY))
        .field('endDateTime', '')
        .field('capacity', '10')
        .attach('cover', PNG, 'x.png');
      expect(res.status).toBe(201);
      expect(res.body.data.isOnline).toBe(true);
      expect(res.body.data.capacity).toBe(10);
      expect(res.body.data.coverImageUrl).toMatch(/\/uploads\/events\/.+\.png$/);
      expect(res.body.data.endDateTime).toBeUndefined();
    });

    it('rejects a start time in the past', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ startDateTime: inPast(HOUR), endDateTime: undefined }));
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Pick a start time in the future');
      expect(res.body.errors[0].field).toBe('startDateTime');
    });

    it('rejects an end time before the start', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ startDateTime: inFuture(2 * DAY), endDateTime: inFuture(DAY) }));
      expect(res.status).toBe(400);
      expect(res.body.errors[0].field).toBe('endDateTime');
    });

    it('requires a venue unless online', async () => {
      const res = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ venue: '' }));
      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Add a venue or mark the event as online');
    });

    it('requires an http(s) meeting link when online', async () => {
      const missing = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ venue: '', isOnline: true }));
      expect(missing.status).toBe(400);
      expect(missing.body.errors[0].field).toBe('meetingLink');

      const bad = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ venue: '', isOnline: true, meetingLink: 'ftp://nope' }));
      expect(bad.status).toBe(400);
      expect(bad.body.errors[0].field).toBe('meetingLink');
    });

    it('validates title, dates and capacity', async () => {
      const short = await api().post(`/api/v1/communities/${community._id}/events`).set(member.auth).send(validBody({ title: 'ab' }));
      expect(short.status).toBe(400);
      expect(short.body.errors[0].field).toBe('title');

      const noStart = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ startDateTime: undefined, endDateTime: undefined }));
      expect(noStart.status).toBe(400);
      expect(noStart.body.errors[0].field).toBe('startDateTime');

      const badDate = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ startDateTime: 'not-a-date' }));
      expect(badDate.status).toBe(400);

      const cap = await api().post(`/api/v1/communities/${community._id}/events`).set(member.auth).send(validBody({ capacity: -1 }));
      expect(cap.status).toBe(400);
      expect(cap.body.errors[0].field).toBe('capacity');

      const cap2 = await api().post(`/api/v1/communities/${community._id}/events`).set(member.auth).send(validBody({ capacity: 2.5 }));
      expect(cap2.status).toBe(400);
    });

    it('requires login and approved membership', async () => {
      const anon = await api().post(`/api/v1/communities/${community._id}/events`).send(validBody());
      expect(anon.status).toBe(401);

      const res = await api().post(`/api/v1/communities/${community._id}/events`).set(outsider.auth).send(validBody());
      expect(res.status).toBe(403);

      const pendingUser = await createUser();
      await addMember(community, pendingUser.user, { status: 'pending' });
      const pending = await api().post(`/api/v1/communities/${community._id}/events`).set(pendingUser.auth).send(validBody());
      expect(pending.status).toBe(403);
    });

    it('returns 400 for a bad community id and 404 for a missing one', async () => {
      const bad = await api().post('/api/v1/communities/not-an-id/events').set(member.auth).send(validBody());
      expect(bad.status).toBe(400);
      const missing = await api().post('/api/v1/communities/64b7f0f0f0f0f0f0f0f0f0f0/events').set(member.auth).send(validBody());
      expect(missing.status).toBe(404);
    });
  });

  describe('listing', () => {
    let listCommunity;

    beforeAll(async () => {
      listCommunity = await createCommunity(owner.user, { name: 'Listing Town' });
      await addMember(listCommunity, member.user);
      await makeEvent(listCommunity, owner.user, { title: 'Past One', startDateTime: new Date(Date.now() - 2 * DAY) });
      await makeEvent(listCommunity, owner.user, { title: 'Later', startDateTime: new Date(Date.now() + 5 * DAY) });
      await makeEvent(listCommunity, owner.user, { title: 'Soon', startDateTime: new Date(Date.now() + HOUR) });
      await makeEvent(listCommunity, owner.user, {
        title: 'Ongoing',
        startDateTime: new Date(Date.now() - HOUR),
        endDateTime: new Date(Date.now() + HOUR),
      });
      await makeEvent(listCommunity, owner.user, {
        title: 'Cancelled',
        startDateTime: new Date(Date.now() + 2 * DAY),
        status: 'cancelled',
      });
      await makeEvent(listCommunity, owner.user, {
        title: 'Completed',
        startDateTime: new Date(Date.now() + 3 * DAY),
        status: 'completed',
      });
    });

    it('lists upcoming events (default) sorted by start ascending, without cancelled or completed ones', async () => {
      const res = await api().get(`/api/v1/communities/${listCommunity._id}/events`).set(member.auth);
      expect(res.status).toBe(200);
      const titles = res.body.data.map((e) => e.title);
      expect(titles).toEqual(['Ongoing', 'Soon', 'Later']);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10, total: 3, totalPages: 1, hasMore: false });
      expect(res.body.data.every((e) => e.status === 'upcoming')).toBe(true);
      expect(res.body.data[0].attendees).toBeUndefined();
      expect(res.body.data[0].isAttending).toBe(false);
    });

    it('lists past events (ended, cancelled or completed) sorted by start descending', async () => {
      const res = await api().get(`/api/v1/communities/${listCommunity._id}/events?when=past`).set(member.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.map((e) => e.title)).toEqual(['Completed', 'Cancelled', 'Past One']);
      expect(res.body.meta.total).toBe(3);
      const pastOne = res.body.data.find((e) => e.title === 'Past One');
      expect(pastOne.isPast).toBe(true);
      expect(pastOne.status).toBe('completed');
      expect(res.body.data.find((e) => e.title === 'Cancelled').status).toBe('cancelled');
    });

    it('accepts the upcoming=true|false form from the brief as an alias for when', async () => {
      const up = await api().get(`/api/v1/communities/${listCommunity._id}/events?upcoming=true`).set(member.auth);
      expect(up.status).toBe(200);
      expect(up.body.data.map((e) => e.title)).toEqual(['Ongoing', 'Soon', 'Later']);
      const past = await api().get(`/api/v1/communities/${listCommunity._id}/events?upcoming=false`).set(member.auth);
      expect(past.status).toBe(200);
      expect(past.body.data.map((e) => e.title)).toEqual(['Completed', 'Cancelled', 'Past One']);
      expect(past.body.meta.total).toBe(3);
      // when wins when both are sent
      const both = await api().get(`/api/v1/communities/${listCommunity._id}/events?upcoming=false&when=all`).set(member.auth);
      expect(both.body.meta.total).toBe(6);
    });

    it('going=true only lists events the caller attends', async () => {
      const goingCommunity = await createCommunity(owner.user, { name: 'Going Town' });
      await addMember(goingCommunity, member2.user);
      await makeEvent(goingCommunity, owner.user, { title: 'Attending Soon', attendees: [owner.user._id, member2.user._id] });
      await makeEvent(goingCommunity, owner.user, { title: 'Not Attending' });
      await makeEvent(goingCommunity, owner.user, {
        title: 'Attended Before',
        startDateTime: new Date(Date.now() - 3 * DAY),
        attendees: [owner.user._id, member2.user._id],
      });

      const inCommunity = await api().get(`/api/v1/communities/${goingCommunity._id}/events?going=true`).set(member2.auth);
      expect(inCommunity.status).toBe(200);
      expect(inCommunity.body.data.map((e) => e.title)).toEqual(['Attending Soon']);
      expect(inCommunity.body.meta.total).toBe(1);
      expect(inCommunity.body.data[0].isAttending).toBe(true);

      const pastGoing = await api().get('/api/v1/events?going=true&when=past').set(member2.auth);
      const pastTitles = pastGoing.body.data.map((e) => e.title);
      expect(pastTitles).toContain('Attended Before');
      expect(pastTitles).not.toContain('Attending Soon');
      expect(pastTitles).not.toContain('Not Attending');

      const mine = await api().get('/api/v1/events?going=true').set(member2.auth);
      const titles = mine.body.data.map((e) => e.title);
      expect(titles).toContain('Attending Soon');
      expect(titles).not.toContain('Not Attending');
      expect(mine.body.data.every((e) => e.isAttending)).toBe(true);
      expect(mine.body.meta.total).toBe(titles.length);

      const all = await api().get('/api/v1/events?going=false').set(member2.auth);
      expect(all.body.data.map((e) => e.title)).toContain('Not Attending');
    });

    it('lists all events and paginates', async () => {
      const res = await api().get(`/api/v1/communities/${listCommunity._id}/events?when=all&limit=2&page=2`).set(member.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta).toMatchObject({ page: 2, limit: 2, total: 6, totalPages: 3, hasMore: true });
    });

    it('rejects a bad when value', async () => {
      const res = await api().get(`/api/v1/communities/${listCommunity._id}/events?when=soon`).set(member.auth);
      expect(res.status).toBe(400);
    });

    it('hides events of approval_required communities from non-members', async () => {
      const privateCommunity = await createCommunity(owner.user, { privacy: 'approval_required' });
      await makeEvent(privateCommunity, owner.user);
      const res = await api().get(`/api/v1/communities/${privateCommunity._id}/events`).set(outsider.auth);
      expect(res.status).toBe(403);
      const anon = await api().get(`/api/v1/communities/${privateCommunity._id}/events`);
      expect(anon.status).toBe(401);
    });

    it('lets any logged-in user see events of a public community', async () => {
      const res = await api().get(`/api/v1/communities/${listCommunity._id}/events`).set(outsider.auth);
      expect(res.status).toBe(200);
    });

    it('GET /events returns events from my approved communities only', async () => {
      const otherCommunity = await createCommunity(outsider.user, { name: 'Elsewhere' });
      await makeEvent(otherCommunity, outsider.user, { title: 'Not Mine' });
      const pendingCommunity = await createCommunity(outsider.user, { name: 'Pending Place' });
      await addMember(pendingCommunity, member.user, { status: 'pending' });
      await makeEvent(pendingCommunity, outsider.user, { title: 'Pending Event' });

      const res = await api().get('/api/v1/events').set(member.auth);
      expect(res.status).toBe(200);
      const titles = res.body.data.map((e) => e.title);
      expect(titles).toContain('Soon');
      expect(titles).toContain('Village Sankranti Meetup');
      expect(titles).not.toContain('Not Mine');
      expect(titles).not.toContain('Pending Event');
      expect(titles).not.toContain('Past One');
      // sorted by start ascending
      const starts = res.body.data.map((e) => new Date(e.startDateTime).getTime());
      expect([...starts].sort((a, b) => a - b)).toEqual(starts);

      const past = await api().get('/api/v1/events?when=past').set(member.auth);
      expect(past.body.data.map((e) => e.title)).toContain('Past One');
      expect(past.body.data.map((e) => e.title)).not.toContain('Soon');
    });

    it('GET /events requires login', async () => {
      const res = await api().get('/api/v1/events');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /events/:id', () => {
    it('returns detail with attendeesPreview and permissions', async () => {
      const ev = await makeEvent(community, member.user, { attendees: [member.user._id, member2.user._id] });
      const res = await api().get(`/api/v1/events/${ev._id}`).set(member2.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.isAttending).toBe(true);
      expect(res.body.data.attendeeCount).toBe(2);
      expect(res.body.data.attendeesPreview.map((u) => u.name)).toEqual(['Meena Member', 'Kiran Member']);
      expect(res.body.data.attendeesPreview[0].email).toBeUndefined();
      expect(res.body.data.permissions.canEdit).toBe(false);

      const asCreator = await api().get(`/api/v1/events/${ev._id}`).set(member.auth);
      expect(asCreator.body.data.permissions.canEdit).toBe(true);
      const asMod = await api().get(`/api/v1/events/${ev._id}`).set(moderator.auth);
      expect(asMod.body.data.permissions.canEdit).toBe(true);
      const admin = await createAdmin();
      const asAdmin = await api().get(`/api/v1/events/${ev._id}`).set(admin.auth);
      expect(asAdmin.body.data.permissions.canEdit).toBe(true);
    });

    it('returns 404 / 400 / 403 appropriately', async () => {
      const missing = await api().get('/api/v1/events/64b7f0f0f0f0f0f0f0f0f0f0').set(member.auth);
      expect(missing.status).toBe(404);
      const bad = await api().get('/api/v1/events/xyz').set(member.auth);
      expect(bad.status).toBe(400);

      const privateCommunity = await createCommunity(owner.user, { privacy: 'approval_required' });
      const ev = await makeEvent(privateCommunity, owner.user);
      const forbidden = await api().get(`/api/v1/events/${ev._id}`).set(outsider.auth);
      expect(forbidden.status).toBe(403);
    });
  });

  describe('PUT /events/:id', () => {
    it('lets the creator update fields and re-validates combined values', async () => {
      const ev = await makeEvent(community, member.user);
      const res = await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ title: 'Renamed Event', capacity: 20 });
      expect(res.status).toBe(200);
      expect(res.body.data.title).toBe('Renamed Event');
      expect(res.body.data.capacity).toBe(20);

      // switching to online without a link fails
      const online = await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ isOnline: true });
      expect(online.status).toBe(400);
      expect(online.body.errors[0].field).toBe('meetingLink');

      // end before existing start fails
      const end = await api()
        .put(`/api/v1/events/${ev._id}`)
        .set(member.auth)
        .send({ endDateTime: new Date(ev.startDateTime.getTime() - HOUR).toISOString() });
      expect(end.status).toBe(400);
      expect(end.body.errors[0].field).toBe('endDateTime');

      // clearing the venue on an in-person event fails
      const venue = await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ venue: '' });
      expect(venue.status).toBe(400);
    });

    it('allows editing an event whose start is past when the start is unchanged', async () => {
      const start = new Date(Date.now() - HOUR);
      const ev = await makeEvent(community, member.user, { startDateTime: start, endDateTime: new Date(Date.now() + HOUR) });
      const same = await api()
        .put(`/api/v1/events/${ev._id}`)
        .set(member.auth)
        .send({ description: 'Running late', startDateTime: start.toISOString() });
      expect(same.status).toBe(200);
      expect(same.body.data.description).toBe('Running late');

      const moved = await api()
        .put(`/api/v1/events/${ev._id}`)
        .set(member.auth)
        .send({ startDateTime: new Date(Date.now() - 2 * HOUR).toISOString() });
      expect(moved.status).toBe(400);
      expect(moved.body.message).toBe('Pick a start time in the future');
    });

    it('can clear the end time and replace the cover via multipart', async () => {
      const ev = await makeEvent(community, member.user, { endDateTime: new Date(Date.now() + 2 * DAY) });
      const res = await api()
        .put(`/api/v1/events/${ev._id}`)
        .set(member.auth)
        .field('endDateTime', '')
        .attach('cover', PNG, 'cover.png');
      expect(res.status).toBe(200);
      expect(res.body.data.endDateTime).toBeUndefined();
      expect(res.body.data.coverImageUrl).toMatch(/\/uploads\/events\//);

      const removed = await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ removeCover: true });
      expect(removed.body.data.coverImageUrl).toBe('');
    });

    it('does not allow capacity below the current attendee count', async () => {
      const ev = await makeEvent(community, member.user, { attendees: [member.user._id, member2.user._id] });
      const res = await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ capacity: 1 });
      expect(res.status).toBe(400);
      expect(res.body.errors[0].field).toBe('capacity');
    });

    it('lets a moderator edit and cancel via status, notifying attendees', async () => {
      const ev = await makeEvent(community, member.user, { attendees: [member.user._id, member2.user._id] });
      const res = await api().put(`/api/v1/events/${ev._id}`).set(moderator.auth).send({ status: 'cancelled' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('cancelled');
      const notes = await Notification.find({ refId: ev._id, message: /has been cancelled/ }).lean();
      expect(notes.map((n) => String(n.recipient)).sort()).toEqual([String(member.user._id), String(member2.user._id)].sort());

      expect(notes.every((n) => n.type === 'event_cancelled')).toBe(true);

      const back = await api().put(`/api/v1/events/${ev._id}`).set(moderator.auth).send({ status: 'upcoming' });
      expect(back.status).toBe(200);
      expect(back.body.data.status).toBe('upcoming');
      const backNotes = await Notification.find({ refId: ev._id, type: 'event_updated' }).lean();
      expect(backNotes.map((n) => String(n.recipient)).sort()).toEqual([String(member.user._id), String(member2.user._id)].sort());
      expect(backNotes[0].message).toBe('Direct Event is back on and no longer cancelled');
      expect(backNotes[0].link).toBe(`/events/${ev._id}`);

      // sending the same status again changes nothing and notifies nobody
      await api().put(`/api/v1/events/${ev._id}`).set(moderator.auth).send({ status: 'upcoming' });
      expect(await Notification.countDocuments({ refId: ev._id, type: 'event_updated' })).toBe(2);

      const badStatus = await api().put(`/api/v1/events/${ev._id}`).set(moderator.auth).send({ status: 'completed' });
      expect(badStatus.status).toBe(400);
    });

    it('notifies attendees (not the editor) when the time, venue or meeting link changes', async () => {
      const ev = await makeEvent(community, member.user, {
        title: 'Harvest Fair',
        attendees: [member.user._id, member2.user._id, moderator.user._id],
      });
      const notesFor = (type = 'event_updated') => Notification.find({ refId: ev._id, type }).sort({ _id: 1 }).lean();

      // title/description edits are not worth a notification
      await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ title: 'Harvest Fair', description: 'Bring friends' });
      expect(await notesFor()).toHaveLength(0);

      const moved = await api()
        .put(`/api/v1/events/${ev._id}`)
        .set(member.auth)
        .send({ startDateTime: inFuture(4 * DAY), venue: 'Old market square' });
      expect(moved.status).toBe(200);
      let notes = await notesFor();
      expect(notes.map((n) => String(n.recipient)).sort()).toEqual([String(member2.user._id), String(moderator.user._id)].sort());
      expect(notes[0].message).toBe('The time and venue for Harvest Fair changed');
      expect(notes[0].link).toBe(`/events/${ev._id}`);

      // a moderator switching it online: the creator is told too, the moderator is not
      const online = await api()
        .put(`/api/v1/events/${ev._id}`)
        .set(moderator.auth)
        .send({ isOnline: true, meetingLink: 'https://meet.example.com/harvest' });
      expect(online.status).toBe(200);
      notes = await notesFor();
      const latest = notes.slice(2);
      expect(latest.map((n) => String(n.recipient)).sort()).toEqual([String(member.user._id), String(member2.user._id)].sort());
      expect(latest[0].message).toBe('The venue for Harvest Fair changed');

      await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ meetingLink: 'https://meet.example.com/new-room' });
      notes = await notesFor();
      expect(notes.at(-1).message).toBe('The meeting link for Harvest Fair changed');

      // sending unchanged values does not notify; adding an end time counts as a time change
      const before = notes.length;
      await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ meetingLink: 'https://meet.example.com/new-room' });
      expect(await notesFor()).toHaveLength(before);
      await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ endDateTime: inFuture(4 * DAY + 2 * HOUR) });
      notes = await notesFor();
      expect(notes).toHaveLength(before + 2);
      expect(notes.at(-1).message).toBe('The time for Harvest Fair changed');
    });

    it('does not send update notifications for cancelled or ended events', async () => {
      const cancelled = await makeEvent(community, member.user, { status: 'cancelled', attendees: [member.user._id, member2.user._id] });
      await api().put(`/api/v1/events/${cancelled._id}`).set(member.auth).send({ venue: 'Somewhere else' });
      expect(await Notification.countDocuments({ refId: cancelled._id })).toBe(0);

      const ongoing = await makeEvent(community, member.user, {
        startDateTime: new Date(Date.now() - 2 * HOUR),
        endDateTime: new Date(Date.now() + HOUR),
        attendees: [member.user._id, member2.user._id],
      });
      const ended = await api()
        .put(`/api/v1/events/${ongoing._id}`)
        .set(member.auth)
        .send({ endDateTime: new Date(Date.now() - HOUR).toISOString() });
      expect(ended.status).toBe(200);
      expect(await Notification.countDocuments({ refId: ongoing._id })).toBe(0);
    });

    it('rejects dates more than 5 years ahead', async () => {
      const far = new Date();
      far.setFullYear(far.getFullYear() + 6);
      const create = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ startDateTime: far.toISOString(), endDateTime: undefined }));
      expect(create.status).toBe(400);
      expect(create.body.message).toBe('Pick a start date within the next 5 years');
      expect(create.body.errors[0].field).toBe('startDateTime');

      const typo = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ startDateTime: '99999-01-01' }));
      expect(typo.status).toBe(400);

      const farEnd = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ endDateTime: far.toISOString() }));
      expect(farEnd.status).toBe(400);
      expect(farEnd.body.message).toBe('Pick an end date within the next 5 years');

      const ev = await makeEvent(community, member.user);
      const update = await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ startDateTime: far.toISOString() });
      expect(update.status).toBe(400);
      expect(update.body.errors[0].field).toBe('startDateTime');

      const nearMax = new Date();
      nearMax.setFullYear(nearMax.getFullYear() + 4);
      const ok = await api()
        .post(`/api/v1/communities/${community._id}/events`)
        .set(member.auth)
        .send(validBody({ startDateTime: nearMax.toISOString(), endDateTime: undefined }));
      expect(ok.status).toBe(201);
    });

    it('forbids other members and outsiders', async () => {
      const ev = await makeEvent(community, member.user);
      const other = await api().put(`/api/v1/events/${ev._id}`).set(member2.auth).send({ title: 'Hijack' });
      expect(other.status).toBe(403);
      const out = await api().put(`/api/v1/events/${ev._id}`).set(outsider.auth).send({ title: 'Hijack' });
      expect(out.status).toBe(403);
      const anon = await api().put(`/api/v1/events/${ev._id}`).send({ title: 'Hijack' });
      expect(anon.status).toBe(401);
      const missing = await api().put('/api/v1/events/64b7f0f0f0f0f0f0f0f0f0f0').set(member.auth).send({ title: 'Nope' });
      expect(missing.status).toBe(404);
    });
  });

  describe('DELETE /events/:id', () => {
    it('cancels the event and notifies attendees once', async () => {
      const ev = await makeEvent(community, member.user, { title: 'Doomed Picnic', attendees: [member.user._id, member2.user._id] });
      const res = await api().delete(`/api/v1/events/${ev._id}`).set(member.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('cancelled');

      const notes = await Notification.find({ refId: ev._id }).lean();
      expect(notes).toHaveLength(1);
      expect(String(notes[0].recipient)).toBe(String(member2.user._id));
      expect(notes[0].message).toBe('Doomed Picnic has been cancelled');
      expect(notes[0].type).toBe('event_cancelled');
      expect(notes[0].link).toBe(`/events/${ev._id}`);

      const again = await api().delete(`/api/v1/events/${ev._id}`).set(member.auth);
      expect(again.status).toBe(200);
      expect(await Notification.countDocuments({ refId: ev._id })).toBe(1);

      // still visible in the event list with its status
      const stored = await Event.findById(ev._id).lean();
      expect(stored.status).toBe('cancelled');
    });

    it('forbids non-creators who are not moderators', async () => {
      const ev = await makeEvent(community, member.user);
      const res = await api().delete(`/api/v1/events/${ev._id}`).set(member2.auth);
      expect(res.status).toBe(403);
      const mod = await api().delete(`/api/v1/events/${ev._id}`).set(moderator.auth);
      expect(mod.status).toBe(200);
    });
  });

  describe('POST /events/:id/rsvp', () => {
    it('toggles attendance atomically', async () => {
      const ev = await makeEvent(community, owner.user);
      const join = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(member.auth);
      expect(join.status).toBe(200);
      expect(join.body.data).toEqual({ attending: true, attendeeCount: 2 });

      const leave = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(member.auth);
      expect(leave.body.data).toEqual({ attending: false, attendeeCount: 1 });

      const stored = await Event.findById(ev._id).lean();
      expect(stored.attendees.map(String)).toEqual([String(owner.user._id)]);
      expect(stored.attendeeCount).toBe(1);
    });

    it('returns 409 when the event is full', async () => {
      const ev = await makeEvent(community, owner.user, { capacity: 2 });
      const first = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(member.auth);
      expect(first.body.data.attending).toBe(true);
      const full = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(member2.auth);
      expect(full.status).toBe(409);
      expect(full.body.message).toBe('This event is full');
      // attendees can still leave a full event
      const leave = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(member.auth);
      expect(leave.body.data).toEqual({ attending: false, attendeeCount: 1 });
    });

    it('never exceeds capacity under concurrent RSVPs', async () => {
      const ev = await makeEvent(community, owner.user, { capacity: 3 });
      const users = await Promise.all([1, 2, 3, 4, 5].map(() => createUser()));
      await Promise.all(users.map((u) => addMember(community, u.user)));
      const results = await Promise.all(users.map((u) => api().post(`/api/v1/events/${ev._id}/rsvp`).set(u.auth)));
      const okCount = results.filter((r) => r.status === 200).length;
      const fullCount = results.filter((r) => r.status === 409).length;
      expect(okCount).toBe(2);
      expect(fullCount).toBe(3);
      const stored = await Event.findById(ev._id).lean();
      expect(stored.attendeeCount).toBe(3);
      expect(stored.attendees).toHaveLength(3);
    });

    it('rejects cancelled and past events', async () => {
      const cancelled = await makeEvent(community, owner.user, { status: 'cancelled' });
      const c = await api().post(`/api/v1/events/${cancelled._id}/rsvp`).set(member.auth);
      expect(c.status).toBe(400);
      expect(c.body.message).toBe('This event was cancelled');

      const past = await makeEvent(community, owner.user, { startDateTime: new Date(Date.now() - DAY) });
      const p = await api().post(`/api/v1/events/${past._id}/rsvp`).set(member.auth);
      expect(p.status).toBe(400);
      expect(p.body.message).toBe('This event has already ended');
    });

    it('requires approved membership to join, but lets former members leave', async () => {
      const ev = await makeEvent(community, owner.user, { attendees: [owner.user._id, outsider.user._id] });
      const stranger = await createUser();
      const denied = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(stranger.auth);
      expect(denied.status).toBe(403);

      const leave = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(outsider.auth);
      expect(leave.status).toBe(200);
      expect(leave.body.data).toEqual({ attending: false, attendeeCount: 1 });

      const anon = await api().post(`/api/v1/events/${ev._id}/rsvp`);
      expect(anon.status).toBe(401);
      const missing = await api().post('/api/v1/events/64b7f0f0f0f0f0f0f0f0f0f0/rsvp').set(member.auth);
      expect(missing.status).toBe(404);
    });

    it('never lets the counter go negative', async () => {
      const ev = await makeEvent(community, owner.user);
      await Event.updateOne({ _id: ev._id }, { $set: { attendeeCount: 0 }, $addToSet: { attendees: member.user._id } });
      const res = await api().post(`/api/v1/events/${ev._id}/rsvp`).set(member.auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ attending: false, attendeeCount: 0 });
    });
  });

  describe('GET /events/:id/attendees', () => {
    it('returns a paginated UserSummary list in RSVP order', async () => {
      const ev = await makeEvent(community, owner.user, {
        attendees: [owner.user._id, member.user._id, member2.user._id, moderator.user._id],
      });
      const res = await api().get(`/api/v1/events/${ev._id}/attendees?limit=2&page=2`).set(member.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.map((u) => u.name)).toEqual(['Kiran Member', 'Mod Erator']);
      expect(res.body.data[0].email).toBeUndefined();
      expect(res.body.data[0].passwordHash).toBeUndefined();
      expect(res.body.data[0].__v).toBeUndefined();
      expect(res.body.meta).toMatchObject({ page: 2, limit: 2, total: 4, totalPages: 2, hasMore: false });

      const def = await api().get(`/api/v1/events/${ev._id}/attendees`).set(member.auth);
      expect(def.body.meta.limit).toBe(30);
      expect(def.body.data).toHaveLength(4);
    });

    it('respects community visibility and 404s', async () => {
      const privateCommunity = await createCommunity(owner.user, { privacy: 'approval_required' });
      const ev = await makeEvent(privateCommunity, owner.user);
      const res = await api().get(`/api/v1/events/${ev._id}/attendees`).set(outsider.auth);
      expect(res.status).toBe(403);
      const missing = await api().get('/api/v1/events/64b7f0f0f0f0f0f0f0f0f0f0/attendees').set(member.auth);
      expect(missing.status).toBe(404);
    });
  });

  describe('completed status', () => {
    it('reports ended events as completed and marks them in the database', async () => {
      const ended = await makeEvent(community, owner.user, {
        title: 'Finished Fair',
        startDateTime: new Date(Date.now() - 3 * HOUR),
        endDateTime: new Date(Date.now() - HOUR),
      });
      const noEnd = await makeEvent(community, owner.user, { title: 'Morning Walk', startDateTime: new Date(Date.now() - HOUR) });
      const ongoing = await makeEvent(community, owner.user, {
        title: 'Still Going',
        startDateTime: new Date(Date.now() - HOUR),
        endDateTime: new Date(Date.now() + HOUR),
      });
      const cancelled = await makeEvent(community, owner.user, { startDateTime: new Date(Date.now() - DAY), status: 'cancelled' });

      // The DTO reports it right away, even before the background sweep runs.
      const detail = await api().get(`/api/v1/events/${ended._id}`).set(member.auth);
      expect(detail.body.data.status).toBe('completed');
      expect(detail.body.data.isPast).toBe(true);

      // (the detail request may already have run the sweep if the last one was over a minute ago)
      await markEndedEventsCompleted({ force: true });
      expect((await Event.findById(ended._id).lean()).status).toBe('completed');
      expect((await Event.findById(noEnd._id).lean()).status).toBe('completed');
      expect((await Event.findById(ongoing._id).lean()).status).toBe('upcoming');
      expect((await Event.findById(cancelled._id).lean()).status).toBe('cancelled');

      // Throttled: a second call within the minute does nothing.
      const later = await makeEvent(community, owner.user, { startDateTime: new Date(Date.now() - HOUR) });
      expect(await markEndedEventsCompleted()).toBe(0);
      expect((await Event.findById(later._id).lean()).status).toBe('upcoming');
    });

    it('brings a completed event back to upcoming when it is rescheduled into the future', async () => {
      const ev = await makeEvent(community, member.user, {
        title: 'Extended Mela',
        startDateTime: new Date(Date.now() - 3 * HOUR),
        endDateTime: new Date(Date.now() - HOUR),
        status: 'completed',
        attendees: [member.user._id, member2.user._id],
      });
      const edited = await api().put(`/api/v1/events/${ev._id}`).set(member.auth).send({ description: 'Thanks all' });
      expect(edited.body.data.status).toBe('completed');

      const res = await api()
        .put(`/api/v1/events/${ev._id}`)
        .set(member.auth)
        .send({ endDateTime: inFuture(2 * HOUR) });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('upcoming');
      expect(res.body.data.isPast).toBe(false);
      const note = await Notification.findOne({ refId: ev._id, type: 'event_updated' }).lean();
      expect(String(note.recipient)).toBe(String(member2.user._id));
    });
  });

  it('refuses to create events in a community that is not approved', async () => {
    const admin = await createAdmin();
    const pending = await createCommunity(owner.user, { status: 'pending' });
    const res = await api().post(`/api/v1/communities/${pending._id}/events`).set(admin.auth).send(validBody());
    expect(res.status).toBe(400);
    expect(await Community.exists({ _id: pending._id })).toBeTruthy();
  });
});
