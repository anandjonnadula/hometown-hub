import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ArrowUpRight, CircleCheck, CircleSlash, EyeOff, Flag, Image as ImageIcon, MessageCircle, ShieldCheck, Trash2, User, Users } from 'lucide-react';
import { reportsApi } from '@/api';
import { flattenPages, useInfiniteSentinel } from '@/hooks';
import { Avatar, Badge, Button, EmptyState, ErrorState, Modal, Skeleton, Textarea } from '@/components/ui';
import { cn, fullDate, REPORT_REASONS } from '@/lib/utils';
import { agoLabel } from '../meta';
import { removeFromInfiniteLists, totalOf, useCommunityReports } from './shared';

const STATUS_FILTERS = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
];

const REASON_TONES = {
  spam: 'amber',
  harassment: 'rose',
  hate_speech: 'rose',
  misinformation: 'violet',
  inappropriate: 'rose',
  impersonation: 'sky',
  other: 'neutral',
};

const TYPE_META = {
  post: { label: 'Post', icon: MessageCircle },
  comment: { label: 'Comment', icon: MessageCircle },
  user: { label: 'Member', icon: User },
  community: { label: 'Community', icon: Users },
};

const ACTIONS = {
  dismiss: {
    status: 'dismissed',
    action: 'none',
    title: 'Dismiss this report?',
    description: 'Nothing will change. Use this when the content follows the community rules.',
    confirm: 'Dismiss report',
    toast: 'Report dismissed',
  },
  resolve: {
    status: 'resolved',
    action: 'none',
    title: 'Mark as resolved?',
    description: "Use this when you've handled it another way, for example by talking to the member.",
    confirm: 'Mark resolved',
    toast: 'Report resolved',
  },
  hide: {
    status: 'resolved',
    action: 'hide_content',
    title: 'Hide the content and resolve?',
    description: 'The content will be hidden from members. Moderators can still see it and unhide it later.',
    confirm: 'Hide and resolve',
    toast: 'Content hidden and report resolved',
  },
  delete: {
    status: 'resolved',
    action: 'delete_content',
    title: 'Delete the content and resolve?',
    description: 'The content will be permanently deleted (for posts, along with their comments). This cannot be undone.',
    confirm: 'Delete and resolve',
    toast: 'Content deleted and report resolved',
    danger: true,
  },
};

const reasonLabel = (r) => REPORT_REASONS.find((x) => x.value === r)?.label || 'Other';

