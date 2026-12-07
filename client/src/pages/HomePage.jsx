import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  CircleCheck,
  CircleX,
  Compass,
  Hourglass,
  ImagePlus,
  MapPin,
  MoonStar,
  Newspaper,
  PenLine,
  Plus,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Users,
} from 'lucide-react';
import { communitiesApi, eventsApi, postsApi, qk, usersApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle, nextPageParam } from '@/hooks';
import { Avatar, Badge, Button, CommunityAvatar, EmptyState, ErrorState, FadeIn, Skeleton, Tabs } from '@/components/ui';
import { CommunityCard, CommunityCardSkeleton } from '@/components/community/CommunityCard';
import { EventCard, EventCardSkeleton } from '@/components/events/EventCard';
import { QuickPostModal } from '@/components/posts/QuickPostModal';
import { PostFeed } from '@/components/posts/PostFeed';
import { useMyMemberships } from '@/components/posts/postHelpers';
import { cn, placeLabel, pluralize } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return { text: 'Good morning', icon: Sunrise, tone: 'from-amber-400 to-brand-500' };
  if (h >= 12 && h < 17) return { text: 'Good afternoon', icon: Sun, tone: 'from-amber-300 to-amber-500' };
  if (h >= 17 && h < 21) return { text: 'Good evening', icon: Sunset, tone: 'from-brand-400 to-rose-500' };
  return { text: 'Good evening', icon: MoonStar, tone: 'from-violet-500 to-sky-600' };
}

function hometownName(user) {
  const h = user?.hometown || {};
  return h.village || h.city || h.district || '';
}

