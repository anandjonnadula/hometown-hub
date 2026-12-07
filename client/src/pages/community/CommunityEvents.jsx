import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, CalendarPlus, Hourglass, Lock, PartyPopper } from 'lucide-react';
import { eventsApi, qk } from '@/api';
import { Button, EmptyState, ErrorState, FadeIn, Spinner, Tabs } from '@/components/ui';
import { EventCard, EventCardSkeleton, EventGrid } from '@/components/events/EventCard';
import { JoinButton } from '@/components/community/JoinButton';
import { flattenPages, nextPageParam, useDocumentTitle, useInfiniteSentinel } from '@/hooks';

const TABS = [
  { value: 'upcoming', label: 'Upcoming', icon: CalendarDays },
  { value: 'past', label: 'Past', icon: Hourglass },
];

export default function CommunityEvents() {
  const ctx = useOutletContext() || {};
  const { community, membership, permissions } = ctx;
  // Upcoming/Past lives in the URL (?when=past) so back, reload and shared links keep it.
  const [params, setParams] = useSearchParams();
  const when = params.get('when') === 'past' ? 'past' : 'upcoming';
  const setWhen = (value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === 'past') next.set('when', 'past');
        else next.delete('when');
        return next;
      },
      { replace: true }
    );
  const canView = Boolean(permissions?.canView);
  const canPost = Boolean(permissions?.canPost);
  useDocumentTitle(community?.name ? `Events · ${community.name}` : 'Events');

  const query = useInfiniteQuery({
    queryKey: qk.communityEvents(community?._id, { when }),
    queryFn: ({ pageParam }) => eventsApi.list(community._id, { when, page: pageParam, limit: 9 }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(community?._id && canView),
  });

  const events = flattenPages(query.data).filter(Boolean);
  const sentinel = useInfiniteSentinel(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
  }, Boolean(query.hasNextPage) && !query.isFetchingNextPage && !query.isFetchNextPageError);

  if (!community) {
    return (
      <EventGrid>
        {Array.from({ length: 3 }, (_, i) => (
          <EventCardSkeleton key={i} />
        ))}
      </EventGrid>
    );
  }

  if (!canView) {
    return (
      <div className="card overflow-hidden">
        <EmptyState
          icon={Lock}
          title="This community is private"
          description={`Join ${community.name} to see its meetups, festivals and get-togethers.`}
          action={<JoinButton community={community} membership={membership} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold text-ink">Events</h2>
          <p className="mt-1 text-sm text-muted">Meetups, festivals and get-togethers from {community.name}.</p>
        </div>
        {canPost && (
          <Button to={`/c/${community.slug}/events/new`} leftIcon={CalendarPlus} className="self-start sm:self-auto">
            Create event
          </Button>
        )}
      </div>

      <Tabs value={when} onChange={setWhen} items={TABS} variant="pill" className="w-full sm:w-fit" />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={when} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          {query.isPending ? (
            <EventGrid>
              {Array.from({ length: 6 }, (_, i) => (
                <EventCardSkeleton key={i} />
              ))}
            </EventGrid>
          ) : query.isError ? (
            <div className="card">
              <ErrorState error={query.error} onRetry={query.refetch} title="We couldn't load events" />
            </div>
          ) : events.length === 0 ? (
            <div className="card bg-mesh">
              {when === 'upcoming' ? (
                <EmptyState
                  icon={PartyPopper}
                  title="No upcoming events"
                  description={canPost ? 'Be the first to plan a meetup! A chai catch-up, a cleanup drive or a festival celebration all count.' : 'Nothing planned just yet. Check back soon for meetups and celebrations.'}
                  action={
                    canPost ? (
                      <Button to={`/c/${community.slug}/events/new`} leftIcon={CalendarPlus}>
                        Plan a meetup
                      </Button>
                    ) : (
                      <JoinButton community={community} membership={membership} />
                    )
                  }
                />
              ) : (
                <EmptyState
                  icon={Hourglass}
                  title="No past events yet"
                  description="Once events wrap up, they will be remembered here."
                  action={
                    <Button variant="outline" onClick={() => setWhen('upcoming')}>
                      See upcoming events
                    </Button>
                  }
                />
              )}
            </div>
          ) : (
            <>
              <EventGrid>
                {events.map((event, i) => (
                  <FadeIn key={event._id} index={i % 9}>
                    <EventCard event={event} showCommunity={false} requiresJoin={!canPost} />
                  </FadeIn>
                ))}
              </EventGrid>
              {query.isFetchingNextPage && (
                <div className="flex justify-center py-6">
                  <Spinner />
                </div>
              )}
              {!query.hasNextPage && events.length > 6 && (
                <p className="py-6 text-center text-sm text-subtle">You have seen all {when} events.</p>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
      {/* Kept outside the animated container so the observer always watches a mounted node. */}
      <div ref={sentinel} className="h-px" aria-hidden="true" />
    </div>
  );
}
