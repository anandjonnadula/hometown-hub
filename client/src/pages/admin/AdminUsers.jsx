import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Ban, Building2, Crown, FileText, Ellipsis, Mail, MapPin, Shield, ShieldCheck, ShieldOff, User, UserCheck, Users, UserX } from 'lucide-react';
import { adminApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Dropdown,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  EmptyState,
  ErrorState,
  PageHeader,
} from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { patchEntityInCaches } from '@/lib/cache';
import { cn, formatCount, fullDate, placeLabel, timeAgo } from '@/lib/utils';
import { Pagination } from '@/components/admin/Pagination';
import { FilterChips, MiniStat, rowClass, SearchInput, SkeletonCards, SkeletonRows, TableCard, Td, Th } from '@/components/admin/AdminTable';
import { useLatest } from '@/components/admin/CommunityReview';
import { useDebouncedSearch, useUrlParams } from '@/components/admin/adminUtils';

const LIMIT = 12;

const ROLE_OPTIONS = [
  { value: '', label: 'All roles' },
  { value: 'user', label: 'Members', icon: User },
  { value: 'platform_admin', label: 'Platform admins', icon: Crown },
];
const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'active', label: 'Active', icon: UserCheck },
  { value: 'suspended', label: 'Suspended', icon: Ban },
];

const ACTIONS = {
  suspend: {
    patch: { status: 'suspended' },
    title: 'Suspend this account?',
    description: (u) => `${u.name} will be signed out of everything and won't be able to log in until reactivated.`,
    confirm: 'Suspend account',
    tone: 'danger',
    success: (u) => `${u.name} has been suspended`,
  },
  reactivate: {
    patch: { status: 'active' },
    title: 'Reactivate this account?',
    description: (u) => `${u.name} will be able to log in and take part in communities again.`,
    confirm: 'Reactivate',
    tone: 'primary',
    success: (u) => `${u.name} is active again`,
  },
  promote: {
    patch: { role: 'platform_admin' },
    title: 'Make platform admin?',
    description: (u) => `${u.name} will get full access to this console: approving communities, moderating reports and managing users.`,
    confirm: 'Make admin',
    tone: 'primary',
    success: (u) => `${u.name} is now a platform admin`,
  },
  demote: {
    patch: { role: 'user' },
    title: 'Remove admin role?',
    description: (u) => `${u.name} will lose access to the admin console and become a regular member.`,
    confirm: 'Remove admin role',
    tone: 'danger',
    success: (u) => `${u.name} is no longer a platform admin`,
  },
};

function RoleBadge({ role }) {
  return role === 'platform_admin' ? (
    <Badge tone="violet" icon={Crown}>
      Admin
    </Badge>
  ) : (
    <Badge tone="neutral" icon={User}>
      Member
    </Badge>
  );
}

function StatusBadge({ status }) {
  return status === 'suspended' ? (
    <Badge tone="rose" icon={Ban}>
      Suspended
    </Badge>
  ) : (
    <Badge tone="green" icon={UserCheck}>
      Active
    </Badge>
  );
}

