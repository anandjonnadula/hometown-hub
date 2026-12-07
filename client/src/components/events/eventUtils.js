import { endOfMonth, endOfWeek, isToday } from 'date-fns';

const TWO_HOURS = 2 * 60 * 60 * 1000;

const validDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** End of an event (falls back to start + 2h when no end is set). */
export function eventEnd(event) {
  const end = validDate(event?.endDateTime);
  if (end) return end;
  const start = validDate(event?.startDateTime);
  return start ? new Date(start.getTime() + TWO_HOURS) : null;
}

/** Derived, display-friendly status flags for an event. */
export function eventFlags(event) {
  const start = validDate(event?.startDateTime);
  const now = Date.now();
  const isCancelled = event?.status === 'cancelled';
  const endOrStart = validDate(event?.endDateTime) || start;
  const isPast = Boolean(event?.isPast) || event?.status === 'completed' || (endOrStart ? endOrStart.getTime() < now : false);
  const isLive = Boolean(start) && !isCancelled && !isPast && start.getTime() <= now;
  const isToday_ = Boolean(start) && !isCancelled && !isPast && isToday(start);
  const capacity = Number(event?.capacity) || 0;
  const count = Math.max(0, Number(event?.attendeeCount) || 0);
  const isFull = capacity > 0 && count >= capacity;
  return { isCancelled, isPast, isLive, isToday: isToday_, isFull, capacity, count, spotsLeft: capacity > 0 ? Math.max(0, capacity - count) : null };
}

/** Recomputes optimistic RSVP fields for a cached event. */
export function toggledRsvp(e) {
  const attending = !e.isAttending;
  const attendeeCount = Math.max(0, (Number(e.attendeeCount) || 0) + (attending ? 1 : -1));
  return { isAttending: attending, attendeeCount, isFull: (Number(e.capacity) || 0) > 0 && attendeeCount >= e.capacity };
}

export function mapsUrl(venue) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue || '')}`;
}

export function eventUrl(id) {
  return typeof window !== 'undefined' ? `${window.location.origin}/events/${id}` : `/events/${id}`;
}

/** 2026-12-04T01:30:00.000Z -> 20261204T013000Z */
function icsDate(date) {
  return new Date(date).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function icsEscape(text = '') {
  return String(text).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line to 75 octets per RFC 5545 (continuation lines start with a space). */
function foldLine(line) {
  const encoder = new TextEncoder();
  const out = [];
  let current = '';
  let bytes = 0;
  for (const ch of Array.from(line)) {
    const size = encoder.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      out.push(current);
      current = ch;
      bytes = size;
    } else {
      current += ch;
      bytes += size;
    }
  }
  out.push(current);
  return out.join('\r\n ');
}

function calendarLocation(event, { showLink }) {
  if (!event?.isOnline) return event?.venue || '';
  return showLink && event?.meetingLink ? event.meetingLink : 'Online event';
}

function calendarDetails(event, { showLink }) {
  const parts = [];
  if (event?.description) parts.push(event.description);
  if (event?.isOnline && showLink && event?.meetingLink) parts.push(`Join online: ${event.meetingLink}`);
  if (event?.community?.name) parts.push(`Hosted by ${event.community.name} on Hometown Hub`);
  parts.push(`Event page: ${eventUrl(event._id)}`);
  return parts.join('\n\n');
}

/** Builds a standards-compliant .ics (VCALENDAR / VEVENT) document. */
export function buildIcs(event, { showLink = false } = {}) {
  const start = validDate(event?.startDateTime);
  if (!start) return '';
  const end = eventEnd(event);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hometown Hub//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event._id}@hometownhub`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsEscape(event.title)}`,
    `DESCRIPTION:${icsEscape(calendarDetails(event, { showLink }))}`,
    `LOCATION:${icsEscape(calendarLocation(event, { showLink }))}`,
    `URL:${eventUrl(event._id)}`,
    `STATUS:${event.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

/** Triggers a client-side download of the event as an .ics file. */
export function downloadIcs(event, options) {
  const content = buildIcs(event, options);
  if (!content) return false;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const name = String(event.title || 'event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  a.href = url;
  a.download = `${name || 'event'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export function googleCalendarUrl(event, { showLink = false } = {}) {
  const start = validDate(event?.startDateTime);
  if (!start) return '';
  const end = eventEnd(event);
  const q = [
    'action=TEMPLATE',
    `text=${encodeURIComponent(event.title || 'Event')}`,
    `dates=${icsDate(start)}/${icsDate(end)}`,
    `details=${encodeURIComponent(calendarDetails(event, { showLink }))}`,
    `location=${encodeURIComponent(calendarLocation(event, { showLink }))}`,
  ];
  return `https://calendar.google.com/calendar/render?${q.join('&')}`;
}

/** Groups upcoming events into "This week", "Later this month" and "Later". */
export function groupUpcoming(events) {
  const now = new Date();
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 }).getTime();
  const monthEnd = endOfMonth(now).getTime();
  const groups = [
    { key: 'week', title: 'This week', items: [] },
    { key: 'month', title: 'Later this month', items: [] },
    { key: 'later', title: 'Later', items: [] },
  ];
  events.forEach((event) => {
    const t = validDate(event?.startDateTime)?.getTime() ?? Infinity;
    if (t <= weekEnd) groups[0].items.push(event);
    else if (t <= monthEnd) groups[1].items.push(event);
    else groups[2].items.push(event);
  });
  return groups.filter((g) => g.items.length);
}

/** Next Saturday at 6 PM local time (today if it is Saturday before 5 PM). */
export function defaultStart() {
  const d = new Date();
  let add = (6 - d.getDay() + 7) % 7;
  if (add === 0 && d.getHours() >= 17) add = 7;
  d.setDate(d.getDate() + add);
  d.setHours(18, 0, 0, 0);
  return d;
}

export const isHttpUrl = (v) => /^https?:\/\/[^\s]+$/i.test(String(v || '').trim());
