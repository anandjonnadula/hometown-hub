import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Check,
  CircleCheck,
  CircleX,
  ExternalLink,
  Eye,
  Hourglass,
  Layers,
  Lock,
  SearchX,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { adminApi, qk } from '@/api';
import { Avatar, Badge, Button, CommunityAvatar, EmptyState, ErrorState, PageHeader, Tabs } from '@/components/ui';
import { useDocumentTitle, useMediaQuery } from '@/hooks';
import { cn, formatCount, fullDate, placeLabel, timeAgo } from '@/lib/utils';
import { Pagination } from '@/components/admin/Pagination';
import { MiniStat, rowClass, SearchInput, SkeletonCards, SkeletonRows, TableCard, Td, Th } from '@/components/admin/AdminTable';
import { COMMUNITY_STATUS, useDebouncedSearch, useUrlParams } from '@/components/admin/adminUtils';
import {
  CommunityDetailModal,
  DeleteCommunityDialog,
  isAlreadyReviewed,
  RejectModal,
  useDeleteCommunity,
  useReviewCommunity,
} from '@/components/admin/CommunityReview';

const LIMIT = 10;

const EMPTY = {
  pending: { icon: CircleCheck, title: 'All caught up', description: 'No communities are waiting for review. New requests will land here.' },
  approved: { icon: Building2, title: 'No approved communities yet', description: 'Approve a pending request and it will show up here.' },
  rejected: { icon: CircleX, title: 'Nothing rejected', description: 'Communities you turn down will be listed here with the reason.' },
  all: { icon: Layers, title: 'No communities yet', description: 'Community requests from members will appear here.' },
};

function Requester({ user, compact = false }) {
  if (!user || typeof user !== 'object') return <span className="text-sm text-muted">Former member</span>;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar user={user} size={compact ? 'xs' : 'sm'} />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
        {!compact && user.email && <p className="truncate text-xs text-muted">{user.email}</p>}
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const meta = COMMUNITY_STATUS[status] || COMMUNITY_STATUS.pending;
  const Icon = status === 'approved' ? CircleCheck : status === 'rejected' ? CircleX : Hourglass;
  return (
    <Badge tone={meta.tone} icon={Icon}>
      {meta.label}
    </Badge>
  );
}