function UserActions({ user, isSelf, onAction, busy }) {
  if (isSelf) {
    return (
      <span className="inline-flex h-9 items-center rounded-xl bg-surface-2 px-3 text-xs font-semibold text-muted" title="You can't change your own account here">
        You
      </span>
    );
  }
  const suspended = user.status === 'suspended';
  const admin = user.role === 'platform_admin';
  return (
    <Dropdown
      width="w-60"
      trigger={(open) => (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${user.name}`}
          aria-haspopup="menu"
          aria-expanded={open}
          loading={busy}
          className={cn('h-10 w-10', open && 'bg-surface-2')}
        >
          {!busy && <Ellipsis size={18} />}
        </Button>
      )}
    >
      <DropdownLabel>{user.name}</DropdownLabel>
      <DropdownItem icon={User} to={`/u/${user._id}`}>
        View profile
      </DropdownItem>
      {user.email && (
        <DropdownItem icon={Mail} onClick={() => window.open(`mailto:${user.email}`, '_self')}>
          Send email
        </DropdownItem>
      )}
      <DropdownSeparator />
      {admin ? (
        <DropdownItem icon={ShieldOff} onClick={() => onAction(user, 'demote')}>
          Remove admin role
        </DropdownItem>
      ) : (
        <DropdownItem icon={ShieldCheck} onClick={() => onAction(user, 'promote')}>
          Make platform admin
        </DropdownItem>
      )}
      {suspended ? (
        <DropdownItem icon={UserCheck} onClick={() => onAction(user, 'reactivate')}>
          Reactivate account
        </DropdownItem>
      ) : (
        <DropdownItem icon={UserX} danger onClick={() => onAction(user, 'suspend')}>
          Suspend account
        </DropdownItem>
      )}
    </Dropdown>
  );
}

export default function AdminUsers() {
  useDocumentTitle('Users · Admin');
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [state, update] = useUrlParams({ q: '', role: '', status: '', page: 1 }, { role: ['user', 'platform_admin'], status: ['active', 'suspended'] });
  const [search, setSearch] = useDebouncedSearch(state.q, update);

  const params = { search: state.q, role: state.role, status: state.status, page: state.page, limit: LIMIT };
  const query = useQuery({
    queryKey: qk.admin.users(params),
    queryFn: () => adminApi.users(params),
    placeholderData: (prev, prevQuery) => {
      const p = prevQuery?.queryKey?.[2] || {};
      const same = (p.search || '') === state.q && (p.role || '') === state.role && (p.status || '') === state.status;
      return same ? prev : undefined;
    },
  });
  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  useEffect(() => {
    if (meta && meta.totalPages >= 1 && state.page > meta.totalPages && !query.isFetching) update({ page: meta.totalPages });
  }, [meta, state.page, query.isFetching, update]);

  const [action, setAction] = useState(null); // { user, kind }
  const shownAction = useLatest(action);
  const config = shownAction ? ACTIONS[shownAction.kind] : null;

  const mutation = useMutation({
    mutationFn: ({ user, kind }) => adminApi.updateUser(user._id, ACTIONS[kind].patch),
    onSuccess: (updated, { user, kind }) => {
      patchEntityInCaches(qc, user._id, () => ({
        status: updated?.status ?? ACTIONS[kind].patch.status ?? user.status,
        role: updated?.role ?? ACTIONS[kind].patch.role ?? user.role,
      }));
      toast.success(ACTIONS[kind].success(user));
      setAction(null);
    },
    onError: (err) => toast.error(err.message || 'Could not update this account'),
    onSettled: (_d, _e, { user }) => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: qk.admin.stats });
      qc.invalidateQueries({ queryKey: ['users', user._id] });
    },
  });
  const busyId = mutation.isPending ? mutation.variables?.user?._id : null;

  const filtersActive = Boolean(state.q || state.role || state.status);
  const clearFilters = () => {
    setSearch('');
    update({ q: '', role: '', status: '', page: 1 });
  };
  const isInitial = query.isPending;
  const showEmpty = !isInitial && !query.isError && items.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        icon={Users}
        title="Users"
        description="Everyone who has joined Hometown Hub. Suspend bad actors, reactivate accounts and manage who can moderate the platform."
      />

      <div className="space-y-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name or email" label="Search users" className="w-full lg:max-w-md" />
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <FilterChips label="Filter by role" value={state.role} onChange={(v) => update({ role: v, page: 1 })} options={ROLE_OPTIONS} />
          <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
          <FilterChips label="Filter by status" value={state.status} onChange={(v) => update({ status: v, page: 1 })} options={STATUS_OPTIONS} />
        </div>
      </div>

      {query.isError && !query.data ? (
        <div className="card">
          <ErrorState error={query.error} onRetry={query.refetch} title="We couldn't load users" />
        </div>
      ) : showEmpty ? (
        <div className="card">
          <EmptyState
            icon={filtersActive ? Shield : Users}
            title={filtersActive ? 'No users match these filters' : 'No users yet'}
            description={filtersActive ? 'Try another search or loosen the role and status filters.' : 'People who sign up will be listed here.'}
            action={
              filtersActive ? (
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null
            }
          />
        </div>
      ) : (
        <>
          <TableCard busy={query.isPlaceholderData} cols={['26%', '13%', '8%', '7%', '10%', '11%', '17%', '72px']}>
            <thead>
              <tr>
                <Th>User</Th>
                <Th>Hometown</Th>
                <Th align="right">
                  <span className="inline-flex" title="Communities joined">
                    <Building2 size={14} aria-hidden="true" />
                    <span className="sr-only">Communities</span>
                  </span>
                </Th>
                <Th align="right">
                  <span className="inline-flex" title="Posts">
                    <FileText size={14} aria-hidden="true" />
                    <span className="sr-only">Posts</span>
                  </span>
                </Th>
                <Th>Joined</Th>
                <Th>Last active</Th>
                <Th>Role / status</Th>
                <Th align="right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {isInitial ? (
                <SkeletonRows columns={['avatar', 'w-24', 'w-8 ml-auto', 'w-8 ml-auto', 'w-14', 'w-14', 'w-20', 'actions']} />
              ) : (
                <AnimatePresence initial={false}>
                  {items.map((u, i) => {
                    const isSelf = me?._id === u._id;
                    return (
                      <motion.tr
                        key={u._id}
                        className={rowClass}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      >
                        <Td>
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar user={u} size="md" className={cn(u.status === 'suspended' && 'grayscale')} />
                            <div className="min-w-0">
                              <Link to={`/u/${u._id}`} className="flex items-center gap-1.5 font-semibold text-ink hover:text-brand-600 dark:hover:text-brand-400">
                                <span className="truncate">{u.name}</span>
                                {isSelf && <Badge tone="brand" size="xs">You</Badge>}
                              </Link>
                              <p className="truncate text-xs text-muted">{u.email}</p>
                            </div>
                          </div>
                        </Td>
                        <Td>
                          {u.hometown?.village || u.hometown?.city || u.hometown?.state ? (
                            <div className="min-w-0" title={placeLabel(u.hometown)}>
                              <p className="truncate font-medium text-ink">{u.hometown.village || u.hometown.city || u.hometown.state}</p>
                              {(u.hometown.village || u.hometown.city) && u.hometown.state && (
                                <p className="truncate text-xs text-muted">{u.hometown.state}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-subtle">Not set</span>
                          )}
                        </Td>
                        <Td align="right" className="font-semibold tabular-nums text-ink">
                          {formatCount(u.communityCount || 0)}
                        </Td>
                        <Td align="right" className="font-semibold tabular-nums text-ink">
                          {formatCount(u.postCount || 0)}
                        </Td>
                        <Td>
                          <span className="whitespace-nowrap text-muted" title={fullDate(u.createdAt)}>
                            {timeAgo(u.createdAt)}
                          </span>
                        </Td>
                        <Td>
                          <span className="whitespace-nowrap text-muted" title={u.lastActiveAt ? fullDate(u.lastActiveAt) : undefined}>
                            {u.lastActiveAt ? timeAgo(u.lastActiveAt) : 'Never'}
                          </span>
                        </Td>
                        <Td>
                          <div className="flex flex-wrap gap-1">
                            <RoleBadge role={u.role} />
                            <StatusBadge status={u.status} />
                          </div>
                        </Td>
                        <Td align="right">
                          <UserActions user={u} isSelf={isSelf} onAction={(usr, kind) => setAction({ user: usr, kind })} busy={busyId === u._id} />
                        </Td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              )}
            </tbody>
          </TableCard>

          {isInitial ? (
            <SkeletonCards />
          ) : (
            <div className={cn('grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:hidden', query.isPlaceholderData && 'opacity-60')}>
              {items.map((u, i) => {
                const isSelf = me?._id === u._id;
                return (
                  <motion.article
                    key={u._id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.04 } }}
                    className="card flex flex-col gap-4 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar user={u} size="lg" className={cn(u.status === 'suspended' && 'grayscale')} />
                      <div className="min-w-0 flex-1">
                        <Link to={`/u/${u._id}`} className="flex items-center gap-1.5 font-semibold text-ink hover:text-brand-600 dark:hover:text-brand-400">
                          <span className="truncate">{u.name}</span>
                          {isSelf && <Badge tone="brand" size="xs">You</Badge>}
                        </Link>
                        <p className="truncate text-sm text-muted">{u.email}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <RoleBadge role={u.role} />
                          <StatusBadge status={u.status} />
                        </div>
                      </div>
                      <UserActions user={u} isSelf={isSelf} onAction={(usr, kind) => setAction({ user: usr, kind })} busy={busyId === u._id} />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <MiniStat label="Communities">{formatCount(u.communityCount || 0)}</MiniStat>
                      <MiniStat label="Posts">{formatCount(u.postCount || 0)}</MiniStat>
                      <MiniStat label="Joined">{timeAgo(u.createdAt)}</MiniStat>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs text-muted">
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <MapPin size={13} className="shrink-0" />
                        <span className="truncate">{placeLabel(u.hometown, { short: true }) || 'Hometown not set'}</span>
                      </span>
                      <span className="shrink-0">Active {u.lastActiveAt ? timeAgo(u.lastActiveAt) : 'never'}</span>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}

          {meta && (
            <Pagination
              page={state.page}
              totalPages={meta.totalPages}
              total={meta.total}
              label={meta.total === 1 ? 'user' : 'users'}
              loading={query.isFetching && query.isPlaceholderData}
              onChange={(p) => update({ page: p })}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(action)}
        onClose={() => setAction(null)}
        onConfirm={() => action && !mutation.isPending && mutation.mutate(action)}
        title={config?.title}
        description={shownAction && config ? config.description(shownAction.user) : undefined}
        confirmLabel={config?.confirm}
        tone={config?.tone}
        loading={mutation.isPending}
      >
        {shownAction && (
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-3">
            <Avatar user={shownAction.user} size="md" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{shownAction.user.name}</p>
              <p className="truncate text-sm text-muted">{shownAction.user.email}</p>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
