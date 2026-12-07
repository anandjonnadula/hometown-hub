import mongoose from 'mongoose';
import { cleanJSON } from './shared.js';

const eventSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 3000, default: '' },
    coverImageUrl: { type: String, default: '' },
    venue: { type: String, trim: true, maxlength: 200, default: '' },
    isOnline: { type: Boolean, default: false },
    meetingLink: { type: String, trim: true, maxlength: 500, default: '' },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date },
    capacity: { type: Number, min: 0, default: 0 }, // 0 = unlimited
    attendees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    attendeeCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['upcoming', 'cancelled', 'completed'], default: 'upcoming' },
  },
  { timestamps: true }
);

eventSchema.index({ community: 1, startDateTime: 1 });
eventSchema.index({ startDateTime: 1, status: 1 });
// "Events I am attending" lookups (profile counts, ?going=true).
eventSchema.index({ attendees: 1, startDateTime: 1 });

cleanJSON(eventSchema, ['attendees']);

/** Events that have not ended yet: the end time (or the start, when there is no end) is still ahead. */
export function notEndedFilter(now = new Date()) {
  return { $or: [{ endDateTime: { $gte: now } }, { endDateTime: null, startDateTime: { $gte: now } }] };
}

/**
 * The one shared definition of an "upcoming" event: still live (not cancelled or completed)
 * and not ended. "Past" is everything else: ended OR cancelled OR completed.
 * Use these anywhere events are listed or counted so the numbers agree across screens.
 */
export function upcomingEventFilter(now = new Date()) {
  return { status: 'upcoming', ...notEndedFilter(now) };
}

export function pastEventFilter(now = new Date()) {
  return { $nor: [upcomingEventFilter(now)] };
}

export const Event = mongoose.model('Event', eventSchema);

/**
 * Nothing moves an event to "completed" when it ends, so ended events are marked lazily
 * from the event read paths. Throttled to at most one write per minute per process;
 * the read filters and the DTO use the dates, so a short delay is never visible.
 */
const COMPLETE_EVERY_MS = 60 * 1000;
let lastCompletionRun = 0;

export async function markEndedEventsCompleted({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastCompletionRun < COMPLETE_EVERY_MS) return 0;
  lastCompletionRun = now;
  try {
    const date = new Date(now);
    const result = await Event.updateMany(
      {
        status: 'upcoming',
        $or: [{ endDateTime: { $lt: date } }, { endDateTime: null, startDateTime: { $lt: date } }],
      },
      { $set: { status: 'completed' } }
    );
    return result.modifiedCount ?? 0;
  } catch (err) {
    // Best effort: a failed sweep must never break a read.
    lastCompletionRun = 0;
    if (process.env.NODE_ENV !== 'test') console.error('[events] completion sweep failed:', err.message);
    return 0;
  }
}
