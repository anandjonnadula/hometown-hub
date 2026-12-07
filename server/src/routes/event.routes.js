import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import {
  createEventSchema,
  updateEventSchema,
  eventIdParams,
  communityIdParams,
  myEventsQuery,
  communityEventsQuery,
  attendeesQuery,
} from '../validators/event.validators.js';
import {
  listMyEvents,
  listCommunityEvents,
  createEvent,
  getEvent,
  updateEvent,
  cancelEvent,
  toggleRsvp,
  listAttendees,
} from '../controllers/event.controller.js';

const router = Router();

router.get('/events', requireAuth, validate({ query: myEventsQuery }), listMyEvents);

router.get(
  '/communities/:id/events',
  requireAuth,
  validate({ params: communityIdParams, query: communityEventsQuery }),
  listCommunityEvents
);

router.post(
  '/communities/:id/events',
  requireAuth,
  writeLimiter,
  upload.single('cover'),
  validate({ params: communityIdParams, body: createEventSchema }),
  createEvent
);

router.get('/events/:id', requireAuth, validate({ params: eventIdParams }), getEvent);

router.put(
  '/events/:id',
  requireAuth,
  upload.single('cover'),
  validate({ params: eventIdParams, body: updateEventSchema }),
  updateEvent
);

router.delete('/events/:id', requireAuth, validate({ params: eventIdParams }), cancelEvent);

router.post('/events/:id/rsvp', requireAuth, validate({ params: eventIdParams }), toggleRsvp);

router.get(
  '/events/:id/attendees',
  requireAuth,
  validate({ params: eventIdParams, query: attendeesQuery }),
  listAttendees
);

export default router;
