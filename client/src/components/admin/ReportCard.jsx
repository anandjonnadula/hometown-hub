import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Building2,
  CircleCheck,
  CircleSlash,
  EyeOff,
  FileText,
  Gavel,
  MapPin,
  MessageSquare,
  Quote,
  Trash2,
  TriangleAlert,
  User,
} from 'lucide-react';
import { Avatar, Badge, Button, CommunityAvatar, Modal, Textarea } from '@/components/ui';
import { assetUrl, cn, fullDate, placeLabel, timeAgo } from '@/lib/utils';
import { REASON_META, REPORT_STATUS } from './adminUtils';
import { useLatest } from './CommunityReview';

export const TARGET_META = {
  post: { label: 'Post', icon: FileText },
  comment: { label: 'Comment', icon: MessageSquare },
  user: { label: 'User', icon: User },
  community: { label: 'Community', icon: Building2 },
};

/** Moderation actions -> PATCH body + modal copy. */
export const REPORT_ACTIONS = {
  dismiss: {
    body: { status: 'dismissed', action: 'none' },
    title: 'Dismiss this report?',
    description: 'Nothing will change on the reported content. The reporter is notified that it was reviewed.',
    confirm: 'Dismiss report',
    button: 'Dismiss',
    icon: CircleSlash,
    variant: 'outline',
    success: 'Report dismissed',
  },
  resolve: {
    body: { status: 'resolved', action: 'none' },
    title: 'Mark as resolved?',
    description: 'Use this when the issue has been handled elsewhere or needs no change to the content.',
    confirm: 'Mark resolved',
    button: 'Resolve',
    icon: CircleCheck,
    variant: 'teal',
    success: 'Report resolved',
  },
  hide: {
    body: { status: 'resolved', action: 'hide_content' },
    title: 'Hide this content?',
    description: 'It will be hidden from members but kept for moderators. You can unhide it later from the post.',
    confirm: 'Hide and resolve',
    button: 'Hide content',
    icon: EyeOff,
    variant: 'primary',
    success: 'Content hidden and report resolved',
  },
  delete: {
    body: { status: 'resolved', action: 'delete_content' },
    title: 'Delete this content permanently?',
    description: 'The content (and replies, for a post) will be removed for everyone. This cannot be undone.',
    confirm: 'Delete and resolve',
    button: 'Delete content',
    icon: Trash2,
    variant: 'danger',
    danger: true,
    success: 'Content deleted and report resolved',
  },
  suspend: {
    body: { status: 'resolved', action: 'suspend_user' },
    title: 'Suspend this user?',
    description: 'They will be locked out of Hometown Hub until an admin reactivates them from the Users page.',
    confirm: 'Suspend and resolve',
    button: 'Suspend user',
    icon: Ban,
    variant: 'danger',
    danger: true,
    success: 'User suspended and report resolved',
  },
};

/** Which actions make sense for this report. */
export function availableActions(report) {
  const t = report.target;
  const isContent = report.targetType === 'post' || report.targetType === 'comment';
  const list = ['dismiss', 'resolve'];
  if (isContent && t) {
    if (!t.isHidden) list.push('hide');
    list.push('delete');
  }
  if (t) {
    // The person who would be suspended. User targets carry role + status; content
    // authors and community creators carry role, and status when the API includes it.
    // A missing `status` is treated as "not known to be suspended".
    const isCommunity = report.targetType === 'community';
    const subject = report.targetType === 'user' ? t : isContent ? t.author : isCommunity ? t.creator : null;
    const canSuspend =
      isCommunity && !('creator' in t)
        ? true // creator not included in the preview: let the server decide
        : !!subject && subject.role !== 'platform_admin' && subject.status !== 'suspended';
    if (canSuspend) list.push('suspend');
  }
  return list;
}

function suspendLabel(type) {
  if (type === 'user') return 'Suspend user';
  if (type === 'community') return 'Suspend creator';
  return 'Suspend author';
}

