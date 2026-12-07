import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Ban, Clock, Flame, MapPin, Radio, Users, Video } from 'lucide-react';
import { AvatarStack, CommunityAvatar, Skeleton } from '@/components/ui';
import { cn, eventWhen, formatCount } from '@/lib/utils';
import { EventCover } from './EventCover';
import { EventDateBadge } from './EventDateBadge';
import { RsvpButton } from './RsvpButton';
import { eventFlags } from './eventUtils';

/** Solid pills that stay readable on top of any cover image, in both themes. */
function CoverPill({ tone, icon: Icon, children }) {
  const tones = {
    rose: 'bg-rose-600 text-white',
    amber: 'bg-amber-400 text-amber-950',
    teal: 'bg-teal-600 text-white',
    violet: 'bg-violet-600 text-white',
    live: 'bg-emerald-500 text-white',
    dark: 'bg-black/55 text-white backdrop-blur-md',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide shadow-sm', tones[tone])}>
      {Icon && <Icon size={12} strokeWidth={2.6} />}
      {children}
    </span>
  );
}

export function EventStatusPills({ event, className }) {
  const f = eventFlags(event);
  const pills = [];
  if (f.isCancelled) pills.push(<CoverPill key="c" tone="rose" icon={Ban}>Cancelled</CoverPill>);
  else if (f.isPast) pills.push(<CoverPill key="p" tone="dark">Ended</CoverPill>);
  else if (f.isLive) pills.push(<CoverPill key="l" tone="live" icon={Radio}>Happening now</CoverPill>);
  else if (f.isToday) pills.push(<CoverPill key="t" tone="amber" icon={Flame}>Today</CoverPill>);
  if (event?.isOnline) pills.push(<CoverPill key="o" tone="teal" icon={Video}>Online</CoverPill>);
  if (f.isFull && !f.isCancelled && !f.isPast) pills.push(<CoverPill key="f" tone="violet">Full</CoverPill>);
  if (!pills.length) return null;
  return <div className={cn('flex flex-wrap justify-end gap-1.5', className)}>{pills}</div>;
}

/**
 * "24 going of 50" + slim progress bar when there is a capacity.
 * Once an event is cancelled or over, capacity no longer matters: shows "24 went" / "2 RSVPed" only.
 */
export function AttendanceMeter({ event, className }) {
  const f = eventFlags(event);
  const closed = f.isCancelled || f.isPast;
  const showCapacity = f.capacity > 0 && !closed;
  const verb = f.isCancelled ? 'RSVPed' : f.isPast ? 'went' : 'going';
  const pct = showCapacity ? Math.min(100, Math.round((f.count / f.capacity) * 100)) : 0;
  const preview = Array.isArray(event?.attendeesPreview) ? event.attendeesPreview.filter(Boolean) : [];
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-center gap-2">
        {preview.length > 0 ? (
          <AvatarStack users={preview} max={3} size="xs" />
        ) : (
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
            <Users size={14} strokeWidth={2.4} />
          </span>
        )}
        <p className="truncate text-sm text-muted">
          <span className="font-bold text-ink tabular-nums">{formatCount(f.count)}</span> {verb}
          {showCapacity && <span className="tabular-nums"> of {formatCount(f.capacity)}</span>}
        </p>
      </div>
      {showCapacity && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={f.capacity} aria-valuenow={f.count} aria-label="Spots filled">
          <motion.div
            className={cn('h-full rounded-full', pct >= 100 ? 'bg-violet-500' : pct >= 80 ? 'bg-linear-to-r from-amber-400 to-rose-500' : 'bg-linear-to-r from-teal-500 to-brand-500')}
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </div>
      )}
    </div>
  );
}

function VenueLine({ event, className }) {
  const Icon = event?.isOnline ? Video : MapPin;
  const label = event?.isOnline ? 'Online event' : event?.venue || 'Venue to be announced';
  return (
    <p className={cn('flex min-w-0 items-center gap-2 text-sm text-muted', className)}>
      <Icon size={15} className="shrink-0 text-teal-600 dark:text-teal-400" />
      <span className="truncate">{label}</span>
    </p>
  );
}