export default function AdminCommunities() {
  useDocumentTitle('Communities · Admin');
  const [state, update] = useUrlParams({ status: 'pending', q: '', page: 1 }, { status: ['pending', 'approved', 'rejected', 'all'] });
  const [search, setSearch] = useDebouncedSearch(state.q, update);

  const params = { status: state.status, search: state.q, page: state.page, limit: LIMIT };
  const query = useQuery({
    queryKey: qk.admin.communities(params),
    queryFn: () => adminApi.communities(params),
    // Keep the old page visible while paging; show skeletons when switching tab or search.
    placeholderData: (prev, prevQuery) => {
      const p = prevQuery?.queryKey?.[2] || {};
      return p.status === state.status && (p.search || '') === state.q ? prev : undefined;
    },
  });
  const { data: stats } = useQuery({ queryKey: qk.admin.stats, queryFn: adminApi.stats, staleTime: 30_000 });

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  // If the current page no longer exists (e.g. after approving its last row), step back.
  useEffect(() => {
    if (meta && meta.totalPages >= 1 && state.page > meta.totalPages && !query.isFetching) update({ page: meta.totalPages });
  }, [meta, state.page, query.isFetching, update]);

  const review = useReviewCommunity();
  const remove = useDeleteCommunity();
  const [detail, setDetail] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const busyId = review.isPending ? review.variables?.community?._id : null;

  const approve = (c, { fromDetail = false } = {}) => {
    if (busyId === c._id) return;
    review.mutate({ community: c, status: 'approved' }, { onSuccess: () => fromDetail && setDetail(null) });
  };
  const openReject = (c) => {
    setDetail(null);
    setRejecting(c);
  };
  const openDelete = (c) => {
    setDetail(null);
    setDeleting(c);
  };

  const tabs = [
    { value: 'pending', label: 'Pending', icon: Hourglass, count: stats?.totals?.pendingCommunities },
    { value: 'approved', label: 'Approved', icon: CircleCheck },
    { value: 'rejected', label: 'Rejected', icon: CircleX },
    { value: 'all', label: 'All', icon: Layers },
  ];

  const wide = useMediaQuery('(min-width: 1536px)');
  const showStatus = state.status === 'all';
  const tableCols = wide
    ? showStatus
      ? ['24%', '11%', '19%', '8%', '9%', '12%', '17%']
      : ['28%', '12%', '22%', '9%', '11%', '18%']
    : showStatus
      ? ['27%', '22%', '9%', '10%', '13%', '19%']
      : ['32%', '26%', '10%', '12%', '20%'];

  const empty = EMPTY[state.status] || EMPTY.all;
  const isInitial = query.isPending;
  const showEmpty = !isInitial && !query.isError && items.length === 0;

  const rowActions = (c, mobile = false) => {
    const pending = busyId === c._id;
    const size = mobile ? 'md' : 'sm';
    const grow = mobile ? 'flex-1' : '';
    if (c.status === 'approved') {
      return (
        <>
          <Button variant="outline" size={size} to={`/c/${c.slug}`} leftIcon={ExternalLink} className={grow}>
            View
          </Button>
          <Button variant="danger-soft" size={mobile ? 'icon' : 'icon-sm'} onClick={() => openDelete(c)} aria-label={`Delete ${c.name}`} className={mobile ? 'h-11 w-11' : 'h-9 w-9'}>
            <Trash2 size={16} />
          </Button>
        </>
      );
    }
    return (
      <>
        <Button size={size} leftIcon={Check} onClick={() => approve(c)} loading={pending} className={mobile ? grow : 'px-3'} aria-label={`Approve ${c.name}`}>
          Approve
        </Button>
        {c.status === 'pending' ? (
          mobile ? (
            <Button variant="danger-soft" size={size} leftIcon={X} onClick={() => openReject(c)} disabled={pending} className={grow} aria-label={`Reject ${c.name}`}>
              Reject
            </Button>
          ) : (
            <Button variant="danger-soft" size="icon-sm" onClick={() => openReject(c)} disabled={pending} aria-label={`Reject ${c.name}`} title="Reject" className="h-9 w-9">
              <X size={16} />
            </Button>
          )
        ) : (
          <Button variant="danger-soft" size={mobile ? 'icon' : 'icon-sm'} onClick={() => openDelete(c)} aria-label={`Delete ${c.name}`} disabled={pending} className={mobile ? 'h-11 w-11' : 'h-9 w-9'}>
            <Trash2 size={16} />
          </Button>
        )}
      </>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Moderation"
        icon={Building2}
        title="Communities"
        description="Review new community requests, keep an eye on approved ones and clean up what does not belong."
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          variant="pill"
          value={state.status}
          onChange={(v) => update({ status: v, page: 1 })}
          items={tabs}
          className="max-w-full self-start"
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by name, city or state"
          label="Search communities"
          className="w-full lg:w-80"
        />
      </div>

      {query.isError && !query.data ? (
        <div className="card">
          <ErrorState error={query.error} onRetry={query.refetch} title="We couldn't load communities" />
        </div>
      ) : showEmpty ? (
        <div className="card">
          {state.q ? (
            <EmptyState
              icon={SearchX}
              title={`No matches for "${state.q}"`}
              description="Try a different name, city or state, or look in another tab."
              action={
                <Button variant="outline" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <EmptyState icon={empty.icon} title={empty.title} description={empty.description} />
          )}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <TableCard busy={query.isPlaceholderData} cols={tableCols}>
            <thead>
              <tr>
                <Th>Community</Th>
                {wide && <Th>Category</Th>}
                <Th>Requested by</Th>
                <Th align="right">
                  <span className="inline-flex items-center gap-1" title="Members">
                    <Users size={13} aria-hidden="true" />
                    <span className="sr-only">Members</span>
                  </span>
                </Th>
                <Th>Created</Th>
                {showStatus && <Th>Status</Th>}
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {isInitial ? (
                <SkeletonRows
                  columns={['avatar', ...(wide ? ['w-16'] : []), 'avatar', 'w-8 ml-auto', 'w-12', ...(showStatus ? ['w-16'] : []), 'actions']}
                />
              ) : (
                <AnimatePresence initial={false}>
                  {items.map((c, i) => (
                    <motion.tr
                      key={c._id}
                      className={rowClass}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }}
                      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
                    >
                      <Td>
                        <button
                          type="button"
                          onClick={() => setDetail(c)}
                          className="group flex w-full min-w-0 items-center gap-3 rounded-xl text-left"
                          title="View full request"
                        >
                          <CommunityAvatar community={c} size={44} />
                          <span className="min-w-0">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate font-semibold text-ink group-hover:text-brand-600 dark:group-hover:text-brand-400">{c.name}</span>
                              {c.privacy === 'approval_required' && <Lock size={12} className="shrink-0 text-subtle" aria-label="Approval required" />}
                            </span>
                            <span className="block truncate text-xs text-muted">
                              {placeLabel(c.location, { short: true }) || 'No location'}
                              {!wide && c.category ? ` · ${c.category}` : ''}
                            </span>
                          </span>
                        </button>
                      </Td>
                      {wide && (
                        <Td>
                          {c.category ? <Badge tone="neutral" className="max-w-full truncate">{c.category}</Badge> : <span className="text-subtle">-</span>}
                        </Td>
                      )}
                      <Td>
                        <Requester user={c.createdBy} />
                      </Td>
                      <Td align="right" className="font-semibold tabular-nums text-ink">
                        {c.status === 'approved' ? formatCount(c.memberCount || 0) : <span className="text-subtle">-</span>}
                      </Td>
                      <Td>
                        <span className="whitespace-nowrap text-muted" title={fullDate(c.createdAt)}>
                          {timeAgo(c.createdAt)}
                        </span>
                      </Td>
                      {showStatus && (
                        <Td>
                          <StatusBadge status={c.status} />
                        </Td>
                      )}
                      <Td align="right">
                        <div className="flex items-center justify-end gap-1.5">{rowActions(c)}</div>
                      </Td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              )}
            </tbody>
          </TableCard>

          {/* Mobile / tablet cards */}
          {isInitial ? (
            <SkeletonCards />
          ) : (
            <div className={cn('grid grid-cols-1 gap-3 transition-opacity md:grid-cols-2 xl:hidden', query.isPlaceholderData && 'opacity-60')}>
              <AnimatePresence initial={false}>
                {items.map((c, i) => (
                  <motion.article
                    key={c._id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.04 } }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                    className="card flex flex-col gap-4 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <CommunityAvatar community={c} size={48} />
                      <button type="button" onClick={() => setDetail(c)} className="min-w-0 flex-1 text-left">
                        <p className="truncate font-semibold text-ink">{c.name}</p>
                        <p className="truncate text-sm text-muted">{placeLabel(c.location, { short: true }) || 'No location'}</p>
                      </button>
                      <StatusBadge status={c.status} />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <MiniStat label="Category">{c.category || '-'}</MiniStat>
                      <MiniStat label="Members">
                        <span className="inline-flex items-center gap-1">
                          <Users size={12} className="text-subtle" />
                          {c.status === 'approved' ? formatCount(c.memberCount || 0) : '-'}
                        </span>
                      </MiniStat>
                      <MiniStat label="Created">{timeAgo(c.createdAt)}</MiniStat>
                    </div>
                    <Requester user={c.createdBy} />
                    <div className="mt-auto flex items-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => setDetail(c)} aria-label={`View details for ${c.name}`} className="h-11 w-11">
                        <Eye size={18} />
                      </Button>
                      {rowActions(c, true)}
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          )}

          {meta && (
            <Pagination
              page={state.page}
              totalPages={meta.totalPages}
              total={meta.total}
              label={meta.total === 1 ? 'community' : 'communities'}
              loading={query.isFetching && query.isPlaceholderData}
              onChange={(p) => update({ page: p })}
            />
          )}
        </>
      )}

      <CommunityDetailModal
        open={Boolean(detail)}
        community={detail}
        onClose={() => setDetail(null)}
        onApprove={(c) => approve(c, { fromDetail: true })}
        onReject={openReject}
        onDelete={openDelete}
        approving={Boolean(detail) && busyId === detail?._id}
      />
      <RejectModal
        open={Boolean(rejecting)}
        community={rejecting}
        loading={review.isPending && busyId === rejecting?._id}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) =>
          review.mutate(
            { community: rejecting, status: 'rejected', rejectionReason: reason },
            {
              onSuccess: () => setRejecting(null),
              // Already reviewed elsewhere: nothing left to reject, so close instead of offering a retry.
              onError: (err) => isAlreadyReviewed(err, 'rejected') && setRejecting(null),
            }
          )
        }
      />
      <DeleteCommunityDialog
        open={Boolean(deleting)}
        community={deleting}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutate(deleting, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  );
}
