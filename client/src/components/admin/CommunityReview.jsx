import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Calendar,
  Check,
  ExternalLink,
  FileText,
  Globe,
  Hash,
  Lock,
  Mail,
  MapPin,
  ScrollText,
  Trash2,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react';
import { adminApi, qk } from '@/api';
import { Avatar, Badge, Button, CommunityCover, Modal, Textarea } from '@/components/ui';
import { restoreCaches, removeEntityFromCaches } from '@/lib/cache';
import { cn, fullDate, placeLabel, pluralize, timeAgo } from '@/lib/utils';
import { COMMUNITY_STATUS, optimisticListUpdate } from './adminUtils';

/** Keeps the last non-null value so modal content stays rendered during its exit animation. */
export function useLatest(value) {
  const ref = useRef(value);
  if (value) ref.current = value;
  return value || ref.current;
}

/* --------------------------------- Hooks --------------------------------- */

/**
 * True when a reject failed because the request is no longer pending
 * (e.g. another admin approved it a moment ago). The server answers 400 in that case.
 */
export function isAlreadyReviewed(err, status) {
  // Validation failures are also 400 but carry field errors.
  return status === 'rejected' && err?.status === 400 && !(err.errors?.length > 0);
}

/**
 * Approve / reject a community. Optimistically drops the row from tabs it no longer belongs to
 * (e.g. Pending) and from the dashboard's pending panel, then refetches.
 * mutate({ community, status, rejectionReason })
 */
export function useReviewCommunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ community, status, rejectionReason }) =>
      adminApi.reviewCommunity(community._id, status === 'rejected' ? { status, rejectionReason: rejectionReason || '' } : { status }),
    onMutate: async ({ community, status }) => {
      const id = community._id;
      await Promise.all([
        qc.cancelQueries({ queryKey: ['admin', 'communities'] }),
        qc.cancelQueries({ queryKey: qk.admin.stats }),
      ]);
      const listSnap = optimisticListUpdate(qc, ['admin', 'communities'], id, {
        shouldRemove: (p) => p.status && p.status !== 'all' && p.status !== status,
        patch: () => ({ status }),
      });
      const stats = qc.getQueryData(qk.admin.stats);
      if (stats && community.status === 'pending') {
        qc.setQueryData(qk.admin.stats, {
          ...stats,
          totals: { ...stats.totals, pendingCommunities: Math.max(0, (stats.totals?.pendingCommunities || 1) - 1) },
          recent: { ...stats.recent, communities: (stats.recent?.communities || []).filter((c) => c._id !== id) },
        });
      }
      return { listSnap, stats };
    },
    onError: (err, { community, status }, ctx) => {
      restoreCaches(qc, ctx?.listSnap);
      if (ctx?.stats) qc.setQueryData(qk.admin.stats, ctx.stats);
      if (isAlreadyReviewed(err, status)) {
        // Stale row: someone else already reviewed it. onSettled refetches the real status.
        toast.info(`"${community.name}" was already reviewed`, {
          description: `${(err.message || 'Only pending requests can be rejected').replace(/\.$/, '')}. The list has been refreshed.`,
        });
        return;
      }
      toast.error(err.message || 'Could not update this community');
    },
    onSuccess: (data, { community, status }) => {
      const name = data?.name || community.name;
      if (status === 'approved') toast.success(`"${name}" is approved and live`, { description: 'The creator has been notified and made its admin.' });
      else toast.success(`"${name}" was rejected`, { description: 'The creator has been notified.' });
    },
    onSettled: (data, _err, { community }) => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      qc.invalidateQueries({ queryKey: ['communities'] });
      qc.invalidateQueries({ queryKey: ['community', community.slug] });
      qc.invalidateQueries({ queryKey: ['community', community._id] });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

/** Permanently deletes a community (and its posts, events, memberships). mutate(community) */
export function useDeleteCommunity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (community) => adminApi.deleteCommunity(community._id),
    onSuccess: (_d, community) => {
      removeEntityFromCaches(qc, community._id);
      toast.success(`"${community.name}" was deleted`);
    },
    onError: (err) => toast.error(err.message || 'Could not delete this community'),
    onSettled: (_d, _e, community) => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      qc.invalidateQueries({ queryKey: ['communities'] });
      qc.removeQueries({ queryKey: ['community', community.slug] });
      qc.invalidateQueries({ queryKey: ['community'] });
      qc.invalidateQueries({ queryKey: ['feed'] });
      qc.invalidateQueries({ queryKey: ['events'] });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

