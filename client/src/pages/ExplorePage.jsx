import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, Clock, Compass, Flame, Loader2, MapPin, Plus, Search, Sparkles, TrendingUp, X } from 'lucide-react';
import { communitiesApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useDebounce, useDocumentTitle, flattenPages, nextPageParam, useInfiniteSentinel } from '@/hooks';
import { Button, EmptyState, ErrorState, FadeIn } from '@/components/ui';
import { CommunityCard, CommunityCardSkeleton } from '@/components/community/CommunityCard';
import { categoryMeta } from '@/components/community/meta';
import { cn, formatCount } from '@/lib/utils';

const SORTS = [
  { value: 'popular', label: 'Popular', icon: Flame },
  { value: 'newest', label: 'Newest', icon: Clock },
  { value: 'active', label: 'Active', icon: TrendingUp },
];

const PAGE_SIZE = 12;

/* ------------------------------------------------------------------ */
/* Suggested carousel                                                  */
/* ------------------------------------------------------------------ */

function SuggestedCarousel() {
  const scroller = useRef(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: qk.suggested,
    queryFn: communitiesApi.suggested,
    staleTime: 60_000,
  });
  const items = data || [];
  const hasMatches = items.some((c) => c.matchReason);

  if (isError || (!isLoading && !items.length)) return null;

  const scrollBy = (dir) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * Math.min(el.clientWidth * 0.85, 680), behavior: 'smooth' });
  };

  return (
    <section className="mb-10" aria-labelledby="suggested-heading">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-teal-700 dark:text-teal-300">
            <Sparkles size={14} /> Picked for you
          </p>
          <h2 id="suggested-heading" className="text-2xl font-semibold text-ink">
            {hasMatches ? 'Suggested for your hometown' : 'Popular communities to start with'}
          </h2>
        </div>
        <div className="hidden gap-2 sm:flex">
          <Button variant="outline" size="icon" onClick={() => scrollBy(-1)} aria-label="Scroll suggestions left">
            <ChevronLeft size={18} />
          </Button>
          <Button variant="outline" size="icon" onClick={() => scrollBy(1)} aria-label="Scroll suggestions right">
            <ChevronRight size={18} />
          </Button>
        </div>
      </div>
      <div
        ref={scroller}
        className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-4 pt-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
      >
        {isLoading
          ? Array.from({ length: 3 }, (_, i) => <CommunityCardSkeleton key={i} className="w-[82vw] max-w-[320px] shrink-0 snap-start" />)
          : items.map((c, i) => (
              <FadeIn key={c._id} index={i} className="w-[82vw] max-w-[320px] shrink-0 snap-start">
                <CommunityCard community={c} />
              </FadeIn>
            ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ExplorePage() {
  useDocumentTitle('Explore communities');
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();

  // The API rejects `search` over 100 characters, so cap deep links and pasted URLs too.
  const urlSearch = (params.get('search') || '').slice(0, 100).trim();
  const state = params.get('state') || '';
  const category = params.get('category') || '';
  const sort = SORTS.some((s) => s.value === params.get('sort')) ? params.get('sort') : 'popular';

  const [input, setInput] = useState(urlSearch);
  const debounced = useDebounce(input, 350);

  const updateParam = (key, value) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true }
    );
  };

  // Debounced input -> URL
  useEffect(() => {
    const term = debounced.trim();
    if (term !== urlSearch) updateParam('search', term);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // URL -> input (e.g. navbar search or back/forward)
  useEffect(() => {
    if (urlSearch !== debounced.trim()) setInput(urlSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSearch]);

  const filtersQuery = useQuery({ queryKey: qk.filters, queryFn: communitiesApi.filters, staleTime: 5 * 60_000 });
  const states = filtersQuery.data?.states || [];
  const categories = filtersQuery.data?.categories || [];

  const listParams = useMemo(() => ({ search: urlSearch, state, category, sort, limit: PAGE_SIZE }), [urlSearch, state, category, sort]);
  const query = useInfiniteQuery({
    queryKey: qk.communities(listParams),
    queryFn: ({ pageParam }) => communitiesApi.list({ ...listParams, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    placeholderData: keepPreviousData,
  });
  const { data, isLoading, isError, error, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, isPlaceholderData, isFetching } = query;
  const items = flattenPages(data);
  const total = data?.pages?.[0]?.meta?.total ?? 0;
  const sentinel = useInfiniteSentinel(() => hasNextPage && !isFetchingNextPage && !isPlaceholderData && fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError && !isPlaceholderData);

  const hasFilters = Boolean(urlSearch || state || category);
  const typing = input.trim() !== urlSearch;
  const refreshing = (isPlaceholderData && isFetching) || typing;

  const clearAll = () => {
    setInput('');
    setParams(sort !== 'popular' ? { sort } : {}, { replace: true });
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative -mt-2 mb-8 overflow-hidden rounded-3xl border border-line bg-surface px-5 py-10 shadow-(--shadow-soft) sm:px-10 sm:py-14 lg:py-16">
        <div className="bg-mesh pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 animate-float-slow rounded-full bg-brand-400/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 animate-float rounded-full bg-teal-400/20 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-3xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto mb-4 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-surface/70 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-700 backdrop-blur dark:border-brand-500/30 dark:text-brand-300"
          >
            <Compass size={14} /> Explore
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="text-4xl font-semibold leading-[1.05] text-ink sm:text-5xl lg:text-6xl"
          >
            Find your people, <span className="text-gradient italic">find your place</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.5 }}
            className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base"
          >
            Villages, towns, cities and diaspora circles. Search by name, district, state or a tag like <em>temple</em> or <em>jobs</em>.
          </motion.p>
          <motion.form
            role="search"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.5 }}
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('search', input.trim());
            }}
            className="relative mx-auto mt-8 max-w-xl"
          >
            <Search size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search Guntur, Nunna, Warangal..."
              aria-label="Search communities"
              maxLength={100}
              enterKeyHint="search"
              autoComplete="off"
              className="h-14 w-full rounded-2xl border border-line-strong bg-surface pl-13 pr-14 text-base text-ink shadow-(--shadow-lift) outline-none transition placeholder:text-subtle focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15 [&::-webkit-search-cancel-button]:hidden"
            />
            <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
              {refreshing && input ? (
                <Loader2 size={18} className="mr-1.5 animate-spin text-brand-500" aria-label="Searching" />
              ) : input ? (
                <button
                  type="button"
                  onClick={() => {
                    setInput('');
                    updateParam('search', '');
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-subtle transition hover:bg-surface-2 hover:text-ink"
                  aria-label="Clear search"
                >
                  <X size={18} />
                </button>
              ) : null}
            </div>
          </motion.form>
        </div>
      </section>

      {user && !hasFilters && <SuggestedCarousel />}

      {/* Filters */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-semibold text-ink">{hasFilters ? 'Results' : 'All communities'}</h2>
            {!isLoading && !isError && (
              <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-muted" aria-live="polite">
                {formatCount(total)} {total === 1 ? 'community' : 'communities'}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <MapPin size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <select
                value={state}
                onChange={(e) => updateParam('state', e.target.value)}
                aria-label="Filter by state"
                className="h-10 appearance-none rounded-xl border border-line-strong bg-surface pl-9 pr-9 text-sm font-semibold text-ink outline-none transition hover:border-ink/25 focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15"
              >
                <option value="">All states</option>
                {state && !states.includes(state) && <option value={state}>{state}</option>}
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-subtle" />
            </div>
            <div role="radiogroup" aria-label="Sort communities" className="flex rounded-xl bg-surface-2 p-1">
              {SORTS.map((s) => {
                const active = s.value === sort;
                return (
                  <button
                    key={s.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => updateParam('sort', s.value === 'popular' ? '' : s.value)}
                    className={cn('relative flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors [@media(pointer:coarse)]:h-10', active ? 'text-ink' : 'text-muted hover:text-ink')}
                  >
                    {active && <motion.span layoutId="explore-sort" className="absolute inset-0 rounded-lg bg-surface shadow-(--shadow-soft)" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                    <s.icon size={14} className="relative" />
                    <span className="relative">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {categories.length > 0 && (
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="radiogroup" aria-label="Filter by category">
            <CategoryChip active={!category} onClick={() => updateParam('category', '')} label="All" />
            {categories.map((c) => (
              <CategoryChip key={c} active={category.toLowerCase() === c.toLowerCase()} onClick={() => updateParam('category', category === c ? '' : c)} label={c} icon={categoryMeta(c).icon} />
            ))}
          </div>
        )}

        <AnimatePresence>
          {hasFilters && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Showing</span>
                {urlSearch && <ActiveFilter label={`"${urlSearch}"`} onRemove={() => { setInput(''); updateParam('search', ''); }} />}
                {state && <ActiveFilter label={state} onRemove={() => updateParam('state', '')} />}
                {category && <ActiveFilter label={category} onRemove={() => updateParam('category', '')} />}
                <button type="button" onClick={clearAll} className="link ml-1 text-sm">
                  Clear all
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <CommunityCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="card">
          <ErrorState error={error} onRetry={refetch} title="We couldn't load communities" />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={urlSearch ? Search : Compass}
            title="No communities match"
            description={
              urlSearch
                ? `Nobody has started a community for "${urlSearch}" yet. Be the first and bring your neighbours together.`
                : 'Try a different state or category, or clear your filters to see everything.'
            }
            action={
              <>
                {urlSearch && (
                  <Button to={`/communities/new?name=${encodeURIComponent(urlSearch)}`} leftIcon={Plus} className="h-auto min-h-11 whitespace-normal py-2.5 text-center">
                    Request "{urlSearch.length > 28 ? `${urlSearch.slice(0, 28)}...` : urlSearch}" as a new community
                  </Button>
                )}
                <Button variant="outline" onClick={clearAll}>
                  Clear filters
                </Button>
              </>
            }
          />
        </div>
      ) : (
        <>
          <div className={cn('grid gap-5 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-3', refreshing && 'opacity-60')}>
            {items.map((c, i) => (
              <FadeIn key={c._id} index={i % PAGE_SIZE}>
                <CommunityCard community={c} />
              </FadeIn>
            ))}
            {isFetchingNextPage && Array.from({ length: 3 }, (_, i) => <CommunityCardSkeleton key={`more-${i}`} />)}
          </div>
          {!hasNextPage && items.length > PAGE_SIZE / 2 && (
            <div className="mt-12 flex flex-col items-center gap-3 text-center">
              <p className="text-sm text-muted">You've seen them all. Can't find your hometown?</p>
              <Button variant="soft" leftIcon={Plus} to={urlSearch ? `/communities/new?name=${encodeURIComponent(urlSearch)}` : '/communities/new'}>
                Request a community
              </Button>
            </div>
          )}
        </>
      )}
      <div ref={sentinel} className="h-px" aria-hidden="true" />
    </div>
  );
}

function CategoryChip({ active, onClick, label, icon: Icon }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition',
        active
          ? 'border-transparent bg-ink text-bg shadow-(--shadow-soft)'
          : 'border-line-strong bg-surface text-muted hover:border-ink/25 hover:text-ink'
      )}
    >
      {Icon && <Icon size={15} />}
      {label}
    </button>
  );
}

function ActiveFilter({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1 font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
      {label}
      <button type="button" onClick={onRemove} className="relative flex h-6 w-6 items-center justify-center rounded-full transition after:absolute after:-inset-2 hover:bg-brand-100 dark:hover:bg-brand-500/25" aria-label={`Remove filter ${label}`}>
        <X size={13} />
      </button>
    </span>
  );
}
