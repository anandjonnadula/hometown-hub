import { useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ChevronDown, Ellipsis, Eye, EyeOff, Flag, LoaderCircle, MessageCircle, RotateCcw, SendHorizontal, Trash2, Users } from 'lucide-react';
import { postsApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Avatar, Badge, Button, ConfirmDialog, Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui';
import { ReportModal } from '@/components/ReportModal';
import { flattenPages, nextPageParam, useInfiniteSentinel } from '@/hooks';
import { patchEntityInCaches, removeEntityFromCaches } from '@/lib/cache';
import { cn, fullDate, timeAgo } from '@/lib/utils';
import { CharRing, useAutoGrow } from './ComposerParts';
import { CommentSkeleton } from './PostSkeleton';
import { COMMENT_MAX, fieldErrors, uniqueById, useMyMemberships } from './postHelpers';

const PAGE_SIZE = 20;

function CommentItem({ comment, post, canModerate, onRemoved, onChanged }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const author = comment.author;
  const isOwn = Boolean(user && author && author._id === user._id);
  const isPostAuthor = Boolean(author && post.author && author._id === post.author._id);

  // Drops the comment from this post's comment pages and lowers meta.total once on
  // every page (the section reads total from the last loaded page). Then clears it
  // from any other cache; it is already gone from the comments key, so no double count.
  const dropFromCaches = () => {
    queryClient.setQueryData(qk.comments(post._id), (data) => {
      if (!data?.pages?.some((p) => p?.items?.some((i) => i?._id === comment._id))) return data;
      return {
        ...data,
        pages: data.pages.map((p) => ({
          ...p,
          items: (p.items || []).filter((i) => i?._id !== comment._id),
          meta: p.meta ? { ...p.meta, total: Math.max(0, (p.meta.total || 0) - 1) } : p.meta,
        })),
      };
    });
    removeEntityFromCaches(queryClient, comment._id);
  };

  const remove = useMutation({
    mutationFn: () => postsApi.removeComment(comment._id),
    onSuccess: () => {
      setConfirmOpen(false);
      dropFromCaches();
      // A hidden comment was already left out of commentCount (the server does the same).
      if (!comment.isHidden) {
        patchEntityInCaches(queryClient, post._id, (p) => ({ commentCount: Math.max(0, (p.commentCount || 0) - 1) }));
      }
      onRemoved?.(comment._id);
      toast.success('Comment deleted');
    },
    onError: (err) => {
      if (err.status === 404) {
        setConfirmOpen(false);
        dropFromCaches();
        onRemoved?.(comment._id);
      }
      toast.error(err.message || "We couldn't delete that comment.");
    },
  });

  const hide = useMutation({
    mutationFn: () => postsApi.hideComment(comment._id, !comment.isHidden),
    onSuccess: (updated) => {
      const isHidden = Boolean(updated?.isHidden);
      patchEntityInCaches(queryClient, comment._id, () => ({ isHidden }));
      // The post's commentCount only counts visible comments, so keep it in step.
      if (isHidden !== Boolean(comment.isHidden)) {
        patchEntityInCaches(queryClient, post._id, (p) => ({ commentCount: Math.max(0, (p.commentCount || 0) + (isHidden ? -1 : 1)) }));
      }
      onChanged?.({ ...comment, isHidden });
      toast.success(isHidden ? 'Comment hidden from members' : 'Comment is visible again');
    },
    onError: (err) => toast.error(err.message || "We couldn't update that comment."),
  });

  const canDelete = isOwn || canModerate;
  const canReport = !isOwn && Boolean(author);
  const hasMenu = canDelete || canModerate || canReport;

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="group/comment flex gap-2.5"
    >
      {author ? (
        <Link to={`/u/${author._id}`} className="mt-0.5 shrink-0 rounded-full" aria-label={`${author.name}'s profile`}>
          <Avatar user={author} size="sm" />
        </Link>
      ) : (
        <Avatar name="Former member" size="sm" className="mt-0.5 opacity-70" />
      )}
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            'rounded-2xl rounded-tl-md px-3.5 py-2.5 transition-colors',
            comment.isHidden ? 'border border-dashed border-line-strong bg-surface-2/50 opacity-70' : 'bg-surface-2'
          )}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            {author ? (
              <Link to={`/u/${author._id}`} className="truncate text-[13.5px] font-bold text-ink hover:underline">
                {author.name}
              </Link>
            ) : (
              <span className="text-[13.5px] font-bold text-muted">Former member</span>
            )}
            {isPostAuthor && (
              <Badge tone="brand" size="xs">
                Author
              </Badge>
            )}
            {comment.isHidden && (
              <Badge tone="rose" size="xs" icon={EyeOff}>
                Hidden
              </Badge>
            )}
          </div>
          <p className="mt-0.5 whitespace-pre-line break-words text-[14.5px] leading-relaxed text-ink [overflow-wrap:anywhere]">{comment.content}</p>
        </div>
        <div className="mt-1 px-2 text-xs text-subtle">
          <time dateTime={comment.createdAt} title={fullDate(comment.createdAt)}>
            {timeAgo(comment.createdAt)}
          </time>
        </div>
      </div>
      {hasMenu && (
        <Dropdown
          width="w-52"
          className="-mr-1 shrink-0 self-start"
          trigger={(open) => (
            <button
              type="button"
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-xl text-subtle transition hover:bg-surface-2 hover:text-ink',
                // Hidden until hover only on devices that can hover; always visible on touch.
                'sm:[@media(hover:hover)]:opacity-0 sm:focus-visible:opacity-100 sm:group-hover/comment:opacity-100',
                open && 'bg-surface-2 text-ink sm:[@media(hover:hover)]:opacity-100'
              )}
              aria-label="Comment options"
              aria-haspopup="menu"
              aria-expanded={open}
            >
              <Ellipsis size={18} />
            </button>
          )}
        >
          {canModerate && (
            <DropdownItem icon={comment.isHidden ? Eye : EyeOff} onClick={() => hide.mutate()} disabled={hide.isPending}>
              {comment.isHidden ? 'Unhide comment' : 'Hide comment'}
            </DropdownItem>
          )}
          {canReport && (
            <DropdownItem icon={Flag} onClick={() => setReportOpen(true)}>
              Report comment
            </DropdownItem>
          )}
          {canDelete && (
            <>
              {(canModerate || canReport) && <DropdownSeparator />}
              <DropdownItem icon={Trash2} danger onClick={() => setConfirmOpen(true)}>
                Delete comment
              </DropdownItem>
            </>
          )}
        </Dropdown>
      )}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => !remove.isPending && remove.mutate()}
        loading={remove.isPending}
        title="Delete this comment?"
        description={isOwn ? 'This removes your comment for everyone. It cannot be undone.' : 'This removes the comment for everyone. It cannot be undone.'}
        confirmLabel="Delete"
      />
      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} targetType="comment" targetId={comment._id} />
    </motion.li>
  );
}