function SideCard({ title, action, children, className }) {
  return (
    <section className={cn('card overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
        <h2 className="font-sans text-[13px] font-bold uppercase tracking-[0.12em] text-subtle">{title}</h2>
        {action}
      </div>
      <div className="px-2 pb-3">{children}</div>
    </section>
  );
}

/** One-line "Couldn't load ... Retry" used in the rails and the mobile strip. */
function RetryLine({ children, onRetry, className }) {
  return (
    <p className={cn('px-2 py-3 text-sm text-muted', className)} role="alert">
      {children}{' '}
      <button type="button" className="link" onClick={() => onRetry()}>
        Retry
      </button>
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Feed widgets                                */
/* -------------------------------------------------------------------------- */

function Greeting({ user, communityCount, eventCount }) {
  const g = greetingFor();
  const Icon = g.icon;
  const first = (user?.name || '').trim().split(/\s+/)[0] || 'friend';
  const home = hometownName(user);
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <motion.header
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-(--shadow-soft) sm:p-7"
    >
      <div className="bg-mesh pointer-events-none absolute inset-0 opacity-90" aria-hidden="true" />
      <div className="bg-dots pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-40 [mask-image:radial-gradient(circle,black,transparent_70%)]" aria-hidden="true" />
      <div className="relative flex items-start gap-4">
        <motion.span
          initial={{ rotate: -20, scale: 0.6, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
          className={cn('hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br text-white shadow-(--shadow-glow) min-[420px]:flex', g.tone)}
          aria-hidden="true"
        >
          <Icon size={28} strokeWidth={2} />
        </motion.span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">{today}</p>
          <h1 className="mt-1 text-[1.7rem] font-semibold leading-tight text-ink sm:text-[2.1rem]">
            {g.text}, <span className="text-gradient">{first}</span>
          </h1>
          <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-muted">
            {home ? (
              <>
                Here's what's happening back home in <span className="font-semibold text-ink">{home}</span>
                {communityCount > 0 ? ` and across your ${pluralize(communityCount, 'community', 'communities')}.` : '.'}
              </>
            ) : communityCount > 0 ? (
              `Here's what's new across your ${pluralize(communityCount, 'community', 'communities')}.`
            ) : (
              'Find your hometown community and stay close to the people and places you love.'
            )}
          </p>
          {(communityCount > 0 || eventCount > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {communityCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-semibold text-ink backdrop-blur">
                  <Users size={13} className="text-teal-600 dark:text-teal-400" /> {pluralize(communityCount, 'community', 'communities')}
                </span>
              )}
              {eventCount > 0 && (
                <Link
                  to="/events"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-semibold text-ink backdrop-blur transition hover:border-brand-300"
                >
                  <CalendarDays size={13} className="text-brand-500" /> {pluralize(eventCount, 'upcoming event')}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.header>
  );
}

function ComposerPrompt({ user, onOpen }) {
  return (
    <div className="card flex items-center gap-3 p-3 sm:p-4">
      <Avatar user={user} size="md" />
      <button
        type="button"
        onClick={onOpen}
        className="h-11 min-w-0 flex-1 truncate rounded-2xl bg-surface-2 px-4 text-left text-[15px] text-subtle transition hover:bg-surface-3 hover:text-muted focus-visible:bg-surface-3"
      >
        Share an update with your hometown...
      </button>
      <button
        type="button"
        onClick={onOpen}
        className="hidden h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-teal-700 transition hover:bg-teal-50 sm:inline-flex dark:text-teal-300 dark:hover:bg-teal-500/10"
      >
        <ImagePlus size={18} /> Photo
      </button>
      <Button size="icon" onClick={onOpen} aria-label="Write a post" className="sm:hidden">
        <PenLine size={18} />
      </Button>
    </div>
  );
}

function MyCommunitiesList({ communities, isLoading, failed, onRetry }) {
  const shown = communities.slice(0, 8);
  return (
    <SideCard
      title="My communities"
      action={
        communities.length > 0 && (
          <Link to="/home?tab=communities" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
            See all
          </Link>
        )
      }
    >
      {isLoading ? (
        // Same row box as the real links (36px avatar + py-2), so nothing jumps when they arrive.
        <div aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 px-2 py-2">
              <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : failed ? (
        <RetryLine onRetry={onRetry}>Couldn't load your communities.</RetryLine>
      ) : shown.length === 0 ? (
        <p className="px-2 py-3 text-sm text-muted">You haven't joined any communities yet.</p>
      ) : (
        <ul>
          {shown.map((c) => {
            const role = c.myMembership?.role;
            return (
              <li key={c._id}>
                <Link to={`/c/${c.slug}`} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-surface-2">
                  <CommunityAvatar community={c} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink group-hover:text-brand-700 dark:group-hover:text-brand-300">{c.name}</span>
                    <span className="block truncate text-xs text-muted">{placeLabel(c.location, { short: true })}</span>
                  </span>
                  {(role === 'admin' || role === 'moderator') && (
                    <span className="shrink-0 rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      {role === 'admin' ? 'Admin' : 'Mod'}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-2 space-y-1.5 border-t border-line px-2 pt-3">
        <Button to="/explore" variant="soft" size="sm" leftIcon={Compass} className="w-full">
          Discover more
        </Button>
        <Button to="/communities/new" variant="ghost" size="sm" leftIcon={Plus} className="w-full text-muted">
          Request a community
        </Button>
      </div>
    </SideCard>
  );
}

function MobileCommunityStrip({ communities, isLoading, failed, onRetry }) {
  if (failed) {
    return (
      <div className="card lg:hidden">
        <RetryLine onRetry={onRetry} className="px-4">
          Couldn't load your communities.
        </RetryLine>
      </div>
    );
  }
  if (!isLoading && communities.length === 0) return null;
  return (
    <div className="lg:hidden">
      <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
        {isLoading
          ? [0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex w-[72px] shrink-0 flex-col items-center gap-2">
                <Skeleton className="h-14 w-14 rounded-2xl" />
                <Skeleton className="h-2.5 w-12" />
              </div>
            ))
          : communities.map((c) => (
              <Link key={c._id} to={`/c/${c.slug}`} className="group flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center">
                <span className="rounded-[18px] bg-linear-to-br from-brand-400 via-amber-400 to-teal-400 p-[2px] transition group-active:scale-95">
                  <span className="block rounded-2xl bg-bg p-[2px]">
                    <CommunityAvatar community={c} size={52} className="rounded-[14px]" />
                  </span>
                </span>
                <span className="line-clamp-2 w-full text-[11px] font-semibold leading-tight text-ink">{c.name}</span>
              </Link>
            ))}
        <Link to="/explore" className="group flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center">
          <span className="flex h-[60px] w-[60px] items-center justify-center rounded-[18px] border-2 border-dashed border-line-strong text-muted transition group-hover:border-brand-400 group-hover:text-brand-500">
            <Compass size={22} />
          </span>
          <span className="text-[11px] font-semibold leading-tight text-muted">Discover</span>
        </Link>
      </div>
    </div>
  );
}

function UpcomingEvents({ query, layout = 'rail' }) {
  const items = query.data?.items || [];
  if (layout === 'strip') {
    if (query.isLoading || query.isError || !items.length) return null;
    return (
      <section className="xl:hidden" aria-label="Upcoming events">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-sans text-sm font-bold text-ink">Upcoming events</h2>
          <Link to="/events" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
            See all
          </Link>
        </div>
        <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
          {items.map((e) => (
            <div key={e._id} className="w-[280px] shrink-0 snap-start">
              <EventCard event={e} variant="compact" />
            </div>
          ))}
        </div>
      </section>
    );
  }
  return (
    <SideCard
      title="Upcoming events"
      action={
        <Link to="/events" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
          See all
        </Link>
      }
    >
      {query.isLoading ? (
        // One placeholder per requested event (limit 4), boxed like CompactEventCard.
        <div className="space-y-2 px-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-transparent">
              <EventCardSkeleton variant="compact" />
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <RetryLine onRetry={query.refetch}>Couldn't load events.</RetryLine>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center px-3 py-5 text-center">
          <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2 text-brand-500">
            <CalendarDays size={18} />
          </span>
          <p className="text-sm font-semibold text-ink">No upcoming events</p>
          <p className="mt-0.5 text-xs text-muted">Meetups from your communities will show up here.</p>
        </div>
      ) : (
        <div className="space-y-2 px-2">
          {items.map((e, i) => (
            <FadeIn key={e._id} index={i}>
              <EventCard event={e} variant="compact" />
            </FadeIn>
          ))}
        </div>
      )}
    </SideCard>
  );
}

function SuggestedCommunities({ query, layout = 'rail' }) {
  const items = (Array.isArray(query.data) ? query.data : []).slice(0, 4);
  if (layout === 'strip') {
    if (query.isLoading || query.isError || !items.length) return null;
    return (
      <section className="card p-4 xl:hidden" aria-label="Suggested communities">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-1.5 font-sans text-sm font-bold text-ink">
            <Sparkles size={15} className="text-brand-500" /> Suggested for you
          </h2>
          <Link to="/explore" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
            Explore
          </Link>
        </div>
        <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
          {items.map((c) => (
            <div key={c._id} className="w-[260px] shrink-0 snap-start">
              <CommunityCard community={c} variant="compact" />
            </div>
          ))}
        </div>
      </section>
    );
  }
  return (
    <SideCard
      title="Suggested for you"
      action={
        <Link to="/explore" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
          Explore
        </Link>
      }
    >
      {query.isLoading ? (
        // Up to 4 suggestions are shown; the compact skeleton has the same box as the compact card.
        <div className="space-y-2 px-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <CommunityCardSkeleton key={i} variant="compact" />
          ))}
        </div>
      ) : query.isError ? (
        <RetryLine onRetry={query.refetch}>Couldn't load suggestions.</RetryLine>
      ) : items.length === 0 ? (
        <p className="px-2 py-3 text-sm text-muted">You've joined everything near you. Nice!</p>
      ) : (
        <div className="space-y-2 px-2">
          {items.map((c, i) => (
            <FadeIn key={c._id} index={i}>
              <CommunityCard community={c} variant="compact" />
            </FadeIn>
          ))}
        </div>
      )}
    </SideCard>
  );
}

function OnboardingEmpty() {
  const steps = [
    { icon: MapPin, title: 'Find your hometown', text: 'Search for your village, town or city.' },
    { icon: Users, title: 'Join the community', text: 'Meet neighbours near and far.' },
    { icon: Newspaper, title: 'Stay in the loop', text: 'News, help and events, all in one feed.' },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card relative overflow-hidden px-5 py-10 text-center sm:px-10"
    >
      <div className="bg-mesh pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="relative">
        <div className="relative mx-auto mb-6 h-24 w-24">
          <motion.span
            className="bg-brand-gradient absolute inset-0 rounded-[28px] shadow-(--shadow-glow)"
            animate={{ rotate: [0, 6, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-white">
            <Compass size={40} strokeWidth={1.8} />
          </span>
          <motion.span
            className="absolute -right-3 -top-2 flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500 text-white shadow-lg"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <MapPin size={18} />
          </motion.span>
        </div>
        <h2 className="text-2xl font-semibold text-ink sm:text-3xl">Your hometown is waiting</h2>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">
          Your feed fills up with updates once you join a community. It only takes a minute.
        </p>
        <ol className="mx-auto mt-7 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
          {steps.map((s, i) => (
            <FadeIn key={s.title} index={i + 1} as="li" className="rounded-2xl border border-line bg-surface/80 p-4 backdrop-blur">
              <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                <s.icon size={18} />
              </span>
              <p className="text-sm font-semibold text-ink">
                <span className="mr-1 text-subtle">{i + 1}.</span>
                {s.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{s.text}</p>
            </FadeIn>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Button to="/explore" size="lg" rightIcon={ArrowRight}>
            Explore communities
          </Button>
          <Button to="/communities/new" variant="outline" size="lg" leftIcon={Plus}>
            Request a community
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Feed tab                                  */
/* -------------------------------------------------------------------------- */

function FeedTab({ user, memberships, onCompose, tabs }) {
  const { communities, isLoading: communitiesLoading, canModerateIn } = memberships;
  // A failed request is not the same as "no communities": never show the new-user screen for it.
  const communitiesFailed = memberships.isError && !memberships.data;
  const retryCommunities = () => memberships.refetch();

  const feed = useInfiniteQuery({
    queryKey: qk.feed,
    queryFn: ({ pageParam }) => postsApi.feed({ page: pageParam, limit: 10 }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });

  const events = useQuery({
    queryKey: qk.myEvents({ when: 'upcoming', limit: 4 }),
    queryFn: () => eventsApi.mine({ when: 'upcoming', limit: 4 }),
    staleTime: 60_000,
  });

  const suggested = useQuery({
    queryKey: qk.suggested,
    queryFn: () => communitiesApi.suggested(),
    staleTime: 5 * 60_000,
  });

  const noCommunities = memberships.isSuccess && communities.length === 0;
  const eventCount = events.data?.meta?.total ?? (events.data?.items || []).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_320px]">
      {/* Left rail */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-4">
          <MyCommunitiesList communities={communities} isLoading={communitiesLoading} failed={communitiesFailed} onRetry={retryCommunities} />
        </div>
      </aside>

      {/* Center */}
      <div className="min-w-0 space-y-5">
        <Greeting user={user} communityCount={communities.length} eventCount={eventCount} />
        {tabs}
        <MobileCommunityStrip communities={communities} isLoading={communitiesLoading} failed={communitiesFailed} onRetry={retryCommunities} />
        {!noCommunities && !communitiesFailed && <ComposerPrompt user={user} onOpen={onCompose} />}
        {!noCommunities && <UpcomingEvents query={events} layout="strip" />}

        {/* Phones already get the retry line in the community strip above, so the full card is for wider screens. */}
        {communitiesFailed && (
          <div className="card hidden lg:block">
            <ErrorState error={memberships.error} onRetry={retryCommunities} title="We couldn't load your communities" />
          </div>
        )}

        {noCommunities ? (
          <>
            <OnboardingEmpty />
            <SuggestedCommunities query={suggested} layout="strip" />
          </>
        ) : (
          <PostFeed
            query={feed}
            cardProps={(post) => ({ showCommunity: true, canModerate: canModerateIn(post.community?._id) })}
            insertAfter={suggested.data?.length ? { index: 2, className: 'xl:hidden', node: <SuggestedCommunities query={suggested} layout="strip" /> } : undefined}
            empty={
              <div className="card">
                <EmptyState
                  icon={Newspaper}
                  title="It's quiet back home"
                  description="No posts in your communities yet. Start the conversation with a quick hello, a photo or a question."
                  action={
                    <>
                      <Button leftIcon={PenLine} onClick={onCompose}>
                        Write the first post
                      </Button>
                      <Button variant="outline" to="/explore" leftIcon={Compass}>
                        Find more communities
                      </Button>
                    </>
                  }
                />
              </div>
            }
          />
        )}
      </div>

      {/* Right rail */}
      <aside className="hidden xl:block">
        <div className="sticky top-24 space-y-4">
          <UpcomingEvents query={events} />
          <SuggestedCommunities query={suggested} />
          <p className="px-2 text-xs leading-relaxed text-subtle">
            Hometown Hub · Stay close to home, wherever life takes you.
          </p>
        </div>
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Communities tab                               */
/* -------------------------------------------------------------------------- */

const REQUEST_STATUS = {
  pending: { tone: 'amber', icon: Hourglass, label: 'Under review' },
  approved: { tone: 'green', icon: CircleCheck, label: 'Approved' },
  rejected: { tone: 'rose', icon: CircleX, label: 'Not approved' },
};

function GridSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <Skeleton className="aspect-[3/1] w-full rounded-none" />
          <div className="space-y-2.5 p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SectionHeading({ icon: Icon, title, count, description }) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2 text-xl font-semibold text-ink">
        {Icon && <Icon size={20} className="text-brand-500" />}
        {title}
        {count > 0 && <span className="rounded-full bg-surface-2 px-2 py-0.5 font-sans text-xs font-bold text-muted">{count}</span>}
      </h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
    </div>
  );
}

function CommunitiesTab({ memberships, tabs }) {
  const { communities, isLoading, isError, error, refetch } = memberships;

  const pending = useQuery({
    queryKey: qk.myCommunities('pending'),
    queryFn: () => usersApi.myCommunities('pending'),
    staleTime: 30_000,
  });
  const requests = useQuery({
    queryKey: qk.myCommunityRequests,
    queryFn: () => usersApi.myCommunityRequests(),
    staleTime: 30_000,
  });

  const pendingItems = Array.isArray(pending.data) ? pending.data : [];
  const requestItems = Array.isArray(requests.data) ? requests.data : [];

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="space-y-5">
        <motion.header initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
              <Users size={14} /> Your places
            </p>
            <h1 className="text-3xl font-semibold text-ink sm:text-4xl">Your communities</h1>
            <p className="mt-2 max-w-2xl text-[15px] text-muted">Every hometown you belong to, plus requests you are waiting on.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button to="/explore" variant="outline" leftIcon={Compass}>
              Discover
            </Button>
            <Button to="/communities/new" leftIcon={Plus}>
              Request a community
            </Button>
          </div>
        </motion.header>
        {tabs}
      </div>

      <section>
        <SectionHeading icon={Users} title="Joined" count={communities.length} />
        {isLoading ? (
          <GridSkeleton />
        ) : isError ? (
          <div className="card">
            <ErrorState error={error} onRetry={refetch} title="We couldn't load your communities" />
          </div>
        ) : communities.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Compass}
              title="No communities yet"
              description="Find your village, town or city and join to see local news, events and people from home."
              action={
                <Button to="/explore" rightIcon={ArrowRight}>
                  Explore communities
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {communities.map((c, i) => (
              <FadeIn key={c._id} index={i}>
                <CommunityCard community={c} />
              </FadeIn>
            ))}
          </div>
        )}
      </section>

      {(pending.isLoading || pendingItems.length > 0 || pending.isError) && (
        <section>
          <SectionHeading
            icon={Hourglass}
            title="Waiting for approval"
            count={pendingItems.length}
            description="Private communities review join requests. You'll get a notification when you're in."
          />
          {pending.isLoading ? (
            <GridSkeleton count={2} />
          ) : pending.isError ? (
            <div className="card">
              <ErrorState error={pending.error} onRetry={pending.refetch} />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {pendingItems.map((c, i) => (
                <FadeIn key={c._id} index={i}>
                  <CommunityCard community={c} />
                </FadeIn>
              ))}
            </div>
          )}
        </section>
      )}

      <section>
        <SectionHeading
          icon={Sparkles}
          title="Communities you requested"
          count={requestItems.length}
          description="New communities are reviewed by our team before they go live."
        />
        {requests.isLoading ? (
          <div className="space-y-3">
            {[0, 1].map((i) => (
              <div key={i} className="card flex items-center gap-4 p-4">
                <Skeleton className="h-14 w-14 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : requests.isError ? (
          <div className="card">
            <ErrorState error={requests.error} onRetry={requests.refetch} />
          </div>
        ) : requestItems.length === 0 ? (
          <div className="card flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
              <MapPin size={22} />
            </span>
            <div className="flex-1">
              <p className="font-semibold text-ink">Don't see your hometown?</p>
              <p className="mt-0.5 text-sm text-muted">Request a community for your village or town and become its first admin.</p>
            </div>
            <Button to="/communities/new" variant="soft" leftIcon={Plus}>
              Request a community
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {requestItems.map((c, i) => {
              const s = REQUEST_STATUS[c.status] || REQUEST_STATUS.pending;
              return (
                <FadeIn key={c._id} index={i} as="li">
                  <div className="card p-4">
                    <div className="flex items-start gap-4">
                      <CommunityAvatar community={c} size={56} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Link to={`/c/${c.slug}`} className="truncate font-semibold text-ink hover:underline">
                            {c.name}
                          </Link>
                          <Badge tone={s.tone} icon={s.icon}>
                            {s.label}
                          </Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted">
                          {[placeLabel(c.location, { short: true }), c.category].filter(Boolean).join(' · ')}
                        </p>
                        <p className="mt-0.5 text-xs text-subtle">
                          Requested on {new Date(c.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      </div>
                      {c.status === 'approved' && (
                        <Button to={`/c/${c.slug}`} size="sm" variant="outline" className="hidden sm:inline-flex" rightIcon={ArrowRight}>
                          Open
                        </Button>
                      )}
                    </div>
                    {c.status === 'rejected' && c.rejectionReason && (
                      <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">
                        <span className="font-semibold">Reason: </span>
                        {c.rejectionReason}
                      </div>
                    )}
                    {c.status === 'pending' && (
                      <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                        Our team usually reviews new communities within a day. We'll notify you as soon as it's decided.
                      </p>
                    )}
                  </div>
                </FadeIn>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    Page                                    */
/* -------------------------------------------------------------------------- */

export default function HomePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'communities' ? 'communities' : 'feed';
  const [composerOpen, setComposerOpen] = useState(false);
  const memberships = useMyMemberships();
  useDocumentTitle(tab === 'communities' ? 'Your communities' : 'Home');

  const tabItems = useMemo(
    () => [
      { value: 'feed', label: 'Feed', icon: Newspaper },
      { value: 'communities', label: 'My communities', icon: Users, count: memberships.communities.length || undefined },
    ],
    [memberships.communities.length]
  );

  const tabs = (
    <Tabs
      variant="pill"
      value={tab}
      items={tabItems}
      className="w-full sm:w-fit"
      onChange={(v) => {
        const next = new URLSearchParams(params);
        if (v === 'feed') next.delete('tab');
        else next.set('tab', v);
        setParams(next);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    />
  );

  return (
    <>
      {tab === 'communities' ? (
        <CommunitiesTab memberships={memberships} tabs={tabs} />
      ) : (
        <FeedTab user={user} memberships={memberships} tabs={tabs} onCompose={() => setComposerOpen(true)} />
      )}
      <QuickPostModal open={composerOpen} onClose={() => setComposerOpen(false)} />
    </>
  );
}
