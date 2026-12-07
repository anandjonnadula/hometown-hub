import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { CircleCheck, CircleSlash, Flag, Inbox, Layers, ShieldCheck } from 'lucide-react';
import { adminApi, qk } from '@/api';
import { Button, EmptyState, ErrorState, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { patchEntityInCaches, restoreCaches } from '@/lib/cache';
import { Pagination } from '@/components/admin/Pagination';
import { FilterChips } from '@/components/admin/AdminTable';
import { optimisticListUpdate, useUrlParams } from '@/components/admin/adminUtils';
import { REPORT_ACTIONS, ReportCard, ResolveReportModal, TARGET_META } from '@/components/admin/ReportCard';
import { cn } from '@/lib/utils';

const LIMIT = 10;

const EMPTY = {
  open: { icon: ShieldCheck, title: 'Inbox zero', description: 'No open reports right now. Your communities are behaving nicely.' },
  resolved: { icon: CircleCheck, title: 'No resolved reports', description: 'Reports you act on will be archived here with your notes.' },
  dismissed: { icon: CircleSlash, title: 'Nothing dismissed', description: 'Reports you dismiss will be kept here for reference.' },
  all: { icon: Inbox, title: 'No reports yet', description: 'When members flag posts, comments, people or communities, they show up here.' },
};

const TYPE_OPTIONS = [
  { value: '', label: 'Everything' },
  ...Object.entries(TARGET_META).map(([value, m]) => ({ value, label: m.label, icon: m.icon })),
];

function ReportSkeleton() {
  return (
    <div className="card space-y-4 p-5">
      <div className="flex gap-2">
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-36 rounded-full" />
      </div>
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-4 w-56" />
      <div className="flex gap-2">
        <Skeleton className="h-10 w-24 rounded-xl" />
        <Skeleton className="h-10 w-24 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
    </div>
  );
}

export default function AdminReports() {
  useDocumentTitle('Reports · Admin');
  const qc = useQueryClient();
  const [state, update] = useUrlParams({ status: 'open', type: '', page: 1 }, { status: ['open', 'resolved', 'dismissed', 'all'], type: ['post', 'comment', 'user', 'community'] });

  const params = { status: state.status, targetType: state.type, page: state.page, limit: LIMIT };
  const query = useQuery({
    queryKey: qk.admin.reports(params),
    queryFn: () => adminApi.reports(params),
    placeholderData: (prev, prevQuery) => {
      const p = prevQuery?.queryKey?.[2] || {};
      return p.status === state.status && (p.targetType || '') === state.type ? prev : undefined;
    },
  });
  const { data: stats } = useQuery({ queryKey: qk.admin.stats, queryFn: adminApi.stats, staleTime: 30_000 });

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  useEffect(() => {
    if (meta && meta.totalPages >= 1 && state.page > meta.totalPages && !query.isFetching) update({ page: meta.totalPages });
  }, [meta, state.page, query.isFetching, update]);

  const [pendingAction, setPendingAction] = useState(null); // { report, key }

  const resolve = useMutation({
    mutationFn: ({ report, key, resolution }) => adminApi.resolveReport(report._id, { ...REPORT_ACTIONS[key].body, resolution }),
    onMutate: async ({ report, key }) => {
      const nextStatus = REPORT_ACTIONS[key].body.status;
      await Promise.all([
        qc.cancelQueries({ queryKey: ['admin', 'reports'] }),
        qc.cancelQueries({ queryKey: qk.admin.stats }),
      ]);
      const snapshot = optimisticListUpdate(qc, ['admin', 'reports'], report._id, {
        shouldRemove: (p) => p.status && p.status !== 'all' && p.status !== nextStatus,
        patch: () => ({ status: nextStatus }),
      });
      const prevStats = qc.getQueryData(qk.admin.stats);
      if (prevStats?.totals) {
        qc.setQueryData(qk.admin.stats, {
          ...prevStats,
          totals: { ...prevStats.totals, openReports: Math.max(0, (prevStats.totals.openReports || 1) - 1) },
        });
      }
      return { snapshot, prevStats };
    },
    onError: (err, { key }, ctx) => {
      restoreCaches(qc, ctx?.snapshot);
      if (ctx?.prevStats) qc.setQueryData(qk.admin.stats, ctx.prevStats);
      if (key === 'suspend' && err.status === 400) {
        // e.g. "Platform admins can't be suspended": retrying won't help, so close the dialog.
        toast.error(err.message || "This user can't be suspended");
        setPendingAction(null);
        return;
      }
      toast.error(err.message || 'Could not update this report');
    },
    onSuccess: (updated, { report, key }) => {
      if (updated?._id) patchEntityInCaches(qc, report._id, () => updated);
      toast.success(REPORT_ACTIONS[key].success);
      setPendingAction(null);
    },
    onSettled: (_d, _e, { report, key }) => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      if (key === 'hide' || key === 'delete') {
        qc.invalidateQueries({ queryKey: ['feed'] });
        qc.invalidateQueries({ queryKey: ['post', report.targetId] });
        qc.invalidateQueries({ queryKey: ['community'] });
        qc.invalidateQueries({ queryKey: ['users'] });
      }
      if (key === 'suspend') qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const busyId = resolve.isPending ? resolve.variables?.report?._id : null;

  const tabs = [
    { value: 'open', label: 'Open', icon: Flag, count: stats?.totals?.openReports },
    { value: 'resolved', label: 'Resolved', icon: CircleCheck },
    { value: 'dismissed', label: 'Dismissed', icon: CircleSlash },
    { value: 'all', label: 'All', icon: Layers },
  ];

  const empty = EMPTY[state.status] || EMPTY.all;
  const typeLabel = state.type ? TARGET_META[state.type]?.label.toLowerCase() : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trust & safety"
        icon={Flag}
        title="Reports"
        description="Everything members have flagged across Hometown Hub. Review the context, then dismiss, resolve or take action."
      />

      <div className="space-y-3">
        <Tabs variant="pill" value={state.status} onChange={(v) => update({ status: v, page: 1 })} items={tabs} className="max-w-full sm:inline-flex" />
        <FilterChips label="Filter by type" value={state.type} onChange={(v) => update({ type: v, page: 1 })} options={TYPE_OPTIONS} />
      </div>

      {query.isPending ? (
        <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <ReportSkeleton key={i} />
          ))}
        </div>
      ) : query.isError && !query.data ? (
        <div className="card">
          <ErrorState error={query.error} onRetry={query.refetch} title="We couldn't load reports" />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={empty.icon}
            title={typeLabel ? `No ${state.status === 'all' ? '' : `${state.status} `}${typeLabel} reports` : empty.title}
            description={typeLabel ? 'Try another type, or switch tabs to see more.' : empty.description}
            action={
              state.type ? (
                <Button variant="outline" onClick={() => update({ type: '', page: 1 })}>
                  Show all types
                </Button>
              ) : null
            }
          />
        </div>
      ) : (
        <>
          <div className={cn('grid grid-cols-1 items-start gap-4 transition-opacity 2xl:grid-cols-2', query.isPlaceholderData && 'opacity-60')}>
            <AnimatePresence initial={false} mode="popLayout">
              {items.map((r, i) => (
                <motion.div
                  key={r._id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.04 } }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
                  className="min-w-0"
                >
                  <ReportCard report={r} busy={busyId === r._id} onAction={(report, key) => setPendingAction({ report, key })} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {meta && (
            <Pagination
              page={state.page}
              totalPages={meta.totalPages}
              total={meta.total}
              label={meta.total === 1 ? 'report' : 'reports'}
              loading={query.isFetching && query.isPlaceholderData}
              onChange={(p) => update({ page: p })}
            />
          )}
        </>
      )}

      <ResolveReportModal
        open={Boolean(pendingAction)}
        report={pendingAction?.report}
        actionKey={pendingAction?.key}
        loading={resolve.isPending}
        onClose={() => setPendingAction(null)}
        onConfirm={(resolution) => pendingAction && !resolve.isPending && resolve.mutate({ ...pendingAction, resolution })}
      />
    </div>
  );
}