function CompactEventCard({ event, showCommunity, preview }) {
  const f = eventFlags(event);
  const Wrapper = preview ? 'div' : Link;
  const wrapperProps = preview ? {} : { to: `/events/${event._id}` };
  return (
    <Wrapper
      {...wrapperProps}
      className="group flex items-center gap-3 rounded-2xl border border-transparent p-2.5 transition hover:border-line hover:bg-surface-2/70 focus-visible:border-line"
    >
      <EventDateBadge date={event.startDateTime} size="sm" muted={f.isPast || f.isCancelled} />
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-[15px] font-semibold text-ink transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-400', f.isCancelled && 'line-through decoration-rose-400/70')}>
          {event.title}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] text-muted">
          <Clock size={13} className="shrink-0" />
          <span className="truncate">{eventWhen(event.startDateTime, event.endDateTime)}</span>
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] text-muted">
          {event.isOnline ? <Video size={13} className="shrink-0" /> : <MapPin size={13} className="shrink-0" />}
          <span className="truncate">
            {event.isOnline ? 'Online event' : event.venue || 'Venue to be announced'}
            {showCommunity && event.community?.name ? ` · ${event.community.name}` : ''}
          </span>
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-right">
        {f.isCancelled ? (
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">Cancelled</span>
        ) : event.isAttending ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">Going</span>
        ) : null}
        <span className="flex items-center gap-1 text-xs font-semibold text-muted tabular-nums">
          <Users size={13} /> {formatCount(f.count)}
        </span>
      </div>
    </Wrapper>
  );
}

/**
 * <EventCard event variant="default|compact" showCommunity requiresJoin preview />
 * preview: static rendering (no links / RSVP calls), used by the event form live preview.
 */
export function EventCard({ event, variant = 'default', showCommunity = true, requiresJoin = false, preview = false, className }) {
  if (!event) return null;
  if (variant === 'compact') return <CompactEventCard event={event} showCommunity={showCommunity} preview={preview} />;

  const f = eventFlags(event);
  const community = event.community;

  return (
    <motion.article
      whileHover={preview ? undefined : { y: -4 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      className={cn(
        'card group relative flex h-full flex-col overflow-hidden transition-shadow duration-300 hover:shadow-(--shadow-lift)',
        f.isCancelled && 'opacity-90',
        className
      )}
    >
      <EventCover event={event} className="aspect-[16/9] w-full shrink-0" overlay={false}>
        <div className="absolute inset-0 bg-linear-to-t from-black/45 via-transparent to-black/10" />
        <EventDateBadge date={event.startDateTime} className="absolute bottom-3 left-3" muted={f.isPast || f.isCancelled} />
        <EventStatusPills event={event} className="absolute right-3 top-3 max-w-[70%]" />
      </EventCover>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {showCommunity && community?.name && (
          preview ? (
            <span className="mb-2 inline-flex max-w-full items-center gap-2 self-start text-xs font-semibold text-muted">
              <CommunityAvatar community={community} size={20} className="rounded-md" />
              <span className="truncate">{community.name}</span>
            </span>
          ) : (
            <Link
              to={`/c/${community.slug}`}
              className="relative z-10 mb-2 inline-flex max-w-full items-center gap-2 self-start rounded-full py-0.5 pr-2 text-xs font-semibold text-muted transition hover:text-brand-600 dark:hover:text-brand-400"
            >
              <CommunityAvatar community={community} size={20} className="rounded-md" />
              <span className="truncate">{community.name}</span>
            </Link>
          )
        )}

        <h3 className={cn('line-clamp-2 text-lg font-semibold leading-snug text-ink sm:text-xl', f.isCancelled && 'line-through decoration-rose-400/70 decoration-2')}>
          {preview ? (
            event.title
          ) : (
            <Link
              to={`/events/${event._id}`}
              className="transition-colors after:absolute after:inset-0 after:content-[''] hover:text-brand-600 focus-visible:outline-none dark:hover:text-brand-400"
            >
              {event.title}
            </Link>
          )}
        </h3>

        <div className="mt-3 space-y-1.5">
          <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-ink/80">
            <Clock size={15} className="shrink-0 text-brand-500" />
            <span className="truncate">{eventWhen(event.startDateTime, event.endDateTime)}</span>
          </p>
          <VenueLine event={event} />
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <AttendanceMeter event={event} className="flex-1" />
          <div className="relative z-10 shrink-0">
            {preview ? (
              <span className="bg-brand-gradient inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-white opacity-90">RSVP</span>
            ) : (
              <RsvpButton event={event} size="sm" requiresJoin={requiresJoin} />
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}

/** Layout-matching placeholder for EventCard. */
export function EventCardSkeleton({ variant = 'default' }) {
  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-3 p-2.5">
        <Skeleton className="h-[62px] w-12 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-2/5" />
        </div>
      </div>
    );
  }
  return (
    <div className="card overflow-hidden" aria-hidden="true">
      <Skeleton className="aspect-[16/9] w-full rounded-none" />
      <div className="space-y-3 p-4 sm:p-5">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex items-end justify-between pt-3">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

/** Responsive grid that adapts to its container width. */
export function EventGrid({ children, className }) {
  return <div className={cn('grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))]', className)}>{children}</div>;
}

export default EventCard;