function TargetPreview({ report }) {
  const t = report.target;
  if (!t) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-dashed border-line-strong px-4 py-3 text-sm text-muted">
        <CircleSlash size={16} /> This {TARGET_META[report.targetType]?.label.toLowerCase() || 'item'} has already been removed.
      </div>
    );
  }
  if (report.targetType === 'post' || report.targetType === 'comment') {
    const author = t.author;
    const link = report.targetType === 'post' ? `/posts/${t._id}` : t.post ? `/posts/${t.post}` : null;
    const image = Array.isArray(t.images) ? t.images[0] : null;
    return (
      <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
        <div className="mb-2 flex items-center gap-2">
          <Avatar user={author || { name: 'Former member' }} size="xs" />
          {author ? (
            <Link to={`/u/${author._id}`} className="truncate text-sm font-semibold text-ink hover:underline">
              {author.name}
            </Link>
          ) : (
            <span className="text-sm font-semibold text-muted">Former member</span>
          )}
          {author?.role === 'platform_admin' && (
            <Badge tone="violet" size="xs">
              Admin
            </Badge>
          )}
          {t.isHidden && (
            <Badge tone="neutral" size="xs" icon={EyeOff}>
              Hidden
            </Badge>
          )}
        </div>
        <div className="flex gap-3">
          <p className="line-clamp-4 min-w-0 flex-1 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">
            {t.content || <span className="italic text-muted">No text, image only</span>}
          </p>
          {image && (
            <img src={assetUrl(image)} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20" />
          )}
        </div>
        {link && (
          <Link to={link} className="link mt-2 inline-block text-sm">
            {report.targetType === 'post' ? 'Open post' : 'Open conversation'}
          </Link>
        )}
      </div>
    );
  }
  if (report.targetType === 'user') {
    return (
      <Link to={`/u/${t._id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/50 p-4 transition hover:border-line-strong">
        <Avatar user={t} size="md" className={cn(t.status === 'suspended' && 'grayscale')} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{t.name}</p>
          <p className="flex items-center gap-1 truncate text-sm text-muted">
            <MapPin size={13} className="shrink-0" />
            <span className="truncate">{placeLabel(t.hometown, { short: true }) || t.currentCity || 'Hometown not set'}</span>
          </p>
        </div>
        {t.status === 'suspended' ? (
          <Badge tone="rose" icon={Ban}>
            Suspended
          </Badge>
        ) : t.role === 'platform_admin' ? (
          <Badge tone="violet">Admin</Badge>
        ) : null}
      </Link>
    );
  }
  return (
    <Link to={`/c/${t.slug}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/50 p-4 transition hover:border-line-strong">
      <CommunityAvatar community={t} size={44} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">{t.name}</p>
        <p className="truncate text-sm text-muted">{placeLabel(t.location, { short: true }) || t.category || 'Community'}</p>
      </div>
    </Link>
  );
}

/** One report with its target preview, context and moderation actions. */
export function ReportCard({ report, onAction, busy }) {
  const reason = REASON_META[report.reason] || REASON_META.other;
  const status = REPORT_STATUS[report.status] || REPORT_STATUS.open;
  const target = TARGET_META[report.targetType] || TARGET_META.post;
  const actions = report.status === 'open' ? availableActions(report) : [];

  return (
    <article className="card overflow-hidden">
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={reason.tone} icon={TriangleAlert}>
            {reason.label}
          </Badge>
          <Badge tone="neutral" icon={target.icon}>
            {target.label}
          </Badge>
          {report.community && (
            <Link
              to={`/c/${report.community.slug}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pl-0.5 pr-2.5 text-xs font-semibold text-muted transition hover:text-ink"
            >
              <CommunityAvatar community={report.community} size={18} className="rounded-full" />
              <span className="truncate">{report.community.name}</span>
            </Link>
          )}
          {report.status !== 'open' && (
            <Badge tone={status.tone} className="ml-auto">
              {status.label}
            </Badge>
          )}
        </div>

        <TargetPreview report={report} />

        {report.details && (
          <blockquote className="relative rounded-2xl bg-amber-50/70 py-3 pl-11 pr-4 text-sm leading-relaxed text-ink dark:bg-amber-500/10">
            <Quote size={18} className="absolute left-4 top-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            {report.details}
          </blockquote>
        )}

        <div className="flex items-center gap-2 text-sm text-muted">
          <Avatar user={report.reporter || { name: 'Former member' }} size="xs" />
          <span className="min-w-0 truncate">
            Reported by{' '}
            {report.reporter ? (
              <Link to={`/u/${report.reporter._id}`} className="font-semibold text-ink hover:underline">
                {report.reporter.name}
              </Link>
            ) : (
              <span className="font-semibold">Former member</span>
            )}
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={report.createdAt} title={fullDate(report.createdAt)} className="shrink-0">
            {timeAgo(report.createdAt)}
          </time>
        </div>

        {report.status !== 'open' && (
          <div
            className={cn(
              'flex gap-3 rounded-2xl border p-4 text-sm',
              report.status === 'resolved'
                ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/25 dark:bg-emerald-500/10'
                : 'border-line bg-surface-2/60'
            )}
          >
            <Gavel size={18} className={cn('mt-0.5 shrink-0', report.status === 'resolved' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted')} />
            <div className="min-w-0">
              <p className="text-ink">{report.resolution || (report.status === 'resolved' ? 'Resolved without a note.' : 'Dismissed without a note.')}</p>
              <p className="mt-1 text-xs text-muted">
                {report.status === 'resolved' ? 'Resolved' : 'Dismissed'} by {report.resolvedBy?.name || 'a moderator'}
                {report.resolvedAt ? ` · ${timeAgo(report.resolvedAt)}` : ''}
              </p>
            </div>
          </div>
        )}
      </div>

      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-line bg-surface-2/40 px-4 py-3 sm:px-5">
          {actions.map((key) => {
            const a = REPORT_ACTIONS[key];
            const label = key === 'suspend' ? suspendLabel(report.targetType) : a.button;
            const variant = key === 'delete' || key === 'suspend' ? 'danger-soft' : key === 'dismiss' ? 'ghost' : key === 'resolve' ? 'outline' : 'soft';
            return (
              <Button
                key={key}
                size="sm"
                variant={variant}
                leftIcon={a.icon}
                onClick={() => onAction(report, key)}
                disabled={busy}
                className={cn('h-10 grow sm:grow-0', key === 'dismiss' && 'sm:mr-auto')}
              >
                {label}
              </Button>
            );
          })}
        </div>
      )}
    </article>
  );
}

/** Asks for an optional resolution note before applying a moderation action. */
export function ResolveReportModal({ open, report: current, actionKey: currentKey, onClose, onConfirm, loading }) {
  const report = useLatest(current);
  const actionKey = useLatest(currentKey);
  const [note, setNote] = useState('');
  const noteId = useId();
  useEffect(() => {
    if (open) setNote('');
  }, [open, current?._id, currentKey]);

  const a = REPORT_ACTIONS[actionKey] || REPORT_ACTIONS.resolve;
  const tooLong = note.trim().length > 500;
  const submit = (e) => {
    e?.preventDefault();
    if (loading || tooLong) return;
    onConfirm(note.trim());
  };
  const title = actionKey === 'suspend' && report ? `${suspendLabel(report.targetType)}?` : a.title;

  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      size="sm"
      title={title}
      description={a.description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={a.danger ? 'danger' : a.variant === 'outline' ? 'secondary' : a.variant} leftIcon={a.icon} onClick={submit} loading={loading} disabled={tooLong}>
            {a.confirm}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {a.danger && (
          <div className="flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            <TriangleAlert size={18} className="mt-0.5 shrink-0" />
            <p>
              {actionKey === 'suspend'
                ? 'Suspension takes effect immediately.'
                : 'Deleted content cannot be recovered.'}
            </p>
          </div>
        )}
        <Textarea
          id={noteId}
          label="Resolution note (optional)"
          placeholder="Visible to other moderators. e.g. Confirmed as a fake forward."
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
          }}
          error={tooLong ? 'Resolution notes must be 500 characters or fewer' : undefined}
        />
      </form>
    </Modal>
  );
}
