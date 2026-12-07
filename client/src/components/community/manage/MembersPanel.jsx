import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Ban, Crown, Ellipsis, Loader2, Search, ShieldCheck, ShieldOff, Undo2, UserMinus, Users, X } from 'lucide-react';
import { communitiesApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { flattenPages, nextPageParam, useDebounce, useInfiniteSentinel } from '@/hooks';
import { Avatar, Badge, Button, ConfirmDialog, Dropdown, DropdownItem, DropdownLabel, DropdownSeparator, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { patchEntityInCaches } from '@/lib/cache';
import { cn, formatCount } from '@/lib/utils';
import { RoleBadge } from '../CommunityBits';
import { agoLabel } from '../meta';
import { MEMBER_PAGE_SIZE, refreshCommunity, removeFromInfiniteLists } from './shared';

const ROLE_OPTIONS = [
  { value: '', label: 'All roles' },
  { value: 'admin', label: 'Admins' },
  { value: 'moderator', label: 'Moderators' },
  { value: 'member', label: 'Members' },
];

/** Copy for actions that need confirmation. */
function confirmCopy(action, role, name, communityName) {
  switch (action) {
    case 'remove':
      return {
        title: `Remove ${name}?`,
        description: `${name} will be removed from ${communityName}. They can join again later unless you ban them.`,
        confirmLabel: 'Remove member',
        tone: 'danger',
      };
    case 'ban':
      return {
        title: `Ban ${name}?`,
        description: `${name} will be removed and won't be able to rejoin or view ${communityName} until you unban them.`,
        confirmLabel: 'Ban member',
        tone: 'danger',
      };
    case 'set_role':
      if (role === 'admin') {
        return {
          title: `Make ${name} an admin?`,
          description: 'Admins have full control: they can edit the community, manage moderators and other admins.',
          confirmLabel: 'Make admin',
          tone: 'primary',
        };
      }
      return null;
    default:
      return null;
  }
}

function successMessage(action, role, name) {
  if (action === 'set_role') {
    if (role === 'admin') return `${name} is now an admin`;
    if (role === 'moderator') return `${name} is now a moderator`;
    return `${name} is now a member`;
  }
  if (action === 'remove') return `${name} was removed`;
  if (action === 'ban') return `${name} was banned`;
  if (action === 'unban') return `${name} was unbanned`;
  return 'Done';
}

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 p-4">
      <Skeleton className="h-11 w-11 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-28" />
      </div>
      <Skeleton className="h-9 w-9 rounded-xl" />
    </div>
  );
}

