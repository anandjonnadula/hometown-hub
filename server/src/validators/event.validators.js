import { z, objectId, boolish, paginationQuery } from './common.js';

/** Empty form values ('' / null) mean "not provided". */
const blankToUndefined = (v) => (v === '' || v === null ? undefined : v);
/** For dates on update, '' or null means "clear the value". */
const blankToNull = (v) => (v === '' || v === null ? null : v);

/** Latest date an event may be scheduled for: 5 years from now (catches typos like year 20260). */
const MAX_YEARS_AHEAD = 5;
const withinRange = (d) => {
  const max = new Date();
  max.setFullYear(max.getFullYear() + MAX_YEARS_AHEAD);
  return d.getTime() <= max.getTime();
};

/** A date that is valid and at most 5 years ahead. `label` is "start" / "end" for the message. */
const boundedDate = (base, label) =>
  base.refine(withinRange, { message: `Pick ${label === 'end' ? 'an end' : 'a start'} date within the next ${MAX_YEARS_AHEAD} years` });

const dateTime = z.coerce.date({ error: 'Pick a valid date and time' });

const title = z
  .string({ error: 'Give your event a title' })
  .trim()
  .min(3, 'Give your event a title of at least 3 characters')
  .max(120, 'Keep the title under 120 characters');

const description = z.string().trim().max(3000, 'Keep the description under 3000 characters');

const venue = z.string().trim().max(200, 'Keep the venue under 200 characters');

const meetingLink = z
  .string()
  .trim()
  .max(500, 'The meeting link is too long')
  .refine((v) => v === '' || /^https?:\/\/[^\s]+$/i.test(v), {
    message: 'Enter a meeting link that starts with http:// or https://',
  });

const capacity = z.preprocess(
  blankToUndefined,
  z.coerce
    .number({ error: 'Capacity must be a number' })
    .int('Capacity must be a whole number')
    .min(0, 'Capacity cannot be negative')
    .max(100000, 'Capacity can be at most 100,000')
    .optional()
);

const isOnline = z.preprocess(blankToUndefined, boolish.optional());

export const createEventSchema = z.object({
  title,
  description: description.optional(),
  venue: venue.optional(),
  isOnline,
  meetingLink: meetingLink.optional(),
  // Missing or unparsable values both become an invalid Date and get this message.
  startDateTime: z.preprocess(
    blankToUndefined,
    boundedDate(z.coerce.date({ error: 'Pick a start date and time for your event' }), 'start')
  ),
  endDateTime: z.preprocess(blankToUndefined, boundedDate(dateTime, 'end').optional()),
  capacity,
});

export const updateEventSchema = z.object({
  title: title.optional(),
  description: description.optional(),
  venue: venue.optional(),
  isOnline,
  meetingLink: meetingLink.optional(),
  startDateTime: z.preprocess(blankToUndefined, boundedDate(dateTime, 'start').optional()),
  endDateTime: z.preprocess(blankToNull, z.union([z.null(), boundedDate(dateTime, 'end')]).optional()),
  capacity,
  status: z.preprocess(
    blankToUndefined,
    z.enum(['upcoming', 'cancelled'], { error: 'Status must be upcoming or cancelled' }).optional()
  ),
  removeCover: z.preprocess(blankToUndefined, boolish.optional()),
});

export const eventIdParams = z.object({ id: objectId });
export const communityIdParams = z.object({ id: objectId });

export const myEventsQuery = paginationQuery.extend({
  when: z.enum(['upcoming', 'past', 'all'], { error: 'when must be upcoming, past or all' }).optional(),
  // The brief's form: upcoming=true is when=upcoming, upcoming=false is when=past. `when` wins if both are sent.
  upcoming: boolish.optional(),
  // going=true: only events the caller has RSVPed to.
  going: boolish.optional(),
});

export const communityEventsQuery = myEventsQuery;

export const attendeesQuery = paginationQuery;