function TargetPreview({ report }) {
  const { targetType, target } = report;
  if (!target) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-3 text-sm italic text-muted">
        This {TYPE_META[targetType]?.label.toLowerCase() || 'content'} has already been deleted.
      </div>
    );
  }
  if (targetType === 'post' || targetType === 'comment') {
    const link = targetType === 'post' ? `/posts/${target._id}` : target.post ? `/posts/${target.post}` : null;
    const images = target.images || [];
    return (
      <div className="rounded-xl border border-line bg-surface-2/50 p-4">
        <div className="flex items-center gap-2.5">
          <Avatar user={target.author || { name: 'Former member' }} size="sm" />
          <div className="min-w-0 flex-1">
            {target.author ? (
              <Link to={`/u/${target.author._id}`} className="truncate text-sm font-bold text-ink hover:underline">
                {target.author.name}
              </Link>
            ) : (
              <span className="text-sm font-bold text-muted">Former member</span>
            )}
          </div>
          {target.isHidden && (
            <Badge tone="amber" icon={EyeOff} size="xs">
              Hidden
            </Badge>
          )}
        </div>
        {target.content ? (
          <p className="mt-2.5 line-clamp-4 whitespace-pre-line break-words text-[14.5px] leading-relaxed text-ink">{target.content}</p>
        ) : (
          <p className="mt-2.5 text-sm italic text-muted">No text</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {images.length > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
              <ImageIcon size={13} /> {images.length} {images.length === 1 ? 'photo' : 'photos'}
            </span>
          )}
          {link && (
            <Link to={link} className="link inline-flex items-center gap-0.5 text-xs">
              View {targetType === 'post' ? 'post' : 'in conversation'} <ArrowUpRight size={13} />
            </Link>
          )}
        </div>
      </div>
    );
  }
  if (targetType === 'user') {
    return (
      <Link to={`/u/${target._id}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-3 transition hover:border-line-strong">
        <Avatar user={target} size="md" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink">{target.name}</p>
          {target.status === 'suspended' && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">Account suspended</p>}
        </div>
      </Link>
    );
  }
  return (
    <div className="rounded-xl border border-line bg-surface-2/50 p-3 text-sm font-semibold text-ink">{target.name || 'This community'}</div>
  );
}

function ReportSkeleton() {
  return (
    <div className="card space-y-3 p-5">
      <div className="flex gap-2">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="flex justify-between">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-48 rounded-xl" />
      </div>
    </div>
  );
}

export function ReportsPanel({ community }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('open');
  const [dialog, setDialog] = useState({ open: false, report: null, kind: 'dismiss' });
  const [note, setNote] = useState('');

  const { data, isLoading, isError, error, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = useCommunityReports(community._id, status);
  const reports = flattenPages(data);
  const total = totalOf(data);
  const sentinel = useInfiniteSentinel(() => hasNextPage && !isFetchingNextPage && fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError);

  const mutation = useMutation({
    mutationFn: ({ report, kind, resolution }) => {
      const a = ACTIONS[kind];
      return reportsApi.resolve(report._id, { status: a.status, action: a.action, resolution: resolution || undefined });
    },
    onSuccess: (_d, { report, kind }) => {
      removeFromInfiniteLists(queryClient, ['community', community._id, 'reports', { status: 'open' }], report._id);
      toast.success(ACTIONS[kind].toast, { description: 'The reporter has been notified. Thank you for keeping things kind.' });
      setDialog((d) => ({ ...d, open: false }));
      if (ACTIONS[kind].action !== 'none') {
        queryClient.invalidateQueries({ queryKey: ['community', community._id, 'posts'] });
        queryClient.invalidateQueries({ queryKey: ['feed'] });
        queryClient.invalidateQueries({ queryKey: ['post'] });
        queryClient.invalidateQueries({ queryKey: ['users'] });
        queryClient.invalidateQueries({ queryKey: ['community', community.slug] });
      }
    },
    onError: (err) => {
      toast.error(err?.message || "Couldn't update the report. Please try again.");
      if (err?.status === 400 || err?.status === 404) setDialog((d) => ({ ...d, open: false }));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['community', community._id, 'reports'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    },
  });

  const openDialog = (report, kind) => {
    if (mutation.isPending) return;
    setNote('');
    setDialog({ open: true, report, kind });
  };

  const current = ACTIONS[dialog.kind];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Report status" className="flex rounded-xl bg-surface-2 p-1">
          {STATUS_FILTERS.map((s) => {
            const active = status === s.value;
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setStatus(s.value)}
                className={cn('relative flex h-9 items-center rounded-lg px-4 text-sm font-semibold transition-colors', active ? 'text-ink' : 'text-muted hover:text-ink')}
              >
                {active && <motion.span layoutId="manage-report-status" className="absolute inset-0 rounded-lg bg-surface shadow-(--shadow-soft)" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <span className="relative">{s.label}</span>
              </button>
            );
          })}
        </div>
        {!isLoading && !isError && (
          <p className="text-sm text-muted" aria-live="polite">
            {total} {status} {total === 1 ? 'report' : 'reports'}
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <ReportSkeleton />
          <ReportSkeleton />
        </div>
      ) : isError ? (
        <div className="card">
          <ErrorState error={error} onRetry={refetch} title="We couldn't load reports" />
        </div>
      ) : reports.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={status === 'open' ? ShieldCheck : Flag}
            title={status === 'open' ? 'All clear!' : `No ${status} reports`}
            description={
              status === 'open'
                ? 'There are no open reports in this community. When members flag a post or comment, it will show up here.'
                : 'Reports you review will be listed here for reference.'
            }
          />
        </div>
      ) : (
        <ul className="space-y-4">
          <AnimatePresence initial={false}>
            {reports.map((r) => {
              const type = TYPE_META[r.targetType] || TYPE_META.post;
              const isContent = r.targetType === 'post' || r.targetType === 'comment';
              return (
                <motion.li
                  key={r._id}
                  layout="position"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
                  className="card p-5"
                >
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Badge tone={REASON_TONES[r.reason] || 'neutral'} icon={Flag}>
                      {reasonLabel(r.reason)}
                    </Badge>
                    <Badge icon={type.icon}>{type.label}</Badge>
                    <span className="ml-auto text-xs text-subtle" title={fullDate(r.createdAt)}>
                      {agoLabel(r.createdAt)}
                    </span>
                  </div>

                  <TargetPreview report={r} />

                  <div className="mt-3 flex items-start gap-2.5 text-sm">
                    <Avatar user={r.reporter || { name: 'Former member' }} size="xs" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-muted">
                        Reported by{' '}
                        {r.reporter ? (
                          <Link to={`/u/${r.reporter._id}`} className="font-semibold text-ink hover:underline">
                            {r.reporter.name}
                          </Link>
                        ) : (
                          <span className="font-semibold">a former member</span>
                        )}
                      </p>
                      {r.details && <p className="mt-1 break-words rounded-lg bg-surface-2 px-3 py-2 text-[13.5px] italic leading-relaxed text-ink/80">"{r.details}"</p>}
                    </div>
                  </div>

                  {r.status === 'open' ? (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                      <Button size="sm" variant="ghost" leftIcon={CircleSlash} onClick={() => openDialog(r, 'dismiss')}>
                        Dismiss
                      </Button>
                      <Button size="sm" variant="outline" leftIcon={CircleCheck} onClick={() => openDialog(r, 'resolve')}>
                        Resolve
                      </Button>
                      {isContent && r.target && !r.target.isHidden && (
                        <Button size="sm" variant="soft" leftIcon={EyeOff} onClick={() => openDialog(r, 'hide')}>
                          Hide and resolve
                        </Button>
                      )}
                      {isContent && r.target && (
                        <Button size="sm" variant="danger-soft" leftIcon={Trash2} onClick={() => openDialog(r, 'delete')}>
                          Delete and resolve
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-4 text-[13px] text-muted">
                      <Badge tone={r.status === 'resolved' ? 'green' : 'neutral'} icon={r.status === 'resolved' ? CircleCheck : CircleSlash} size="xs">
                        {r.status === 'resolved' ? 'Resolved' : 'Dismissed'}
                      </Badge>
                      {r.resolvedBy && (
                        <span>
                          by <span className="font-semibold text-ink">{r.resolvedBy.name}</span>
                        </span>
                      )}
                      {r.resolvedAt && <span>{agoLabel(r.resolvedAt)}</span>}
                      {r.resolution && <p className="w-full break-words pt-1 text-ink/80">Note: {r.resolution}</p>}
                    </div>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
          {isFetchingNextPage && <ReportSkeleton />}
        </ul>
      )}
      <div ref={sentinel} className="h-px" aria-hidden="true" />

      <Modal
        open={dialog.open}
        onClose={() => !mutation.isPending && setDialog((d) => ({ ...d, open: false }))}
        title={current.title}
        description={current.description}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog((d) => ({ ...d, open: false }))} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button
              variant={current.danger ? 'danger' : 'primary'}
              loading={mutation.isPending}
              onClick={() => dialog.report && !mutation.isPending && mutation.mutate({ report: dialog.report, kind: dialog.kind, resolution: note.trim() })}
            >
              {current.confirm}
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dialog.report && !mutation.isPending) mutation.mutate({ report: dialog.report, kind: dialog.kind, resolution: note.trim() });
          }}
        >
          <Textarea
            label="Note for the record"
            hint="Optional. Visible to moderators and platform admins."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="e.g. Fake forward, removed after checking official sources"
          />
        </form>
      </Modal>
    </div>
  );
}
