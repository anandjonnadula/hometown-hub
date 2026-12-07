import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, CalendarDays, CalendarHeart, Compass, Hourglass, Sparkles } from 'lucide-react';
import { eventsApi, qk } from '@/api';
import { Button, EmptyState, ErrorState, FadeIn, PageHeader, Skeleton, Spinner, Tabs } from '@/components/ui';
import { EventCard, EventCardSkeleton, EventGrid } from '@/components/events/EventCard';
import { groupUpcoming } from '@/components/events/eventUtils';
import { flattenPages, nextPageParam, useDocumentTitle, useInfiniteSentinel } from '@/hooks';
import { pluralize } from '@/lib/utils';

/**
 * Tabs map to the API's filters. "Upcoming" leaves out cancelled events (they are listed under
 * "Past" with a Cancelled badge), so the list, its total and the group counts all agree.
 */
const TABS = [
  { value: 'upcoming', label: 'Upcoming', icon: CalendarDays, params: { when: 'upcoming' }, noun: ['upcoming event', 'upcoming events'] },
  { value: 'going', label: 'Going', icon: CalendarCheck, params: { when: 'upcoming', going: true }, noun: ['event you are going to', 'events you are going to'] },
  { value: 'past', label: 'Past', icon: Hourglass, params: { when: 'past' }, noun: ['past or cancelled event', 'past or cancelled events'] },
];
const TAB_BY_VALUE = Object.fromEntries(TABS.map((t) => [t.value, t]));

function SectionHeading({ title, count }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <h2 className="text-xl font-semibold text-ink sm:text-2xl">{title}</h2>
      <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold tabular-nums text-muted">{count}</span>
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </div>
  );
}

export default function MyEventsPage() {
  useDocumentTitle('Your events');
  // Tab lives in the URL (?tab=going) so reloads and back/forward keep it.
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TAB_BY_VALUE[searchParams.get('tab')] || TABS[0];
  const when = tab.value;
  const setWhen = (value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === TABS[0].value) next.delete('tab');
        else next.set('tab', value);
        return next;
      },
      { replace: true }
    );

  const query = useInfiniteQuery({
    queryKey: qk.myEvents(tab.params),
    queryFn: ({ pageParam }) => eventsApi.mine({ ...tab.params, page: pageParam, limit: 12 }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });

  const events = flattenPages(query.data).filter(Boolean);
  const total = query.data?.pages?.[0]?.meta?.total;
  const groups = when === 'past' ? [{ key: 'past', title: null, items: events }] : groupUpcoming(events);
  const sentinel = useInfiniteSentinel(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
  }, Boolean(query.hasNextPage) && !query.isFetchingNextPage && !query.isFetchNextPageError);

  let running = 0;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-5 py-7 shadow-(--shadow-soft) sm:px-8 sm:py-9">
        <div className="bg-mesh pointer-events-none absolute inset-0 opacity-90" aria-hidden="true" />
        <div className="pointer-events-none absolute -top-8 right-[15rem] hidden h-36 w-36 rotate-12 items-center justify-center rounded-[2.5rem] border border-brand-200/60 bg-brand-50/60 text-brand-400 lg:flex dark:border-brand-500/20 dark:bg-brand-500/10" aria-hidden="true">
          <CalendarHeart size={72} strokeWidth={1.2} />
        </div>
        <PageHeader
          className="relative"
          eyebrow="Events"
          icon={Sparkles}
          title="Your events"
          description="Meetups, festivals and get-togethers from all your hometown communities, in one place."
          actions={
            <Button variant="outline" to="/explore" leftIcon={Compass}>
              Find communities
            </Button>
          }
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={when} onChange={setWhen} items={TABS} variant="pill" className="w-full sm:w-fit" />
        {typeof total === 'number' && total > 0 && (
          <p className="text-sm text-muted">{pluralize(total, tab.noun[0], tab.noun[1])}</p>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={when} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          {query.isPending ? (
            <div>
              <Skeleton className="mb-4 h-7 w-40" />
              <EventGrid>
                {Array.from({ length: 6 }, (_, i) => (
                  <EventCardSkeleton key={i} />
                ))}
              </EventGrid>
            </div>
          ) : query.isError ? (
            <div className="card">
              <ErrorState error={query.error} onRetry={query.refetch} title="We couldn't load your events" />
            </div>
          ) : events.length === 0 ? (
            <div className="card bg-mesh">
              {when === 'upcoming' ? (
                <EmptyState
                  icon={CalendarHeart}
                  title="No upcoming events"
                  description="Join more hometown communities to discover meetups, festivals and cleanup drives near you."
                  action={
                    <Button to="/explore" leftIcon={Compass}>
                      Explore communities
                    </Button>
                  }
                />
              ) : when === 'going' ? (
                <EmptyState
                  icon={CalendarCheck}
                  title="You haven't RSVPed to anything yet"
                  description="RSVP to an upcoming event and it will be waiting for you here."
                  action={
                    <Button variant="outline" onClick={() => setWhen('upcoming')}>
                      Browse upcoming events
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={Hourglass}
                  title="No past events yet"
                  description="Events that wrap up or get cancelled will show up here."
                  action={
                    <Button variant="outline" onClick={() => setWhen('upcoming')}>
                      See upcoming events
                    </Button>
                  }
                />
              )}
            </div>
          ) : (
            <div className="space-y-10">
              {groups.map((group) => (
                <section key={group.key} aria-label={group.title || 'Past events'}>
                  {group.title && <SectionHeading title={group.title} count={group.items.length} />}
                  <EventGrid>
                    {group.items.map((event) => {
                      running += 1;
                      return (
                        <FadeIn key={event._id} index={(running - 1) % 12}>
                          <EventCard event={event} />
                        </FadeIn>
                      );
                    })}
                  </EventGrid>
                </section>
              ))}
              {query.isFetchingNextPage && (
                <div className="flex justify-center py-4">
                  <Spinner />
                </div>
              )}
              {!query.hasNextPage && events.length > 8 && <p className="text-center text-sm text-subtle">That is everything for now.</p>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <div ref={sentinel} className="h-px" aria-hidden="true" />
    </div>
  );
}
