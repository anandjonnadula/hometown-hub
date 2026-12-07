import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Check, CheckCheck, Home, Inbox, MapPin, UserX, X } from 'lucide-react';
import { communitiesApi } from '@/api';
import { flattenPages, useInfiniteSentinel } from '@/hooks';
import { Avatar, Button, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { restoreCaches } from '@/lib/cache';
import { pluralize } from '@/lib/utils';
import { agoLabel } from '../meta';
import { refreshCommunity, removeFromInfiniteLists, totalOf, usePendingRequests } from './shared';

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 p-4">
      <Skeleton className="h-12 w-12 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-56 max-w-full" />
      </div>
      <Skeleton className="h-9 w-24 rounded-xl" />
    </div>
  );
}

export function RequestsPanel({ community }) {
  const queryClient = useQueryClient();
  const prefix = ['community', community._id, 'members'];
  const { data, isLoading, isError, error, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = usePendingRequests(community._id);
  const requests = flattenPages(data);
  const total = totalOf(data);
  const sentinel = useInfiniteSentinel(() => hasNextPage && !isFetchingNextPage && fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError);
  // The "all requests" confirmation: open flag plus its action ('approve' | 'reject'),
  // kept separately so the dialog text does not flip while it animates closed.
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState('approve');
  const askBulk = (action) => {
    setBulkAction(action);
    setBulkOpen(true);
  };

  const decide = useMutation({
    mutationFn: ({ member, action }) => communitiesApi.updateMember(community._id, member.user._id, { action }),
    onMutate: async ({ member }) => {
      await queryClient.cancelQueries({ queryKey: prefix });
      return { snapshot: removeFromInfiniteLists(queryClient, prefix, member._id) };
    },
    onError: (err, _vars, ctx) => {
      restoreCaches(queryClient, ctx?.snapshot);
      toast.error(err?.message || "Couldn't update that request. Please try again.");
    },
    onSuccess: (_data, { member, action }) => {
      const name = member.user?.name || 'This person';
      if (action === 'approve') toast.success(`${name} is now a member`, { description: "We've let them know. Say hello!" });
      else toast.success('Request declined', { description: `We've let ${name} know.` });
    },
    onSettled: () => refreshCommunity(queryClient, community),
  });

  // One server call acts on every pending request, not just the pages loaded here.
  const bulk = useMutation({
    mutationFn: (action) => communitiesApi.bulkRequests(community._id, action),
    onSuccess: (result, action) => {
      const updated = Number(result?.updated ?? 0);
      if (!updated) toast.info('There were no pending requests left to update.');
      else if (action === 'approve') toast.success(`Approved ${pluralize(updated, 'request')}`, { description: 'Your community just got bigger.' });
      else toast.success(`Declined ${pluralize(updated, 'request')}`, { description: "We've let everyone know." });
    },
    onError: (err) => toast.error(err?.message || 'Something went wrong. Please try again.'),
    onSettled: () => {
      setBulkOpen(false);
      refreshCommunity(queryClient, community);
    },
  });

  if (isLoading) {
    return (
      <div className="card divide-y divide-line">
        {Array.from({ length: 4 }, (_, i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <div className="card">
        <ErrorState error={error} onRetry={refetch} title="We couldn't load join requests" />
      </div>
    );
  }
  if (!requests.length) {
    return (
      <div className="card">
        <EmptyState
          icon={Inbox}
          title="No pending requests"
          description={
            community.privacy === 'approval_required'
              ? "You're all caught up. New requests to join will show up here and in your notifications."
              : 'This community is public, so people join instantly. Switch to "Approval required" in Rules and details to review each request.'
          }
        />
      </div>
    );
  }

  const approving = bulkAction === 'approve';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="font-semibold text-ink">{pluralize(total, 'person', 'people')}</span> waiting to join. Approving adds them as members right away.
        </p>
        {total > 1 && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" leftIcon={UserX} onClick={() => askBulk('reject')} disabled={bulk.isPending || decide.isPending}>
              Decline all ({total})
            </Button>
            <Button size="sm" variant="soft" leftIcon={CheckCheck} onClick={() => askBulk('approve')} disabled={bulk.isPending || decide.isPending}>
              Approve all ({total})
            </Button>
          </div>
        )}
      </div>
      <ul className="card divide-y divide-line">
        <AnimatePresence initial={false}>
          {requests.map((m) => {
            const u = m.user;
            const hometown = u?.hometown?.city || u?.hometown?.village;
            return (
              <motion.li
                key={m._id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar user={u || { name: 'Former member' }} size="lg" />
                  <div className="min-w-0">
                    {u ? (
                      <Link to={`/u/${u._id}`} className="block truncate font-bold text-ink hover:text-brand-600 dark:hover:text-brand-400">
                        {u.name}
                      </Link>
                    ) : (
                      <p className="font-bold text-muted">Former member</p>
                    )}
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                      {hometown && (
                        <span className="inline-flex items-center gap-1">
                          <Home size={12} className="text-brand-500" /> From {hometown}
                        </span>
                      )}
                      {u?.currentCity && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} className="text-teal-500" /> Lives in {u.currentCity}
                        </span>
                      )}
                      {m.requestedAt && <span>Asked {agoLabel(m.requestedAt)}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2 sm:justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={X}
                    className="flex-1 sm:flex-none"
                    disabled={!u || bulk.isPending}
                    onClick={() => decide.mutate({ member: m, action: 'reject' })}
                    aria-label={`Decline ${u?.name || 'request'}`}
                  >
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    variant="teal"
                    leftIcon={Check}
                    className="flex-1 sm:flex-none"
                    disabled={!u || bulk.isPending}
                    onClick={() => decide.mutate({ member: m, action: 'approve' })}
                    aria-label={`Approve ${u?.name || 'request'}`}
                  >
                    Approve
                  </Button>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
        {isFetchingNextPage && <RowSkeleton />}
      </ul>
      <div ref={sentinel} className="h-px" aria-hidden="true" />

      <ConfirmDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onConfirm={() => bulk.mutate(bulkAction)}
        loading={bulk.isPending}
        tone={approving ? 'primary' : 'danger'}
        title={`${approving ? 'Approve' : 'Decline'} all ${pluralize(total, 'request')}?`}
        description={
          approving
            ? `All ${pluralize(total, 'person', 'people')} waiting will become members and get a welcome notification.`
            : `All ${pluralize(total, 'person', 'people')} waiting will be told their request was declined. They can ask again later.`
        }
        confirmLabel={approving ? `Approve all ${total}` : `Decline all ${total}`}
      />
    </div>
  );
}