function CommentComposer({ post, composerRef, onAdded }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const localRef = useRef(null);
  const ref = composerRef || localRef;
  useAutoGrow(ref, text, { max: 220 });

  const add = useMutation({
    mutationFn: (content) => postsApi.addComment(post._id, content),
    onSuccess: (comment) => {
      setText('');
      setError('');
      onAdded?.(comment);
      patchEntityInCaches(queryClient, post._id, (p) => ({ commentCount: (p.commentCount || 0) + 1 }));
    },
    onError: (err) => {
      const mapped = fieldErrors(err);
      if (mapped.content) setError(mapped.content);
      toast.error(err.message || "We couldn't post your comment.");
    },
  });

  const trimmed = text.trim();
  const over = text.length > COMMENT_MAX;

  const submit = () => {
    if (add.isPending) return;
    if (!trimmed) {
      setError('Write a comment first.');
      return;
    }
    if (over) {
      setError(`Comments can be at most ${COMMENT_MAX} characters.`);
      return;
    }
    add.mutate(trimmed);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-start gap-2.5"
      noValidate
    >
      <Avatar user={user} size="sm" className="mt-1 hidden min-[400px]:inline-flex" />
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            'flex items-end gap-1 rounded-2xl border bg-surface pl-3.5 pr-1.5 transition focus-within:border-brand-300 focus-within:ring-4 focus-within:ring-brand-500/10',
            error ? 'border-rose-400' : 'border-line-strong'
          )}
        >
          <label htmlFor={`comment-${post._id}`} className="sr-only">
            Write a comment
          </label>
          <textarea
            id={`comment-${post._id}`}
            ref={ref}
            rows={1}
            value={text}
            readOnly={add.isPending}
            placeholder="Write a comment..."
            enterKeyHint="send"
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            aria-invalid={Boolean(error) || undefined}
            className="block min-h-[44px] w-full resize-none bg-transparent py-2.5 text-[14.5px] leading-relaxed text-ink outline-none placeholder:text-subtle"
          />
          <button
            type="submit"
            disabled={!trimmed || over || add.isPending}
            className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-(--shadow-glow) transition active:scale-95 disabled:bg-none disabled:bg-surface-3 disabled:text-subtle disabled:shadow-none"
            aria-label="Send comment"
          >
            {add.isPending ? <LoaderCircle size={18} className="animate-spin" /> : <SendHorizontal size={18} />}
          </button>
        </div>
        <div className="mt-1 flex min-h-5 items-center justify-between gap-2 px-1">
          {error ? (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          ) : (
            <span className="hidden text-[11px] text-subtle sm:inline">Enter to send, Shift + Enter for a new line</span>
          )}
          <CharRing length={text.length} max={COMMENT_MAX} showFrom={0.85} />
        </div>
      </div>
    </form>
  );
}

