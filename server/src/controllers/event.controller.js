import mongoose from 'mongoose';
import { Community, Event, Membership, User } from '../models/index.js';
import { upcomingEventFilter, pastEventFilter, markEndedEventsCompleted } from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created, paginated, parsePagination } from '../utils/http.js';
import { USER_PUBLIC_FIELDS } from '../utils/fields.js';
import {
  resolveCommunity,
  assertCommunityAccess,
  getMembership,
  canModerate,
  canView,
  isPlatformAdmin,
  isApprovedMember,
  getCommunityMemberIds,
} from '../services/access.js';
import { toEventDTO, EVENT_POPULATE } from '../services/serializers.js';
import { notify } from '../services/notificationService.js';
import { saveImage } from '../services/uploadService.js';

const PREVIEW_SIZE = 12;

/* ------------------------------------------------------------------ helpers */

const sameId = (a, b) => String(a?._id ?? a) === String(b?._id ?? b);

/**
 * Builds the time filter + sort for ?when=upcoming|past|all (or the brief's ?upcoming=true|false).
 * Upcoming = live (not cancelled or completed) and not ended; past = ended, cancelled or completed.
 */
function whenOptions({ when, upcoming } = {}) {
  const mode = when || (upcoming === false ? 'past' : 'upcoming');
  const now = new Date();
  if (mode === 'past') return { filter: pastEventFilter(now), sort: { startDateTime: -1, _id: -1 } };
  if (mode === 'all') return { filter: {}, sort: { startDateTime: -1, _id: -1 } };
  return { filter: upcomingEventFilter(now), sort: { startDateTime: 1, _id: 1 } };
}

async function listEvents(req, res, baseFilter) {
  await markEndedEventsCompleted();
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });
  const { filter, sort } = whenOptions(req.query);
  const query = { ...baseFilter, ...filter };
  if (req.query.going) query.attendees = req.user._id;
  const [events, total] = await Promise.all([
    Event.find(query).sort(sort).skip(skip).limit(limit).populate(EVENT_POPULATE).lean(),
    Event.countDocuments(query),
  ]);
  return paginated(
    res,
    events.map((ev) => toEventDTO(ev, req.user._id)),
    { page, limit, total }
  );
}

/** Fetches users by id and returns them in the same order as `ids`. */
async function usersInOrder(ids) {
  if (!ids.length) return [];
  const users = await User.find({ _id: { $in: ids } })
    .select(USER_PUBLIC_FIELDS)
    .lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return ids.map((id) => byId.get(String(id))).filter(Boolean);
}

/** Loads an event + its full community, or throws 404. */
async function loadEventContext(id) {
  const event = await Event.findById(id).lean();
  if (!event) throw ApiError.notFound('Event not found');
  const community = await Community.findById(event.community).lean();
  if (!community) throw ApiError.notFound('Event not found');
  return { event, community };
}

/** Creator (who can still see the community) or a moderator of it. */
function canEditEvent(user, event, community, membership) {
  if (canModerate(user, membership)) return true;
  return sameId(event.createdBy, user?._id) && canView(user, community, membership);
}

async function assertCanEdit(user, event, community) {
  const membership = await getMembership(user._id, community._id);
  if (!canEditEvent(user, event, community, membership)) {
    throw ApiError.forbidden('Only the event creator or community moderators can change this event');
  }
  return membership;
}

/**
 * Full event detail: Event + attendeesPreview (first 12 attendees) + permissions.
 * Attendee ids stay loaded so counts/isAttending are exact; only the preview is populated.
 */
async function buildEventDetail(eventId, user, membership) {
  const event = await Event.findById(eventId).populate(EVENT_POPULATE).lean();
  if (!event) throw ApiError.notFound('Event not found');
  const previewIds = (event.attendees || []).slice(0, PREVIEW_SIZE);
  const dto = toEventDTO(event, user?._id);
  dto.attendeesPreview = await usersInOrder(previewIds);
  dto.permissions = { canEdit: canModerate(user, membership) || sameId(event.createdBy, user?._id) };
  if (dto.permissions.canEdit) dto.meetingLink = event.meetingLink || '';
  return dto;
}

const fieldError = (field, message) => ApiError.badRequest(message, [{ field, message }]);