/* ------------------------------ Reject modal ----------------------------- */

const QUICK_REASONS = [
  'Duplicate community',
  'Insufficient details',
  'Not a real place',
  'Inappropriate name or content',
  'Too broad, please narrow the location',
];

/**
 * Asks for an optional rejection reason (shown to the creator).
 * <RejectModal open community onClose onConfirm={(reason) => ...} loading />
 */
export function RejectModal({ open, community: current, onClose, onConfirm, loading }) {
  const community = useLatest(current);
  const [reason, setReason] = useState('');
  const fieldId = useId();

  useEffect(() => {
    if (open) setReason('');
  }, [open, current?._id]);

  const tooLong = reason.trim().length > 500;
  const submit = (e) => {
    e?.preventDefault();
    if (loading || tooLong) return;
    onConfirm(reason.trim());
  };

  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      title="Reject this community?"
      description={community ? `"${community.name}" will not be published. The creator will see your reason.` : undefined}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" leftIcon={X} onClick={submit} loading={loading} disabled={tooLong}>
            Reject community
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">Quick reasons</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_REASONS.map((r) => {
              const on = reason === r;
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setReason(on ? '' : r)}
                  className={cn(
                    'min-h-10 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-all',
                    on
                      ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                  )}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>
        <Textarea
          id={fieldId}
          label="Reason (optional)"
          placeholder="Help the creator understand what to change before trying again."
          value={reason}
          maxLength={500}
          rows={3}
          onChange={(e) => setReason(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
          }}
          error={tooLong ? 'Reason must be 500 characters or fewer' : undefined}
          hint="Tip: press Ctrl + Enter to submit"
        />
      </form>
    </Modal>
  );
}

/* --------------------------- Typed delete dialog -------------------------- */