/**
 * Comments for a post: oldest first, paginated, with composer for approved members.
 * Props: post, canModerate, canComment (auto-detected from my communities when omitted),
 * joinAction (node shown to non-members), infinite (auto-load on scroll), composerRef.
 */
export function CommentSection({ post, canModerate = false, canComment, joinAction, infinite = false, composerRef, className }) {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const { isMemberOf, isLoading: membershipLoading } = useMyMemberships();
  const [recent, setRecent] = useState([]);
  const allowed = canComment ?? isMemberOf(post.community?._id);

  const query = useInfiniteQuery({
    queryKey: qk.comments(post._id),
    queryFn: ({ pageParam }) => postsApi.comments(post._id, { page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(post?._id),
  });

  const { data, isLoading, isError, error, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  const loaded = useMemo(() => uniqueById(flattenPages(data)), [data]);
  const comments = useMemo(() => {
    const ids = new Set(loaded.map((c) => c._id));
    return [...loaded, ...recent.filter((c) => !ids.has(c._id))];
  }, [loaded, recent]);
  const total = data?.pages?.[data.pages.length - 1]?.meta?.total ?? comments.length;
  const remaining = Math.max(0, total - loaded.length);

  const sentinelRef = useInfiniteSentinel(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, infinite && Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError);

  // Called by the composer after a successful add.
  const onCommentAdded = (comment) => {
    const cached = queryClient.getQueryData(qk.comments(post._id));
    if (cached?.pages?.length && !hasNextPage) {
      queryClient.setQueryData(qk.comments(post._id), (d) => {
        if (!d?.pages?.length) return d;
        const pages = d.pages.map((p) => (p.meta ? { ...p, meta: { ...p.meta, total: (p.meta.total || 0) + 1 } } : p));
        const lastIndex = pages.length - 1;
        pages[lastIndex] = { ...pages[lastIndex], items: [...(pages[lastIndex].items || []), comment] };
        return { ...d, pages };
      });
    } else {
      setRecent((r) => [...r, comment]);
    }
  };

  return (
    <div className={cn('space-y-4', className)}>
      {isLoading ? (
        <div className="space-y-4" role="status" aria-label="Loading comments">
          <CommentSkeleton />
          <CommentSkeleton />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-2/60 px-4 py-6 text-center" role="alert">
          <p className="text-sm text-muted">{error?.message || "We couldn't load the comments."}</p>
          <Button size="sm" variant="outline" leftIcon={RotateCcw} onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : comments.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-4 py-7 text-center">
          <span className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <MessageCircle size={20} />
          </span>
          <p className="text-sm font-semibold text-ink">No comments yet</p>
          <p className="mt-0.5 text-[13px] text-muted">{allowed ? 'Start the conversation. Say hello!' : 'Be the first once you join.'}</p>
        </div>
      ) : (
        <ul className="space-y-3.5">
          <AnimatePresence initial={false}>
            {comments.map((c) => (
              <CommentItem
                key={c._id}
                comment={c}
                post={post}
                canModerate={canModerate}
                onRemoved={(id) => setRecent((r) => r.filter((x) => x._id !== id))}
                onChanged={(next) => setRecent((r) => r.map((x) => (x._id === next._id ? next : x)))}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}

      {hasNextPage && !isLoading && (
        <div ref={sentinelRef} className="flex justify-center">
          {infinite ? (
            isFetchingNextPage && (
              <span className="inline-flex items-center gap-2 text-sm text-muted">
                <LoaderCircle size={16} className="animate-spin" /> Loading more comments
              </span>
            )
          ) : (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 disabled:opacity-60 dark:text-brand-400 dark:hover:bg-brand-500/10"
            >
              {isFetchingNextPage ? <LoaderCircle size={16} className="animate-spin" /> : <ChevronDown size={16} />}
              {remaining > 0 ? `View ${remaining} more comment${remaining === 1 ? '' : 's'}` : 'View more comments'}
            </button>
          )}
        </div>
      )}

      {allowed ? (
        <CommentComposer post={post} composerRef={composerRef} onAdded={onCommentAdded} />
      ) : membershipLoading && canComment === undefined ? null : (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-brand-200/70 bg-linear-to-r from-brand-50 to-amber-50/60 p-4 sm:flex-row sm:items-center dark:border-brand-500/25 dark:from-brand-500/10 dark:to-amber-500/5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 text-brand-600 shadow-(--shadow-soft) dark:bg-white/10 dark:text-brand-300">
            <Users size={19} />
          </span>
          <p className="flex-1 text-sm text-ink">
            <span className="font-semibold">Join {post.community?.name || 'this community'}</span>
            <span className="text-muted"> to comment and join the conversation.</span>
          </p>
          {joinAction ||
            (post.community?.slug && pathname !== `/c/${post.community.slug}` && (
              <Button size="sm" variant="outline" to={`/c/${post.community.slug}`}>
                View community
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}

export default CommentSection;