export function MembersPanel({ community, permissions }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('approved');
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim(), 350);
  const [pendingConfirm, setPendingConfirm] = useState(null); // { member, action, role }
  const [confirmOpen, setConfirmOpen] = useState(false);

  const id = community._id;
  // The founder can't be demoted, removed or banned by other community admins (only platform admins).
  const founderId = String(community.createdBy?._id ?? community.createdBy ?? '');
  const isPlatformAdmin = user?.role === 'platform_admin';
  const prefix = ['community', id, 'members'];
  const params = { status, role: status === 'approved' ? role : '', search: debounced };

  const query = useInfiniteQuery({
    queryKey: qk.members(id, params),
    queryFn: ({ pageParam }) => communitiesApi.members(id, { ...params, page: pageParam, limit: MEMBER_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    placeholderData: keepPreviousData,
  });
  const { data, isLoading, isError, error, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, isPlaceholderData, isFetching } = query;
  const members = flattenPages(data);
  const total = data?.pages?.[0]?.meta?.total ?? 0;
  const sentinel = useInfiniteSentinel(() => hasNextPage && !isFetchingNextPage && !isPlaceholderData && fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError && !isPlaceholderData);

  const mutation = useMutation({
    mutationFn: ({ member, action, role: nextRole }) =>
      communitiesApi.updateMember(id, member.user._id, nextRole ? { action, role: nextRole } : { action }),
    onSuccess: (updated, { member, action, role: nextRole }) => {
      const name = member.user?.name || 'Member';
      if (action === 'set_role' && updated?._id) {
        patchEntityInCaches(queryClient, member._id, () => updated);
      } else {
        removeFromInfiniteLists(queryClient, prefix, member._id);
      }
      toast.success(successMessage(action, nextRole, name));
    },
    onError: (err) => toast.error(err?.message || "Couldn't update this member. Please try again."),
    onSettled: () => {
      setConfirmOpen(false);
      refreshCommunity(queryClient, community);
    },
  });

  const act = (member, action, nextRole) => {
    if (mutation.isPending) return;
    const copy = confirmCopy(action, nextRole, member.user?.name || 'this member', community.name);
    if (copy) {
      setPendingConfirm({ member, action, role: nextRole });
      setConfirmOpen(true);
    }
    else mutation.mutate({ member, action, role: nextRole });
  };

  const busyId = mutation.isPending ? mutation.variables?.member?._id : null;
  const confirm = pendingConfirm ? confirmCopy(pendingConfirm.action, pendingConfirm.role, pendingConfirm.member.user?.name || 'this member', community.name) : null;
  const refreshing = (isPlaceholderData && isFetching) || search.trim() !== debounced;

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div role="radiogroup" aria-label="Member status" className="flex shrink-0 rounded-xl bg-surface-2 p-1">
          {[
            { value: 'approved', label: 'Members', icon: Users },
            { value: 'banned', label: 'Banned', icon: Ban },
          ].map((s) => {
            const active = status === s.value;
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setStatus(s.value)}
                className={cn('relative flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors', active ? 'text-ink' : 'text-muted hover:text-ink')}
              >
                {active && <motion.span layoutId="manage-member-status" className="absolute inset-0 rounded-lg bg-surface shadow-(--shadow-soft)" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <s.icon size={15} className="relative" />
                <span className="relative">{s.label}</span>
              </button>
            );
          })}
        </div>
        <div className="relative min-w-0 flex-1">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name"
            aria-label="Search members by name"
            maxLength={80}
            autoComplete="off"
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
        {status === 'approved' && (
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Filter by role"
            className="h-11 shrink-0 rounded-xl border border-line-strong bg-surface px-3 text-sm font-semibold text-ink outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15"
          >
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value || 'all'} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {!isLoading && !isError && (
        <p className="px-1 text-sm text-muted" aria-live="polite">
          {formatCount(total)} {status === 'banned' ? (total === 1 ? 'banned person' : 'banned people') : total === 1 ? 'member' : 'members'}
          {!permissions.isAdmin && status === 'approved' && <span className="text-subtle"> · Moderators can manage regular members. Ask an admin to change roles.</span>}
        </p>
      )}

      {isLoading ? (
        <div className="card divide-y divide-line">
          {Array.from({ length: 5 }, (_, i) => (
            <RowSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="card">
          <ErrorState error={error} onRetry={refetch} title="We couldn't load members" />
        </div>
      ) : members.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={status === 'banned' ? ShieldCheck : Users}
            title={debounced || role ? 'No one matches that' : status === 'banned' ? 'No banned members' : 'No members yet'}
            description={
              debounced || role
                ? 'Try a different name or role.'
                : status === 'banned'
                  ? "Nobody has been banned. Let's keep it that way."
                  : 'Share the community link to welcome your first members.'
            }
            compact
          />
        </div>
      ) : (
        <ul className={cn('card divide-y divide-line transition-opacity', refreshing && 'opacity-60')}>
          <AnimatePresence initial={false}>
            {members.map((m) => {
              const u = m.user;
              const isSelf = u && user && String(u._id) === String(user._id);
              const isFounder = Boolean(u && founderId) && String(u._id) === founderId;
              const canAct = Boolean(u) && !isSelf && (!isFounder || isPlatformAdmin) && (permissions.isAdmin || m.role === 'member');
              const busy = busyId === m._id;
              return (
                <motion.li
                  key={m._id}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, x: 30, transition: { duration: 0.2 } }}
                  className="relative flex items-center gap-3 p-4 focus-within:z-10"
                >
                  <Avatar user={u || { name: 'Former member' }} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      {u ? (
                        <Link to={`/u/${u._id}`} className="truncate font-bold text-ink hover:text-brand-600 dark:hover:text-brand-400">
                          {u.name}
                        </Link>
                      ) : (
                        <span className="font-bold text-muted">Former member</span>
                      )}
                      {isSelf && <Badge size="xs">You</Badge>}
                      {isFounder && (
                        <Badge size="xs" tone="amber">
                          Founder
                        </Badge>
                      )}
                      {status === 'approved' ? <RoleBadge role={m.role} size="xs" /> : <Badge tone="rose" icon={Ban} size="xs">Banned</Badge>}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {status === 'approved' && m.joinedAt ? `Joined ${agoLabel(m.joinedAt)}` : u?.currentCity ? `Lives in ${u.currentCity}` : ' '}
                      {status === 'approved' && u?.currentCity ? ` · Lives in ${u.currentCity}` : ''}
                    </p>
                  </div>

                  {status === 'banned' ? (
                    <Button size="sm" variant="outline" leftIcon={Undo2} loading={busy} disabled={!u || Boolean(busyId)} onClick={() => act(m, 'unban')}>
                      Unban
                    </Button>
                  ) : canAct ? (
                    busy ? (
                      <span className="flex h-10 w-10 items-center justify-center">
                        <Loader2 size={18} className="animate-spin text-brand-500" aria-label="Updating" />
                      </span>
                    ) : (
                      <Dropdown
                        width="w-60"
                        trigger={(open) => (
                          <Button variant="ghost" size="icon" aria-label={`Actions for ${u.name}`} aria-expanded={open} className={cn(open && 'bg-surface-2')}>
                            <Ellipsis size={18} />
                          </Button>
                        )}
                      >
                        {permissions.isAdmin && (
                          <>
                            <DropdownLabel>Role</DropdownLabel>
                            {m.role !== 'moderator' && (
                              <DropdownItem icon={ShieldCheck} onClick={() => act(m, 'set_role', 'moderator')}>
                                {m.role === 'admin' ? 'Change to moderator' : 'Make moderator'}
                              </DropdownItem>
                            )}
                            {m.role !== 'admin' && (
                              <DropdownItem icon={Crown} onClick={() => act(m, 'set_role', 'admin')}>
                                Make admin
                              </DropdownItem>
                            )}
                            {m.role !== 'member' && (
                              <DropdownItem icon={ShieldOff} onClick={() => act(m, 'set_role', 'member')}>
                                Demote to member
                              </DropdownItem>
                            )}
                            <DropdownSeparator />
                          </>
                        )}
                        <DropdownItem icon={UserMinus} danger onClick={() => act(m, 'remove')}>
                          Remove from community
                        </DropdownItem>
                        <DropdownItem icon={Ban} danger onClick={() => act(m, 'ban')}>
                          Ban
                        </DropdownItem>
                      </Dropdown>
                    )
                  ) : (
                    <span className="w-10" aria-hidden="true" />
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
          {isFetchingNextPage && <RowSkeleton />}
        </ul>
      )}
      <div ref={sentinel} className="h-px" aria-hidden="true" />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => !mutation.isPending && setConfirmOpen(false)}
        onConfirm={() => pendingConfirm && !mutation.isPending && mutation.mutate(pendingConfirm)}
        loading={mutation.isPending}
        title={confirm?.title}
        description={confirm?.description}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone}
      />
    </div>
  );
}