/** Requires typing the community name before the permanent delete is enabled. */
export function DeleteCommunityDialog({ open, community: current, onClose, onConfirm, loading }) {
  const community = useLatest(current);
  const [typed, setTyped] = useState('');
  const inputId = useId();
  useEffect(() => {
    if (open) setTyped('');
  }, [open, current?._id]);
  const name = community?.name || '';
  const matches = typed.trim() === name.trim() && name.length > 0;
  const submit = (e) => {
    e?.preventDefault();
    if (!matches || loading) return;
    onConfirm();
  };
  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      title="Delete community permanently?"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" leftIcon={Trash2} onClick={submit} disabled={!matches} loading={loading}>
            Delete forever
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <TriangleAlert size={20} className="mt-0.5 shrink-0" />
          <p>
            This removes <strong>{name}</strong> along with its{' '}
            {community ? `${pluralize(community.memberCount || 0, 'membership')}, ${pluralize(community.postCount || 0, 'post')},` : 'memberships, posts,'} comments,
            events and reports. This cannot be undone.
          </p>
        </div>
        <div className="space-y-1.5">
          <label htmlFor={inputId} className="block text-sm text-muted">
            Type <span className="select-all rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[13px] font-semibold text-ink">{name}</span> to confirm
          </label>
          <input
            id={inputId}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            data-autofocus
            className={cn(
              'h-12 w-full rounded-xl border bg-surface px-3.5 text-[15px] text-ink outline-none transition focus:ring-4',
              matches
                ? 'border-emerald-400 focus:ring-emerald-500/15'
                : 'border-line-strong focus:border-rose-400 focus:ring-rose-500/15'
            )}
          />
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ Detail modal ----------------------------- */

function DetailRow({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted">
        <Icon size={16} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-subtle">{label}</p>
        <div className="mt-0.5 break-words text-sm text-ink">{children}</div>
      </div>
    </div>
  );
}

/**
 * Full community request: description, rules, tags, privacy, location and the requester.
 * Footer actions depend on status.
 */
export function CommunityDetailModal({ open, community: current, onClose, onApprove, onReject, onDelete, approving }) {
  const c = useLatest(current);
  if (!c) return <Modal open={false} onClose={onClose} />;
  const status = COMMUNITY_STATUS[c.status] || COMMUNITY_STATUS.pending;
  const creator = c.createdBy && typeof c.createdBy === 'object' ? c.createdBy : null;
  const location = placeLabel(c.location);
  const tags = Array.isArray(c.tags) ? c.tags.filter(Boolean) : [];
  const rules = Array.isArray(c.rules) ? c.rules.filter(Boolean) : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Community request"
      description={`Submitted ${timeAgo(c.createdAt)}${creator ? ` by ${creator.name}` : ''}`}
      footer={
        c.status === 'approved' ? (
          <>
            <Button variant="danger-soft" leftIcon={Trash2} onClick={() => onDelete?.(c)} className="mr-auto">
              Delete
            </Button>
            <Button variant="outline" to={`/c/${c.slug}`} leftIcon={ExternalLink}>
              View community
            </Button>
          </>
        ) : (
          <>
            {c.status === 'rejected' ? (
              <Button variant="danger-soft" leftIcon={Trash2} onClick={() => onDelete?.(c)} className="mr-auto">
                Delete
              </Button>
            ) : (
              <Button variant="danger-soft" leftIcon={X} onClick={() => onReject?.(c)} disabled={approving}>
                Reject
              </Button>
            )}
            <Button leftIcon={Check} onClick={() => onApprove?.(c)} loading={approving} aria-label={c.status === 'rejected' ? `Approve ${c.name} anyway` : `Approve ${c.name}`}>
              {c.status === 'rejected' ? 'Approve anyway' : 'Approve'}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-6">
        <CommunityCover community={c} overlay className="aspect-[21/8] rounded-2xl">
          <div className="flex h-full flex-col justify-end p-5">
            <div className="mb-2 flex flex-wrap gap-1.5">
              <Badge tone={status.tone === 'neutral' ? 'glass' : status.tone}>{status.label}</Badge>
              {c.category && <Badge tone="glass">{c.category}</Badge>}
            </div>
            <h3 className="text-2xl font-semibold text-white drop-shadow-sm sm:text-3xl">{c.name}</h3>
          </div>
        </CommunityCover>

        {c.status === 'rejected' && (
          <div className="flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            <X size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Rejected</p>
              <p className="mt-0.5">{c.rejectionReason || 'No reason was given.'}</p>
            </div>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-subtle">About</p>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{c.description || 'No description provided.'}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <DetailRow icon={MapPin} label="Location">
            {location || 'Not specified'}
            {c.location?.country ? <span className="text-muted"> · {c.location.country}</span> : null}
          </DetailRow>
          <DetailRow icon={c.privacy === 'approval_required' ? Lock : Globe} label="Privacy">
            {c.privacy === 'approval_required' ? 'Approval required to join' : 'Public, anyone can join'}
          </DetailRow>
          <DetailRow icon={Calendar} label="Requested">
            {fullDate(c.createdAt)}
          </DetailRow>
          {c.status === 'approved' ? (
            <DetailRow icon={Users} label="Activity">
              {pluralize(c.memberCount || 0, 'member')} · {pluralize(c.postCount || 0, 'post')}
            </DetailRow>
          ) : (
            <DetailRow icon={FileText} label="Category">
              {c.category || 'Uncategorised'}
            </DetailRow>
          )}
        </div>

        {tags.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-subtle">Tags</p>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">
                  <Hash size={11} />
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-subtle">
            <ScrollText size={13} /> Community rules
          </p>
          {rules.length ? (
            <ol className="space-y-2">
              {rules.map((r, i) => (
                <li key={`${i}-${r}`} className="flex gap-3 text-sm text-ink">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{r}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted">No rules provided.</p>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-subtle">Requested by</p>
          {creator ? (
            <div className="flex items-center gap-3">
              <Avatar user={creator} size="md" />
              <div className="min-w-0 flex-1">
                <Link to={`/u/${creator._id}`} className="block truncate font-semibold text-ink hover:text-brand-600 dark:hover:text-brand-400">
                  {creator.name}
                </Link>
                {creator.email && (
                  <a href={`mailto:${creator.email}`} className="inline-flex max-w-full items-center gap-1 truncate text-sm text-muted hover:text-ink">
                    <Mail size={13} className="shrink-0" />
                    <span className="truncate">{creator.email}</span>
                  </a>
                )}
              </div>
              {placeLabel(creator.hometown, { short: true }) && (
                <span className="hidden text-xs text-subtle sm:block">From {placeLabel(creator.hometown, { short: true })}</span>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">Former member</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