/**
 * Cross-field rules shared by create and update.
 * `data` is the final (merged) event; `startChanged` controls the "future start" rule.
 */
function assertValidSchedule(data, { startChanged, attendeeCount = 0 }) {
  const start = new Date(data.startDateTime);
  if (startChanged && start.getTime() <= Date.now()) {
    throw fieldError('startDateTime', 'Pick a start time in the future');
  }
  if (data.endDateTime && new Date(data.endDateTime).getTime() <= start.getTime()) {
    throw fieldError('endDateTime', 'The end time must be after the start time');
  }
  if (data.isOnline) {
    if (!data.meetingLink) throw fieldError('meetingLink', 'Add a meeting link for your online event');
  } else if (!data.venue) {
    throw fieldError('venue', 'Add a venue or mark the event as online');
  }
  if (data.capacity > 0 && data.capacity < attendeeCount) {
    throw fieldError(
      'capacity',
      `Capacity cannot be lower than the ${attendeeCount} ${attendeeCount === 1 ? 'person' : 'people'} already attending`
    );
  }
}

const isEventPast = (event) => {
  const end = event.endDateTime || event.startDateTime;
  return end ? new Date(end).getTime() < Date.now() : false;
};

function notifyCancelled(event, actorId) {
  return notify({
    recipients: event.attendees || [],
    actor: actorId,
    type: 'event_cancelled',
    message: `${event.title} has been cancelled`,
    link: `/events/${event._id}`,
    refModel: 'Event',
    refId: event._id,
  });
}

const sameTime = (a, b) => (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);

