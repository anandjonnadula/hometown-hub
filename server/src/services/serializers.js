import { Membership } from '../models/index.js';
import { USER_PUBLIC_FIELDS, COMMUNITY_SUMMARY_FIELDS } from '../utils/fields.js';

/** Populate options to embed author/community summaries in posts. */
export const POST_POPULATE = [
  { path: 'author', select: USER_PUBLIC_FIELDS },
  { path: 'community', select: COMMUNITY_SUMMARY_FIELDS },
];

/** Populate options to embed creator/community summaries in events. */
export const EVENT_POPULATE = [
  { path: 'createdBy', select: USER_PUBLIC_FIELDS },
  { path: 'community', select: COMMUNITY_SUMMARY_FIELDS },
];

function plain(doc) {
  if (!doc) return doc;
  return typeof doc.toObject === 'function' ? doc.toObject({ virtuals: false, versionKey: false }) : { ...doc };
}

const sameId = (a, b) => String(a?._id ?? a) === String(b?._id ?? b);

/**
 * Post DTO. Expects `likes` to be loaded (do NOT .select('-likes')).
 * Output: everything except `likes`/`__v`, plus `likedByMe`.
 */
export function toPostDTO(doc, viewerId) {
  const post = plain(doc);
  if (!post) return post;
  const likes = post.likes || [];
  post.likedByMe = viewerId ? likes.some((id) => sameId(id, viewerId)) : false;
  delete post.likes;
  delete post.__v;
  delete post.id;
  return post;
}

/**
 * Event DTO. Expects `attendees` to be loaded (ids or populated users).
 * Output: everything except `attendees`/`__v`, plus `isAttending`, `isFull`, `isPast`.
 * Pass { withAttendees: true } to include `attendeesPreview` (first 12, must be populated).
 */
export function toEventDTO(doc, viewerId, { withAttendees = false } = {}) {
  const event = plain(doc);
  if (!event) return event;
  const attendees = event.attendees || [];
  event.attendeeCount = attendees.length;
  event.isAttending = viewerId ? attendees.some((a) => sameId(a, viewerId)) : false;
  event.isFull = event.capacity > 0 && attendees.length >= event.capacity;
  // Online meeting links are only shared with attendees and the organiser.
  event.hasMeetingLink = Boolean(event.meetingLink);
  if (!event.isAttending && !sameId(event.createdBy, viewerId)) event.meetingLink = '';
  const end = event.endDateTime || event.startDateTime;
  event.isPast = end ? new Date(end).getTime() < Date.now() : false;
  // Ended events are marked completed in the background (at most once a minute), so report it right away.
  if (event.isPast && event.status === 'upcoming') event.status = 'completed';
  if (withAttendees) {
    event.attendeesPreview = attendees.filter((a) => a && typeof a === 'object' && a.name).slice(0, 12);
  }
  delete event.attendees;
  delete event.__v;
  delete event.id;
  return event;
}

/** The founding admin's id as a string (works for raw ids and populated users), or null. */
export function creatorId(community) {
  const value = community?.createdBy?._id ?? community?.createdBy;
  return value ? String(value) : null;
}

/**
 * Adds `myMembership: { role, status } | null` to each community for the given viewer.
 * `createdBy` is always the founding admin's id as a string, so the client can protect the founder.
 * Works with lean objects or documents. Returns new plain objects.
 */
export async function withMyMembership(communities, viewerId) {
  const list = communities.map((doc) => {
    const c = plain(doc);
    c.createdBy = creatorId(c);
    return c;
  });
  if (!viewerId || !list.length) return list.map((c) => ({ ...c, myMembership: null }));
  const rows = await Membership.find({ user: viewerId, community: { $in: list.map((c) => c._id) } })
    .select('community role status')
    .lean();
  const byCommunity = new Map(rows.map((r) => [String(r.community), { role: r.role, status: r.status }]));
  return list.map((c) => {
    delete c.__v;
    delete c.id;
    return { ...c, myMembership: byCommunity.get(String(c._id)) || null };
  });
}
