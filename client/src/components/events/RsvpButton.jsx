import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ban, CalendarCheck, Check, Hourglass, Loader2, X } from 'lucide-react';
import { eventsApi, qk } from '@/api';
import { patchEntityInCaches, restoreCaches } from '@/lib/cache';
import { cn } from '@/lib/utils';
import { eventFlags, toggledRsvp } from './eventUtils';

const COLORS = ['#f05f2a', '#fb7f4d', '#06c4af', '#f59e0b', '#f43f5e', '#8b5cf6', '#10b981'];

function makeBurst() {
  return Array.from({ length: 18 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.5;
    const distance = 46 + Math.random() * 46;
    return {
      id: i,
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance - 12,
      rotate: (Math.random() - 0.5) * 540,
      color: COLORS[i % COLORS.length],
      size: 5 + Math.random() * 5,
      round: Math.random() > 0.5,
    };
  });
}

function ConfettiBurst({ burst }) {
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-0 w-0" aria-hidden="true">
      {burst.pieces.map((p) => (
        <motion.span
          key={`${burst.key}-${p.id}`}
          className="absolute block"
          style={{ width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color, borderRadius: p.round ? 999 : 2, left: -p.size / 2, top: -p.size / 2 }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.6, rotate: 0 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 26], opacity: [1, 1, 0], scale: 1, rotate: p.rotate }}
          transition={{ duration: 0.95, ease: 'easeOut', times: [0, 0.6, 1] }}
        />
      ))}
    </span>
  );
}

const sizes = {
  sm: 'h-10 px-4 text-sm gap-1.5 rounded-xl',
  md: 'h-11 px-5 text-sm gap-2 rounded-xl',
  lg: 'h-13 px-6 text-base gap-2 rounded-2xl',
};

/**
 * RSVP toggle with optimistic updates.
 * <RsvpButton event={event} size="sm|md|lg" fullWidth requiresJoin />
 * requiresJoin: the viewer is not an approved member (shows a hint instead of calling the API).
 */
export function RsvpButton({ event, size = 'md', fullWidth = false, requiresJoin = false, className }) {
  const queryClient = useQueryClient();
  const [burst, setBurst] = useState(null);
  const flags = eventFlags(event);
  const id = event?._id;
  const communityId = event?.community?._id;
  const communityName = event?.community?.name || 'this community';

  useEffect(() => {
    if (!burst) return undefined;
    const t = setTimeout(() => setBurst(null), 1100);
    return () => clearTimeout(t);
  }, [burst]);

  const mutation = useMutation({
    mutationFn: () => eventsApi.rsvp(id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: qk.event(id), exact: true });
      const snapshot = patchEntityInCaches(queryClient, id, toggledRsvp);
      return { snapshot };
    },
    onError: (err, _vars, ctx) => {
      restoreCaches(queryClient, ctx?.snapshot);
      if (err?.status === 403) toast.error(`Join ${communityName} to RSVP`);
      else toast.error(err?.message || 'We could not update your RSVP. Please try again.');
    },
    onSuccess: (data) => {
      const attending = Boolean(data?.attending);
      const attendeeCount = Math.max(0, Number(data?.attendeeCount) || 0);
      patchEntityInCaches(queryClient, id, (e) => ({
        isAttending: attending,
        attendeeCount,
        isFull: (Number(e.capacity) || 0) > 0 && attendeeCount >= e.capacity,
      }));
      if (attending) {
        setBurst({ key: Date.now(), pieces: makeBurst() });
        toast.success("You're going! We'll see you there", { description: event?.title });
      } else if (event?.status === 'cancelled') {
        toast('Your RSVP was removed', { description: 'This event was cancelled, so it will no longer show as one you are going to.' });
      } else {
        toast('Your RSVP was cancelled', { description: 'You can RSVP again any time before the event.' });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.event(id) });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      if (communityId) {
        queryClient.invalidateQueries({ queryKey: ['community', communityId, 'events'] });
      }
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  if (!event) return null;

  const base = cn(
    'relative inline-flex select-none items-center justify-center whitespace-nowrap font-semibold transition-colors duration-200',
    sizes[size] || sizes.md,
    fullWidth && 'w-full',
    className
  );
  const iconSize = size === 'lg' ? 20 : 17;

  if (flags.isCancelled) {
    // Attendees can still take themselves off a cancelled event that has not happened yet.
    if (event.isAttending && !flags.isPast) {
      const pending = mutation.isPending;
      return (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!pending) mutation.mutate();
          }}
          disabled={pending}
          aria-busy={pending || undefined}
          aria-label={`Remove your RSVP from ${event.title}. This event was cancelled`}
          className={cn(
            base,
            'border border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100 disabled:cursor-wait dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:border-rose-500/50 dark:hover:bg-rose-500/20'
          )}
        >
          {pending ? <Loader2 size={iconSize} className="animate-spin" /> : <X size={iconSize} strokeWidth={2.6} />}
          {size === 'sm' ? 'Remove RSVP' : 'Remove my RSVP'}
        </button>
      );
    }
    return (
      <button type="button" disabled className={cn(base, 'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300')}>
        <Ban size={iconSize} /> Cancelled
      </button>
    );
  }
  if (flags.isPast) {
    return (
      <button type="button" disabled className={cn(base, 'border border-line bg-surface-2 text-muted')}>
        <Hourglass size={iconSize} /> {event.isAttending ? 'You went' : 'Ended'}
      </button>
    );
  }
  if (flags.isFull && !event.isAttending) {
    return (
      <button type="button" disabled className={cn(base, 'border border-line bg-surface-2 text-muted')}>
        <X size={iconSize} /> Event full
      </button>
    );
  }

  const pending = mutation.isPending;
  const going = Boolean(event.isAttending);

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (pending) return;
    if (requiresJoin && !going) {
      toast.info(`Join ${communityName} to RSVP`, { description: 'Only members can RSVP to community events.' });
      return;
    }
    mutation.mutate();
  };

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={going}
      aria-busy={pending || undefined}
      aria-label={going ? 'You are going. Cancel RSVP' : `RSVP to ${event.title}`}
      whileTap={{ scale: 0.95 }}
      animate={burst ? { scale: [1, 1.1, 1] } : { scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 18 }}
      className={cn(
        base,
        'group/rsvp disabled:cursor-wait',
        going
          ? 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300'
          : 'bg-brand-gradient text-white shadow-(--shadow-glow) hover:brightness-110'
      )}
    >
      {burst && <ConfettiBurst burst={burst} />}
      {pending ? (
        <>
          <Loader2 size={iconSize} className="animate-spin" />
          <span>{going ? 'Going' : 'RSVP'}</span>
        </>
      ) : going ? (
        <span className="relative inline-grid place-items-center">
          <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5 transition-opacity duration-150 group-hover/rsvp:opacity-0">
            <Check size={iconSize} strokeWidth={2.6} /> Going
          </span>
          <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover/rsvp:opacity-100">
            <X size={iconSize} strokeWidth={2.6} /> Cancel RSVP
          </span>
        </span>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key="rsvp" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="inline-flex items-center gap-1.5">
            <CalendarCheck size={iconSize} /> RSVP
          </motion.span>
        </AnimatePresence>
      )}
    </motion.button>
  );
}

export default RsvpButton;