/** "time", "time and venue", "time, venue and meeting link". */
function joinWords(words) {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * Which attendee-facing details differ between `before` and `after`:
 * time (start/end), venue (venue or online switch) and meeting link (online events only).
 */
function changedDetails(before, after) {
  const changed = [];
  if (!sameTime(before.startDateTime, after.startDateTime) || !sameTime(before.endDateTime, after.endDateTime)) {
    changed.push('time');
  }
  const onlineChanged = Boolean(before.isOnline) !== Boolean(after.isOnline);
  if (onlineChanged || (!after.isOnline && (before.venue || '') !== (after.venue || ''))) changed.push('venue');
  if (after.isOnline && !onlineChanged && (before.meetingLink || '') !== (after.meetingLink || '')) {
    changed.push('meeting link');
  }
  return changed;
}

/** Tells attendees (never the person making the change) that an event changed or is back on. */
function notifyUpdated(event, actorId, { reinstated, changed }) {
  const message = reinstated
    ? `${event.title} is back on and no longer cancelled`
    : `The ${joinWords(changed)} for ${event.title} changed`;
  return notify({
    recipients: event.attendees || [],
    actor: actorId,
    type: 'event_updated',
    message,
    link: `/events/${event._id}`,
    refModel: 'Event',
    refId: event._id,
  });
}

/* -------------------------------------------------------------- controllers */

/** GET /events - events from my approved communities. */
export async function listMyEvents(req, res) {
  const memberships = await Membership.find({ user: req.user._id, status: 'approved' }).select('community').lean();
  const communityIds = await Community.find({
    _id: { $in: memberships.map((m) => m.community) },
    status: 'approved',
  }).distinct('_id');
  return listEvents(req, res, { community: { $in: communityIds } });
}

/** GET /communities/:id/events */
export async function listCommunityEvents(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  await assertCommunityAccess(req.user, community, 'view');
  return listEvents(req, res, { community: community._id });
}

/** POST /communities/:id/events */
export async function createEvent(req, res) {
  const community = await resolveCommunity(req.params.id, { lean: true });
  const membership = await assertCommunityAccess(req.user, community, 'member');
  if (community.status !== 'approved') {
    throw ApiError.badRequest('Events can be created once this community is approved');
  }

  const body = req.body;
  const data = {
    title: body.title,
    description: body.description ?? '',
    venue: body.venue ?? '',
    isOnline: body.isOnline ?? false,
    meetingLink: body.meetingLink ?? '',
    startDateTime: body.startDateTime,
    endDateTime: body.endDateTime || undefined,
    capacity: body.capacity ?? 0,
  };
  assertValidSchedule(data, { startChanged: true });

  const coverImageUrl = req.file ? await saveImage(req.file, 'events') : '';

  const event = await Event.create({
    ...data,
    coverImageUrl,
    community: community._id,
    createdBy: req.user._id,
    attendees: [req.user._id],
    attendeeCount: 1,
    status: 'upcoming',
  });

  await Community.updateOne({ _id: community._id }, { $set: { lastActivityAt: new Date() } });

  const memberIds = await getCommunityMemberIds(community._id);
  await notify({
    recipients: memberIds,
    actor: req.user._id,
    type: 'new_event',
    message: `${req.user.name} created an event in ${community.name}: ${event.title}`,
    link: `/events/${event._id}`,
    refModel: 'Event',
    refId: event._id,
  });

  const dto = await buildEventDetail(event._id, req.user, membership);
  return created(res, dto);
}

/** GET /events/:id */
export async function getEvent(req, res) {
  await markEndedEventsCompleted();
  const { event, community } = await loadEventContext(req.params.id);
  const membership = await assertCommunityAccess(req.user, community, 'view');
  return ok(res, await buildEventDetail(event._id, req.user, membership));
}

/** PUT /events/:id */
export async function updateEvent(req, res) {
  const { event, community } = await loadEventContext(req.params.id);
  const membership = await assertCanEdit(req.user, event, community);
  const body = req.body;

  const updates = {};
  for (const key of ['title', 'description', 'venue', 'isOnline', 'meetingLink', 'capacity']) {
    if (body[key] !== undefined) updates[key] = body[key];
  }

  const startChanged =
    body.startDateTime !== undefined && body.startDateTime.getTime() !== new Date(event.startDateTime).getTime();
  if (startChanged) updates.startDateTime = body.startDateTime;

  const unset = {};
  if (body.endDateTime === null) {
    if (event.endDateTime) unset.endDateTime = 1;
  } else if (body.endDateTime !== undefined) {
    updates.endDateTime = body.endDateTime;
  }

  const merged = { ...event, ...updates };
  if (unset.endDateTime) delete merged.endDateTime;

  const statusChange = body.status && body.status !== event.status ? body.status : null;
  if (statusChange === 'upcoming' && isEventPast(merged)) {
    throw fieldError('status', 'This event has already ended, so it cannot be brought back');
  }
  if (statusChange) {
    updates.status = statusChange;
  } else if (event.status === 'completed' && (startChanged || updates.endDateTime || unset.endDateTime) && !isEventPast(merged)) {
    // An event marked completed when it ended was rescheduled into the future: it is live again.
    updates.status = 'upcoming';
  }

  assertValidSchedule(merged, { startChanged, attendeeCount: event.attendeeCount || 0 });

  if (req.file) updates.coverImageUrl = await saveImage(req.file, 'events');
  else if (body.removeCover) updates.coverImageUrl = '';

  const op = {};
  if (Object.keys(updates).length) op.$set = updates;
  if (Object.keys(unset).length) op.$unset = unset;

  if (Object.keys(op).length) {
    // The state just before this write decides who gets told what, so two requests that
    // flip the status at the same time never both notify.
    const before = await Event.findOneAndUpdate({ _id: event._id }, op, {
      runValidators: true,
      returnDocument: 'before',
      projection: { title: 1, status: 1, startDateTime: 1, endDateTime: 1, venue: 1, isOnline: 1, meetingLink: 1 },
    }).lean();
    if (!before) throw ApiError.notFound('Event not found');

    const after = { ...before, ...updates };
    if (unset.endDateTime) delete after.endDateTime;
    const live = after.status !== 'cancelled' && !isEventPast(after);
    const target = { ...after, _id: event._id, attendees: event.attendees };

    if (statusChange === 'cancelled' && before.status !== 'cancelled') {
      if (!isEventPast(after)) await notifyCancelled(target, req.user._id);
    } else if (live) {
      const reinstated = before.status === 'cancelled' && after.status === 'upcoming';
      const changed = changedDetails(before, after);
      if (reinstated || changed.length) await notifyUpdated(target, req.user._id, { reinstated, changed });
    }
  }

  return ok(res, await buildEventDetail(event._id, req.user, membership));
}

/** DELETE /events/:id - cancels the event. */
export async function cancelEvent(req, res) {
  const { event, community } = await loadEventContext(req.params.id);
  const membership = await assertCanEdit(req.user, event, community);

  const updated = await Event.findOneAndUpdate(
    { _id: event._id, status: { $ne: 'cancelled' } },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  ).lean();

  if (updated && !isEventPast(updated)) await notifyCancelled(updated, req.user._id);

  return ok(res, await buildEventDetail(event._id, req.user, membership));
}

/** POST /events/:id/rsvp - atomic attend/leave toggle. */
export async function toggleRsvp(req, res) {
  const userId = req.user._id;
  const event = await Event.findById(req.params.id).select('-attendees').lean();
  if (!event) throw ApiError.notFound('Event not found');
  const community = await Community.findById(event.community).lean();
  if (!community) throw ApiError.notFound('Event not found');

  const leave = async () => {
    let doc = await Event.findOneAndUpdate(
      { _id: event._id, attendees: userId, attendeeCount: { $gt: 0 } },
      { $pull: { attendees: userId }, $inc: { attendeeCount: -1 } },
      { returnDocument: 'after', projection: { attendeeCount: 1 } }
    ).lean();
    if (!doc) {
      // Counter already at 0 (should not happen): remove without going negative.
      doc = await Event.findOneAndUpdate(
        { _id: event._id, attendees: userId },
        { $pull: { attendees: userId } },
        { returnDocument: 'after', projection: { attendeeCount: 1 } }
      ).lean();
    }
    if (!doc) doc = await Event.findById(event._id).select('attendeeCount').lean();
    return ok(res, { attending: false, attendeeCount: Math.max(0, doc?.attendeeCount ?? 0) });
  };

  const membership = await getMembership(userId, community._id);
  const isMember = isPlatformAdmin(req.user) || (community.status === 'approved' && isApprovedMember(membership));

  if (!isMember) {
    // People who left the community can still drop their RSVP.
    if (await Event.exists({ _id: event._id, attendees: userId })) return leave();
    throw ApiError.forbidden('Join this community to RSVP to its events');
  }

  const now = new Date();
  const joined = await Event.findOneAndUpdate(
    {
      _id: event._id,
      status: 'upcoming',
      attendees: { $ne: userId },
      $and: [
        { $or: [{ capacity: 0 }, { $expr: { $lt: ['$attendeeCount', '$capacity'] } }] },
        { $or: [{ endDateTime: { $gte: now } }, { endDateTime: null, startDateTime: { $gte: now } }] },
      ],
    },
    { $addToSet: { attendees: userId }, $inc: { attendeeCount: 1 } },
    { returnDocument: 'after', projection: { attendeeCount: 1 } }
  ).lean();

  if (joined) return ok(res, { attending: true, attendeeCount: joined.attendeeCount });

  // The join did not happen: work out why from the latest state.
  if (await Event.exists({ _id: event._id, attendees: userId })) return leave();

  const fresh = await Event.findById(event._id).select('-attendees').lean();
  if (!fresh) throw ApiError.notFound('Event not found');
  if (fresh.status === 'cancelled') throw ApiError.badRequest('This event was cancelled');
  if (fresh.status === 'completed' || isEventPast(fresh)) throw ApiError.badRequest('This event has already ended');
  if (fresh.capacity > 0 && fresh.attendeeCount >= fresh.capacity) throw ApiError.conflict('This event is full');
  throw ApiError.conflict('We could not update your RSVP. Please try again.');
}

/** GET /events/:id/attendees - paginated UserSummary[] in RSVP order. */
export async function listAttendees(req, res) {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 30 });
  const [row] = await Event.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(String(req.params.id)) } },
    {
      $project: {
        community: 1,
        total: { $size: { $ifNull: ['$attendees', []] } },
        pageIds: { $slice: [{ $ifNull: ['$attendees', []] }, skip, limit] },
      },
    },
  ]);
  if (!row) throw ApiError.notFound('Event not found');
  const community = await Community.findById(row.community).lean();
  if (!community) throw ApiError.notFound('Event not found');
  await assertCommunityAccess(req.user, community, 'view');

  const users = await usersInOrder(row.pageIds);
  return paginated(res, users, { page, limit, total: row.total });
}
