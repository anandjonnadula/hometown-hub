import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { eventsApi, qk } from '@/api';
import { Avatar, Button, EmptyState, ErrorState, Modal, Skeleton, Spinner } from '@/components/ui';
import { flattenPages, nextPageParam, useInfiniteSentinel } from '@/hooks';
import { placeLabel, pluralize } from '@/lib/utils';

/** "See all" attendees list with infinite scroll. */
export function AttendeesModal({ open, onClose, event }) {
  const id = event?._id;
  const query = useInfiniteQuery({
    queryKey: qk.attendees(id),
    queryFn: ({ pageParam }) => eventsApi.attendees(id, { page: pageParam, limit: 30 }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(open && id),
  });
  const people = flattenPages(query.data).filter(Boolean);
  const total = query.data?.pages?.[0]?.meta?.total ?? event?.attendeeCount ?? 0;
  const sentinel = useInfiniteSentinel(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
  }, Boolean(open && query.hasNextPage) && !query.isFetchingNextPage && !query.isFetchNextPageError);

  return (
    <Modal open={open} onClose={onClose} title="Who's going" description={pluralize(total, 'person', 'people') + ' RSVPed'} size="sm">
      {query.isPending ? (
        <ul className="space-y-3 py-1" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </li>
          ))}
        </ul>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} className="py-8" />
      ) : people.length === 0 ? (
        <EmptyState compact icon={Users} title="No one yet" description="Be the first to RSVP and get the ball rolling." />
      ) : (
        <>
          <ul className="-mx-2 divide-y divide-line">
            {people.map((person) => {
              const where = placeLabel(person.hometown, { short: true }) || person.currentCity || '';
              return (
                <li key={person._id}>
                  <Link to={`/u/${person._id}`} onClick={onClose} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
                    <Avatar user={person} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{person.name || 'Former member'}</p>
                      {where && <p className="truncate text-xs text-muted">From {where}</p>}
                    </div>
                    {event?.createdBy?._id === person._id && (
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">Organizer</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div ref={sentinel} className="h-1" />
          {query.isFetchingNextPage && (
            <div className="flex justify-center py-3">
              <Spinner />
            </div>
          )}
          {query.hasNextPage && !query.isFetchingNextPage && (
            <div className="flex justify-center pt-3">
              <Button variant="ghost" size="sm" onClick={() => query.fetchNextPage()}>
                Show more
              </Button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

export default AttendeesModal;
