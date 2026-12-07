import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Crown, Home, Loader2, MapPin, Search, ShieldCheck, Users, X } from 'lucide-react';
import { communitiesApi, qk } from '@/api';
import { useDebounce, useDocumentTitle, flattenPages, nextPageParam, useInfiniteSentinel } from '@/hooks';
import { Avatar, EmptyState, ErrorState, FadeIn, Skeleton } from '@/components/ui';
import { LockedPanel, RoleBadge } from '@/components/community/CommunityBits';
import { JoinButton } from '@/components/community/JoinButton';
import { agoLabel } from '@/components/community/meta';
import { cn, formatCount } from '@/lib/utils';

const ROLE_FILTERS = [
  { value: '', label: 'All', icon: Users },
  { value: 'admin', label: 'Admins', icon: Crown },
  { value: 'moderator', label: 'Moderators', icon: ShieldCheck },
  { value: 'member', label: 'Members', icon: null },
];

const PAGE_SIZE = 20;

function MemberCard({ member, index }) {
  const u = member.user;
  const hometown = u?.hometown?.city || u?.hometown?.village || '';
  return (
    <FadeIn index={index % PAGE_SIZE} className="h-full">
      <div className="group relative flex h-full items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-(--shadow-soft)">
        <Avatar user={u || { name: 'Former member' }} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            {u ? (
              <Link
                to={`/u/${u._id}`}
                className="truncate text-[15px] font-bold text-ink outline-none after:absolute after:inset-0 after:rounded-2xl hover:text-brand-600 focus-visible:after:ring-2 focus-visible:after:ring-brand-500/60 dark:hover:text-brand-400"
              >
                {u.name}
              </Link>
            ) : (
              <span className="truncate text-[15px] font-bold text-muted">Former member</span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            {hometown && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <Home size={12} className="shrink-0 text-brand-500" />
                <span className="truncate">{hometown}</span>
              </span>
            )}
            {u?.currentCity && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin size={12} className="shrink-0 text-teal-500" />
                <span className="truncate">{u.currentCity}</span>
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <RoleBadge role={member.role} size="xs" showMember />
            {member.joinedAt && <span className="text-[11.5px] text-subtle">Joined {agoLabel(member.joinedAt)}</span>}
          </div>
        </div>
      </div>
    </FadeIn>
  );
}

function MemberSkeleton() {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4">
      <Skeleton className="h-14 w-14 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-4 w-16 rounded-full" />
      </div>
    </div>
  );
}

export default function CommunityMembers() {
  const data = useOutletContext();
  const community = data?.community;
  const permissions = data?.permissions || {};
  useDocumentTitle(community ? `Members of ${community.name}` : 'Members');

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const debounced = useDebounce(search.trim(), 350);
  const id = community?._id;
  const params = { status: 'approved', role, search: debounced };

  const query = useInfiniteQuery({
    queryKey: qk.members(id, params),
    queryFn: ({ pageParam }) => communitiesApi.members(id, { ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(id && permissions.canView),
    placeholderData: keepPreviousData,
  });
  const { data: pages, isLoading, isError, error, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, isPlaceholderData, isFetching } = query;
  const members = flattenPages(pages);
  const total = pages?.pages?.[0]?.meta?.total ?? 0;
  const sentinel = useInfiniteSentinel(() => hasNextPage && !isFetchingNextPage && !isPlaceholderData && fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError && !isPlaceholderData);

  if (!community) return null;
  if (!permissions.canView) {
    return <LockedPanel action={<JoinButton community={community} membership={data.membership} />} />;
  }

  const refreshing = (isPlaceholderData && isFetching) || search.trim() !== debounced;
  const filtered = Boolean(debounced || role);

  return (
    <div className="space-y-5">
      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-sans text-lg font-bold tracking-normal text-ink">Member directory</h2>
            <p className="text-sm text-muted" aria-live="polite">
              {isLoading ? 'Loading members' : `${formatCount(total)} ${total === 1 ? 'person' : 'people'}${filtered ? ' found' : ' from this community'}`}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members by name"
              aria-label="Search members by name"
              maxLength={80}
              autoComplete="off"
              enterKeyHint="search"
              className="h-11 w-full rounded-xl border border-line-strong bg-surface pl-10 pr-10 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15 [&::-webkit-search-cancel-button]:hidden"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2">
              {refreshing && search ? (
                <Loader2 size={16} className="mr-1.5 animate-spin text-brand-500" aria-label="Searching" />
              ) : search ? (
                <button type="button" onClick={() => setSearch('')} className="flex h-8 w-8 items-center justify-center rounded-lg text-subtle hover:bg-surface-2 hover:text-ink" aria-label="Clear search">
                  <X size={16} />
                </button>
              ) : null}
            </div>
          </div>
        </div>
        <div className="scrollbar-none -mx-1 mt-4 flex gap-2 overflow-x-auto px-1" role="radiogroup" aria-label="Filter by role">
          {ROLE_FILTERS.map((f) => {
            const active = role === f.value;
            return (
              <button
                key={f.value || 'all'}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setRole(f.value)}
                className={cn(
                  'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition',
                  active ? 'border-transparent bg-ink text-bg' : 'border-line-strong text-muted hover:border-ink/25 hover:text-ink'
                )}
              >
                {f.icon && <f.icon size={15} />}
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <MemberSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="card">
          <ErrorState error={error} onRetry={refetch} title="We couldn't load members" />
        </div>
      ) : members.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title={filtered ? 'No one matches that' : 'No members yet'}
            description={filtered ? 'Try a different name or role filter.' : 'Invite friends from home to be the first members of this community.'}
            action={
              filtered ? (
                <button
                  type="button"
                  className="link text-sm"
                  onClick={() => {
                    setSearch('');
                    setRole('');
                  }}
                >
                  Clear filters
                </button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className={cn('grid gap-3 transition-opacity sm:grid-cols-2', refreshing && 'opacity-60')}>
          {members.map((m, i) => (
            <MemberCard key={m._id} member={m} index={i} />
          ))}
          {isFetchingNextPage && Array.from({ length: 2 }, (_, i) => <MemberSkeleton key={`more-${i}`} />)}
        </div>
      )}
      <div ref={sentinel} className="h-px" aria-hidden="true" />
    </div>
  );
}
