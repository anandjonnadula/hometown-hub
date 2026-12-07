import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { format, formatDistanceToNowStrict, isSameDay } from 'date-fns';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Ban,
  CalendarDays,
  CalendarPlus,
  CalendarX,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Hourglass,
  Lock,
  MapPin,
  Pencil,
  Share2,
  Users,
  Video,
} from 'lucide-react';
import { eventsApi, qk } from '@/api';
import { Avatar, Button, CommunityAvatar, ConfirmDialog, ErrorState, Skeleton } from '@/components/ui';
import { EventCover } from '@/components/events/EventCover';
import { EventDateBadge } from '@/components/events/EventDateBadge';
import { RsvpButton } from '@/components/events/RsvpButton';
import { AttendanceMeter, EventStatusPills } from '@/components/events/EventCard';
import { AttendeesModal } from '@/components/events/AttendeesModal';
import { downloadIcs, eventFlags, eventUrl, googleCalendarUrl, mapsUrl } from '@/components/events/eventUtils';
import { patchEntityInCaches } from '@/lib/cache';
import { useDocumentTitle } from '@/hooks';
import { cn, copyToClipboard, eventWhen, fullDate, placeLabel } from '@/lib/utils';

/* ------------------------------------------------------------------ states */

function FriendlyScreen({ icon: Icon, tone = 'brand', title, description, children }) {
  const tones = {
    brand: 'from-brand-50 to-amber-50 text-brand-600 border-brand-200 dark:from-brand-500/15 dark:to-amber-500/10 dark:text-brand-300 dark:border-brand-500/30',
    teal: 'from-teal-50 to-sky-50 text-teal-700 border-teal-200 dark:from-teal-500/15 dark:to-sky-500/10 dark:text-teal-300 dark:border-teal-500/30',
  };
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card bg-mesh mx-auto max-w-2xl overflow-hidden px-6 py-16 text-center sm:py-20">
      <div className={cn('mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-[1.75rem] border bg-linear-to-br shadow-(--shadow-soft)', tones[tone])}>
        <Icon size={36} strokeWidth={1.7} />
      </div>
      <h1 className="text-3xl font-semibold text-ink">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{description}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </motion.div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading event">
      <Skeleton className="min-h-[320px] w-full rounded-3xl sm:min-h-[400px] lg:min-h-[440px]" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <div className="card space-y-3 p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <div className="card space-y-3 p-6">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        </div>
        <div className="card order-first space-y-4 p-6 lg:order-none">
          <div className="flex gap-4">
            <Skeleton className="h-[86px] w-[4.5rem] rounded-2xl" />
            <div className="flex-1 space-y-2 pt-2">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-13 w-full rounded-2xl" />
          <Skeleton className="h-8 w-2/3" />
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-10 rounded-xl" />
            <Skeleton className="h-10 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- pieces */

function InfoCard({ title, icon: Icon, children, className }) {
  return (
    <section className={cn('card overflow-hidden', className)}>
      <div className="flex items-center gap-2.5 border-b border-line px-5 py-4 sm:px-6">
        {Icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <Icon size={17} />
          </span>
        )}
        <h2 className="font-sans text-base font-bold tracking-normal text-ink">{title}</h2>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function LocationCard({ event, showLink }) {
  const copy = async (text, label) => {
    const ok = await copyToClipboard(text);
    if (ok) toast.success(`${label} copied`);
    else toast.error(`We couldn't copy the ${label.toLowerCase()}`);
  };

  if (event.isOnline) {
    return (
      <InfoCard title="Location" icon={Video}>
        <div className="flex flex-col gap-4 rounded-2xl border border-teal-200 bg-linear-to-br from-teal-50 to-sky-50 p-5 sm:flex-row sm:items-center dark:border-teal-500/25 dark:from-teal-500/10 dark:to-sky-500/5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-[0_10px_30px_-12px_rgb(2_158_143/0.7)]">
            <Video size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">Online event</p>
            {showLink && event.meetingLink ? (
              <p className="truncate text-sm text-muted" title={event.meetingLink}>
                {event.meetingLink}
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-sm text-muted">
                <Lock size={13} /> Link visible after you RSVP
              </p>
            )}
          </div>
          {showLink && event.meetingLink && (
            <div className="flex shrink-0 gap-2">
              <Button variant="teal" size="sm" href={event.meetingLink} rightIcon={ExternalLink}>
                Join meeting
              </Button>
              <Button variant="outline" size="icon" aria-label="Copy meeting link" onClick={() => copy(event.meetingLink, 'Meeting link')}>
                <Copy size={16} />
              </Button>
            </div>
          )}
        </div>
      </InfoCard>
    );
  }

  const venue = event.venue || '';
  return (
    <InfoCard title="Location" icon={MapPin}>
      <div className="overflow-hidden rounded-2xl border border-line">
        <div className="bg-dots relative flex h-32 items-center justify-center bg-surface-2" aria-hidden="true">
          <svg className="absolute inset-0 h-full w-full text-line-strong" preserveAspectRatio="none" viewBox="0 0 400 128">
            <path d="M-10 90 C 80 60, 140 120, 220 80 S 360 40, 420 70" fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" opacity="0.55" />
            <path d="M120 -10 C 150 40, 110 90, 160 140" fill="none" stroke="currentColor" strokeWidth="6" opacity="0.4" />
            <path d="M300 -10 C 280 50, 330 90, 300 140" fill="none" stroke="currentColor" strokeWidth="6" opacity="0.4" />
          </svg>
          <span className="relative flex h-12 w-12 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-brand-400/40" />
            <span className="bg-brand-gradient relative flex h-11 w-11 items-center justify-center rounded-full text-white shadow-(--shadow-glow) ring-4 ring-surface">
              <MapPin size={20} />
            </span>
          </span>
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 break-words font-semibold text-ink">{venue || 'Venue to be announced'}</p>
          {venue && (
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <Button variant="outline" size="sm" href={mapsUrl(venue)} rightIcon={ExternalLink} className="min-w-0 flex-1 sm:flex-none">
                Open in Google Maps
              </Button>
              <Button variant="ghost" size="icon" aria-label="Copy address" onClick={() => copy(venue, 'Address')}>
                <Copy size={16} />
              </Button>
            </div>
          )}
        </div>
      </div>
    </InfoCard>
  );
}

function HostCard({ event }) {
  const organizer = event.createdBy;
  const community = event.community;
  const from = placeLabel(organizer?.hometown, { short: true });
  return (
    <InfoCard title="Hosted by" icon={Users}>
      <div className="space-y-3">
        <div className="flex items-center gap-3.5">
          <Avatar user={organizer || { name: 'Former member' }} size="lg" />
          <div className="min-w-0 flex-1">
            {organizer?._id ? (
              <Link to={`/u/${organizer._id}`} className="block truncate font-semibold text-ink transition hover:text-brand-600 dark:hover:text-brand-400">
                {organizer.name}
              </Link>
            ) : (
              <p className="truncate font-semibold text-ink">Former member</p>
            )}
            <p className="truncate text-sm text-muted">
              Organizer
              {from ? ` · From ${from}` : ''}
              {organizer?.currentCity ? ` · Lives in ${organizer.currentCity}` : ''}
            </p>
          </div>
        </div>
        {community?.slug && (
          <Link
            to={`/c/${community.slug}`}
            className="group flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-3 transition hover:border-brand-200 hover:bg-brand-50/60 dark:hover:border-brand-500/30 dark:hover:bg-brand-500/10"
          >
            <CommunityAvatar community={community} size={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{community.name}</p>
              <p className="truncate text-sm text-muted">{placeLabel(community.location, { short: true }) || 'Community'}</p>
            </div>
            <ChevronRight size={18} className="shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
          </Link>
        )}
      </div>
    </InfoCard>
  );
}

function relativeLabel(event, flags) {
  if (flags.isCancelled) return 'This event was cancelled';
  if (flags.isLive) return 'Happening now';
  if (flags.isPast) return 'This event has ended';
  try {
    return `Starts in ${formatDistanceToNowStrict(new Date(event.startDateTime))}`;
  } catch {
    return '';
  }
}

/* ------------------------------------------------------------------- page */

function EventDetail({ event }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [attendeesOpen, setAttendeesOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const flags = eventFlags(event);
  const canEdit = Boolean(event.permissions?.canEdit);
  const showLink = Boolean(event.isAttending || canEdit);
  const preview = Array.isArray(event.attendeesPreview) ? event.attendeesPreview.filter(Boolean) : [];
  const community = event.community;

  const cancelMutation = useMutation({
    mutationFn: () => eventsApi.cancel(event._id),
    onSuccess: (data) => {
      if (data?._id) queryClient.setQueryData(qk.event(event._id), data);
      patchEntityInCaches(queryClient, event._id, () => ({ status: 'cancelled' }));
      setConfirmOpen(false);
      toast.success('Event cancelled', { description: 'Everyone who RSVPed has been notified.' });
    },
    onError: (err) => toast.error(err?.message || 'We could not cancel this event. Please try again.'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      if (community?._id) queryClient.invalidateQueries({ queryKey: ['community', community._id, 'events'] });
      if (community?.slug) queryClient.invalidateQueries({ queryKey: ['community', community.slug] });
    },
  });

  const goBack = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(community?.slug ? `/c/${community.slug}/events` : '/events');
  };

  const share = async () => {
    const url = eventUrl(event._id);
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: event.title, text: `${event.title} · ${eventWhen(event.startDateTime, event.endDateTime)}`, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    const ok = await copyToClipboard(url);
    if (ok) toast.success('Link copied', { description: 'Share it with friends and family from home.' });
    else toast.error("We couldn't copy the link");
  };

  const addToCalendar = () => {
    if (downloadIcs(event, { showLink })) toast.success('Calendar file downloaded', { description: 'Open it to add the event to your calendar.' });
    else toast.error('We could not create the calendar file');
  };

  const showCalendar = !flags.isCancelled && !flags.isPast;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="overflow-hidden rounded-3xl shadow-(--shadow-lift)"
      >
        <EventCover event={event} eager overlay className="flex min-h-[320px] flex-col sm:min-h-[400px] lg:min-h-[440px]">
          <div className="relative flex items-center justify-between gap-2 p-3 sm:p-5">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black/40 px-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-black/55"
            >
              <ArrowLeft size={17} /> Back
            </button>
            <button
              type="button"
              onClick={share}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black/40 px-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-black/55"
              aria-label="Share event"
            >
              <Share2 size={16} /> <span className="hidden sm:inline">Share</span>
            </button>
          </div>
          <div className="relative mt-auto p-5 sm:p-8 lg:p-10">
            <EventStatusPills event={event} className="mb-3 justify-start" />
            <h1 className={cn('line-clamp-4 max-w-4xl text-3xl font-semibold leading-[1.1] text-white drop-shadow-sm sm:text-4xl lg:text-5xl', flags.isCancelled && 'line-through decoration-rose-400/80 decoration-[3px]')}>
              {event.title}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/90">
              {community?.slug && (
                <Link to={`/c/${community.slug}`} className="inline-flex max-w-full items-center gap-2 rounded-full bg-white/15 py-1 pl-1 pr-3 font-semibold backdrop-blur-md transition hover:bg-white/25">
                  <CommunityAvatar community={community} size={26} className="rounded-full" />
                  <span className="truncate">{community.name}</span>
                </Link>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock size={15} /> {eventWhen(event.startDateTime, event.endDateTime)}
              </span>
            </div>
          </div>
        </EventCover>
      </motion.section>

      {flags.isCancelled && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
          role="status"
        >
          <Ban size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">This event was cancelled</p>
            <p className="text-sm opacity-90">
              {event.isAttending && !flags.isPast
                ? 'RSVPs are closed. You can still remove your RSVP or look back at the details.'
                : 'RSVPs are closed, but you can still look back at the details.'}
            </p>
          </div>
        </motion.div>
      )}
      {!flags.isCancelled && flags.isPast && (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface-2 p-4 text-muted" role="status">
          <Hourglass size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold text-ink">This event has ended</p>
            <p className="text-sm">Thanks to everyone who came. Keep an eye on {community?.name || 'the community'} for the next one.</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Main */}
        <div className="min-w-0 space-y-6">
          <InfoCard title="About this event" icon={CalendarDays}>
            {event.description ? (
              <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink/90">{event.description}</p>
            ) : flags.isCancelled || flags.isPast ? (
              <p className="text-[15px] text-muted">The organizer did not add a description for this event.</p>
            ) : (
              <p className="text-[15px] text-muted">The organizer has not added more details yet. RSVP and keep an eye on the community feed for updates.</p>
            )}
            <p className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-sm text-muted">
              <Clock size={15} className="shrink-0 text-brand-500" />
              <span>
                {fullDate(event.startDateTime)}
                {event.endDateTime
                  ? ` until ${isSameDay(new Date(event.startDateTime), new Date(event.endDateTime)) ? format(new Date(event.endDateTime), 'h:mm a') : fullDate(event.endDateTime)}`
                  : ''}
              </span>
            </p>
          </InfoCard>
          <LocationCard event={event} showLink={showLink} />
          <HostCard event={event} />
        </div>

        {/* Sidebar */}
        <aside className="order-first min-w-0 lg:order-none">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="card space-y-5 p-5 sm:p-6 lg:sticky lg:top-24"
          >
            <div className="flex items-center gap-4">
              <EventDateBadge date={event.startDateTime} size="lg" muted={flags.isPast || flags.isCancelled} />
              <div className="min-w-0">
                <p className="font-semibold leading-snug text-ink">{eventWhen(event.startDateTime, event.endDateTime)}</p>
                <p className={cn('mt-1 text-sm font-medium', flags.isLive ? 'text-emerald-600 dark:text-emerald-400' : flags.isCancelled ? 'text-rose-600 dark:text-rose-400' : 'text-muted')}>
                  {relativeLabel(event, flags)}
                </p>
              </div>
            </div>

            <RsvpButton event={event} size="lg" fullWidth />

            <div>
              <AttendanceMeter event={event} />
              {/* Spots only matter while people can still RSVP. */}
              {!flags.isCancelled && !flags.isPast && (
                <p className="mt-2 text-xs text-muted">
                  {flags.capacity > 0 ? (flags.spotsLeft > 0 ? `${flags.spotsLeft} ${flags.spotsLeft === 1 ? 'spot' : 'spots'} left` : 'No spots left') : 'Unlimited spots'}
                </p>
              )}
            </div>

            {showCalendar && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-subtle">Add to calendar</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" leftIcon={Download} onClick={addToCalendar}>
                    .ics file
                  </Button>
                  <Button variant="outline" size="sm" leftIcon={CalendarPlus} href={googleCalendarUrl(event, { showLink })}>
                    Google
                  </Button>
                </div>
              </div>
            )}

            <div className="border-t border-line pt-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">Who's going</p>
                {flags.count > 0 && (
                  <button type="button" onClick={() => setAttendeesOpen(true)} className="link inline-flex min-h-10 items-center text-sm">
                    See all
                  </button>
                )}
              </div>
              {preview.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {preview.slice(0, 12).map((person) => (
                    <li key={person._id}>
                      <Link to={`/u/${person._id}`} className="block rounded-full transition hover:scale-105 hover:ring-4 hover:ring-brand-500/20" aria-label={person.name || 'Member'}>
                        <Avatar user={person} size="md" />
                      </Link>
                    </li>
                  ))}
                  {flags.count > 12 && (
                    <li>
                      <button
                        type="button"
                        onClick={() => setAttendeesOpen(true)}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-3 text-xs font-bold text-muted transition hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                        aria-label="See all attendees"
                      >
                        +{Math.min(99, flags.count - 12)}
                      </button>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="text-sm text-muted">{flags.isCancelled || flags.isPast ? 'No one RSVPed to this event.' : 'No RSVPs yet. Be the first!'}</p>
              )}
            </div>

            {canEdit && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-5">
                <Button variant="outline" size="sm" leftIcon={Pencil} to={`/events/${event._id}/edit`} className="flex-1">
                  Edit event
                </Button>
                {!flags.isCancelled && !flags.isPast && (
                  <Button variant="danger-soft" size="sm" leftIcon={CalendarX} onClick={() => setConfirmOpen(true)} className="flex-1">
                    Cancel event
                  </Button>
                )}
              </div>
            )}
          </motion.div>
        </aside>
      </div>

      <AttendeesModal open={attendeesOpen} onClose={() => setAttendeesOpen(false)} event={event} />
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => !cancelMutation.isPending && cancelMutation.mutate()}
        loading={cancelMutation.isPending}
        title="Cancel this event?"
        description={`Everyone who RSVPed to "${event.title}" will be notified. You can bring it back later from the edit page if plans change.`}
        confirmLabel="Cancel event"
        cancelLabel="Keep event"
      />
    </div>
  );
}

export default function EventDetailPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: qk.event(id),
    queryFn: () => eventsApi.get(id),
    enabled: Boolean(id),
  });
  const status = query.error?.status;
  useDocumentTitle(query.data?.title || (status === 404 || status === 400 ? 'Event not found' : status === 403 ? 'Private event' : 'Event'));

  if (query.isPending) return <DetailSkeleton />;

  if (query.isError) {
    if (status === 404 || status === 400) {
      return (
        <FriendlyScreen icon={CalendarX} title="Event not found" description="This event may have been removed, or the link is not quite right. There are plenty of other gatherings waiting for you.">
          <Button to="/events" leftIcon={CalendarDays}>
            Your events
          </Button>
          <Button variant="outline" to="/explore" leftIcon={Compass}>
            Explore communities
          </Button>
        </FriendlyScreen>
      );
    }
    if (status === 403) {
      return (
        <FriendlyScreen icon={Lock} tone="teal" title="This event is members only" description={query.error?.message || 'This event belongs to a private community. Join the community to see its events.'}>
          <Button to="/explore" leftIcon={Compass}>
            Explore communities
          </Button>
          <Button variant="outline" to="/events" leftIcon={CalendarDays}>
            Your events
          </Button>
        </FriendlyScreen>
      );
    }
    return (
      <div className="card">
        <ErrorState error={query.error} onRetry={query.refetch} title="We couldn't load this event" />
      </div>
    );
  }

  return <EventDetail event={query.data} />;
}
