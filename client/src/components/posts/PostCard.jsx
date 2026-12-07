import { Fragment, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Ellipsis,
  Eye,
  EyeOff,
  Flag,
  Heart,
  Link as LinkIcon,
  Megaphone,
  MessageCircle,
  Pencil,
  Pin,
  PinOff,
  Share2,
  ShieldCheck,
  Tag,
  Trash2,
} from 'lucide-react';
import { postsApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Avatar, Badge, CommunityAvatar, ConfirmDialog, Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui';
import { ReportModal } from '@/components/ReportModal';
import { patchEntityInCaches, removeEntityFromCaches, restoreCaches } from '@/lib/cache';
import { cn, copyToClipboard, formatCount, fullDate, pluralize, timeAgo } from '@/lib/utils';
import { PostImages } from './PostImages';
import { EditPostModal } from './EditPostModal';
import { CommentSection } from './CommentSection';
import { cityHint, postLink, READ_MORE_AT, snippet } from './postHelpers';

const TOKEN_RE = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;

/** Renders text with clickable links (React escapes everything else). */
function RichText({ text }) {
  const parts = String(text || '').split(TOKEN_RE);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="font-medium text-brand-600 underline decoration-brand-300 underline-offset-2 hover:decoration-brand-500 dark:text-brand-400 dark:decoration-brand-500/50 [overflow-wrap:anywhere]"
      >
        {part.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}
        {part.replace(/^https?:\/\/(www\.)?/, '').length > 60 ? '...' : ''}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    )
  );
}

function truncate(text) {
  const lines = text.split('\n');
  let out = lines.length > 7 ? lines.slice(0, 6).join('\n') : text;
  if (out.length > READ_MORE_AT - 40) {
    const cut = out.slice(0, READ_MORE_AT - 40);
    const lastSpace = cut.lastIndexOf(' ');
    out = cut.slice(0, lastSpace > 200 ? lastSpace : cut.length);
  }
  return out.trimEnd();
}

function PostContent({ content, full }) {
  const [open, setOpen] = useState(false);
  const text = String(content || '');
  const isLong = text.length > READ_MORE_AT || text.split('\n').length > 8;
  if (!text.trim()) return null;
  const collapsed = !full && isLong && !open;
  return (
    <div className="mt-3 whitespace-pre-line break-words text-[15px] leading-[1.7] text-ink [overflow-wrap:anywhere]">
      <RichText text={collapsed ? `${truncate(text)}... ` : text} />
      {!full && isLong && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          className={cn('font-semibold text-brand-600 hover:underline dark:text-brand-400', !collapsed && 'ml-1 mt-1 block')}
          aria-expanded={!collapsed}
        >
          {collapsed ? 'Read more' : 'Show less'}
        </button>
      )}
    </div>
  );
}

const BURST = [0, 60, 120, 180, 240, 300];

function LikeButton({ liked, count, onToggle }) {
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (!liked) setBurst((b) => b + 1);
        onToggle();
      }}
      aria-pressed={liked}
      aria-label={liked ? `Unlike. ${count} ${count === 1 ? 'like' : 'likes'}` : `Like. ${count} ${count === 1 ? 'like' : 'likes'}`}
      className={cn(
        'group/like relative inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors',
        liked
          ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
          : 'text-muted hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400'
      )}
    >
      <span className="relative flex h-5 w-5 items-center justify-center">
        {burst > 0 &&
          BURST.map((deg) => (
            <motion.span
              key={`${burst}-${deg}`}
              className="absolute h-1.5 w-1.5 rounded-full bg-rose-500"
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{
                x: Math.cos((deg * Math.PI) / 180) * 16,
                y: Math.sin((deg * Math.PI) / 180) * 16,
                opacity: 0,
                scale: 0.4,
              }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          ))}
        {burst > 0 && (
          <motion.span
            key={`ring-${burst}`}
            className="absolute inset-0 rounded-full border-2 border-rose-400"
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: 2, opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          />
        )}
        <motion.span
          key={liked ? `on-${burst}` : 'off'}
          initial={liked ? { scale: 0.6 } : false}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 12 }}
          className="flex"
        >
          <Heart size={19} fill={liked ? 'currentColor' : 'none'} strokeWidth={liked ? 2 : 2.1} />
        </motion.span>
      </span>
      {count > 0 ? (
        <span className="relative inline-flex min-w-[1ch] overflow-hidden tabular-nums">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={count}
              initial={{ y: liked ? 12 : -12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: liked ? -12 : 12, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {formatCount(count)}
            </motion.span>
          </AnimatePresence>
        </span>
      ) : (
        <span className="hidden sm:inline">Like</span>
      )}
    </button>
  );
}

function ActionButton({ icon: Icon, count, label, onClick, active, ariaLabel, ...rest }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors disabled:opacity-60',
        active ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'
      )}
      {...rest}
    >
      <Icon size={19} />
      {count > 0 && <span className="tabular-nums">{formatCount(count)}</span>}
      <span className={cn('hidden sm:inline', count > 0 && 'sm:hidden md:inline')}>{label}</span>
    </button>
  );
}

/**
 * A post in a feed or on its own page.
 * <PostCard post showCommunity canModerate onDeleted />
 * Optional: expanded (detail mode: full text, no click-through), onCommentClick (detail mode),
 * canInteract (false = not a member, skip the optimistic like), highlightPinned.
 */
export function PostCard({
  post,
  showCommunity = true,
  canModerate = false,
  onDeleted,
  expanded = false,
  onCommentClick,
  canInteract,
  highlightPinned = false,
  className,
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [showComments, setShowComments] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const likeBusy = useRef(false);
  const [sharing, setSharing] = useState(false);

  const author = post?.author || null;
  const community = post?.community || null;
  const isAuthor = Boolean(user && author && author._id === user._id);
  const isAnnouncement = post?.type === 'announcement';
  const hint = useMemo(() => cityHint(author), [author]);
  const postId = post?._id;

  const joinHint = () => {
    toast.error(`Join ${community?.name || 'this community'} to like posts`, {
      description: 'Only members can like and comment. Joining takes one tap.',
      action: community?.slug ? { label: 'View community', onClick: () => navigate(`/c/${community.slug}`) } : undefined,
    });
  };

  /* ----------------------------- Like (optimistic) ----------------------------- */
  const like = useMutation({
    mutationFn: () => postsApi.like(postId),
    onMutate: () => {
      const snapshot = patchEntityInCaches(queryClient, postId, (p) => ({
        likedByMe: !p.likedByMe,
        likeCount: Math.max(0, (p.likeCount || 0) + (p.likedByMe ? -1 : 1)),
      }));
      // keep only the entries we actually changed, so rollback never clobbers unrelated caches
      const changed = snapshot.filter(([key, data]) => queryClient.getQueryData(key) !== data);
      return { changed };
    },
    onError: (err, _vars, ctx) => {
      restoreCaches(queryClient, ctx?.changed);
      if (err.status === 403) joinHint();
      else toast.error(err.message || "We couldn't update your like. Please try again.");
    },
    onSuccess: (res) => {
      if (res && typeof res.liked === 'boolean') {
        patchEntityInCaches(queryClient, postId, () => ({ likedByMe: res.liked, likeCount: Math.max(0, res.likeCount ?? 0) }));
      }
    },
    onSettled: () => {
      likeBusy.current = false;
    },
  });

  const toggleLike = () => {
    if (canInteract === false) {
      joinHint();
      return;
    }
    if (likeBusy.current) return;
    likeBusy.current = true;
    like.mutate();
  };

  /* ---------------------------------- Share ---------------------------------- */
  const share = async () => {
    if (sharing) return;
    // Always share the link for this page's origin; the API call only counts the share.
    const url = postLink(postId);
    const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const nativeShare = coarse && typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    setSharing(true);
    // Counting needs a signed-in user (guests still get the link).
    const counted = (user ? postsApi.share(postId) : Promise.resolve(null))
      .then((res) => {
        if (typeof res?.shareCount === 'number') patchEntityInCaches(queryClient, postId, () => ({ shareCount: res.shareCount }));
      })
      .catch(() => {});
    try {
      if (nativeShare) {
        // Open the share sheet right away (it needs the tap's user activation), count in parallel.
        try {
          await navigator.share({
            title: `${author?.name || 'A neighbour'} on Hometown Hub`,
            text: snippet(post.content, 100) || `A post in ${community?.name || 'Hometown Hub'}`,
            url,
          });
        } catch (err) {
          if (err?.name === 'AbortError') return;
          const okCopy = await copyToClipboard(url);
          if (okCopy) toast.success('Link copied', { description: 'Paste it anywhere to share this post.' });
          else toast.error("Couldn't share this post. Please copy the link from your browser.");
        }
      } else {
        // Copy straight away, while the click still counts as a user gesture.
        const okCopy = await copyToClipboard(url);
        if (okCopy) toast.success('Link copied', { description: 'Paste it anywhere to share this post.' });
        else toast.error("Couldn't copy the link. Please copy it from your browser.");
      }
      await counted;
    } finally {
      setSharing(false);
    }
  };

  const copyLink = async () => {
    const okCopy = await copyToClipboard(postLink(postId));
    if (okCopy) toast.success('Link copied');
    else toast.error("Couldn't copy the link.");
  };

  /* ------------------------------- Moderation -------------------------------- */
  const remove = useMutation({
    mutationFn: () => postsApi.remove(postId),
    onSuccess: () => {
      setDeleteOpen(false);
      removeEntityFromCaches(queryClient, postId);
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      if (community?._id) queryClient.invalidateQueries({ queryKey: ['community', community._id] });
      if (community?.slug) queryClient.invalidateQueries({ queryKey: ['community', community.slug] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('Post deleted');
      onDeleted?.(post);
    },
    onError: (err) => toast.error(err.message || "We couldn't delete this post."),
  });

  const pin = useMutation({
    mutationFn: () => postsApi.pin(postId, !post.isPinned),
    onSuccess: (updated) => {
      if (updated?._id) patchEntityInCaches(queryClient, postId, () => updated);
      if (community?._id) queryClient.invalidateQueries({ queryKey: ['community', community._id, 'posts'] });
      toast.success(updated?.isPinned ? 'Pinned to the top of the community' : 'Post unpinned');
    },
    onError: (err) => toast.error(err.message || "We couldn't update this post."),
  });

  const hide = useMutation({
    mutationFn: () => postsApi.hide(postId, !post.isHidden),
    onSuccess: (updated) => {
      if (updated?._id) patchEntityInCaches(queryClient, postId, () => updated);
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      if (community?.slug) queryClient.invalidateQueries({ queryKey: ['community', community.slug] });
      toast.success(updated?.isHidden ? 'Post hidden from members' : 'Post is visible again');
    },
    onError: (err) => toast.error(err.message || "We couldn't update this post."),
  });

  if (!post) return null;

  const canDelete = isAuthor || canModerate;
  const canReport = !isAuthor;

  const onCardClick = (e) => {
    if (expanded) return;
    if (!e.currentTarget.contains(e.target)) return; // clicks inside portals (modals, lightbox)
    if (e.target.closest('a,button,input,textarea,select,label,[role="menu"],[data-no-nav]')) return;
    if (window.getSelection?.()?.toString()) return;
    if (e.metaKey || e.ctrlKey) {
      window.open(`/posts/${postId}`, '_blank', 'noopener');
      return;
    }
    navigate(`/posts/${postId}`);
  };

  const timeEl = (
    <time dateTime={post.createdAt} title={fullDate(post.createdAt)}>
      {timeAgo(post.createdAt)}
    </time>
  );

  return (
    <article
      onClick={onCardClick}
      className={cn(
        'card group/post relative overflow-hidden transition-[box-shadow,border-color] duration-300',
        !expanded && 'cursor-pointer hover:shadow-(--shadow-lift)',
        isAnnouncement && 'border-brand-200 dark:border-brand-500/30',
        highlightPinned && post.isPinned && !isAnnouncement && 'border-amber-200 ring-1 ring-amber-200/60 dark:border-amber-500/30 dark:ring-amber-500/20',
        post.isHidden && 'border-dashed',
        className
      )}
      aria-label={author ? `Post by ${author.name}` : 'Post'}
    >
      {isAnnouncement && (
        <>
          <div className="bg-brand-gradient absolute inset-x-0 top-0 h-1" aria-hidden="true" />
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-brand-50/90 via-amber-50/30 to-transparent dark:from-brand-500/[0.09] dark:via-amber-500/[0.03]"
            aria-hidden="true"
          />
        </>
      )}
      {highlightPinned && post.isPinned && !isAnnouncement && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-amber-50/80 to-transparent dark:from-amber-500/[0.06]"
          aria-hidden="true"
        />
      )}

      <div className={cn('relative p-4 sm:p-5', post.isHidden && 'opacity-75')}>
        {(isAnnouncement || post.isPinned || post.isHidden) && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {isAnnouncement && (
              <Badge tone="brand" icon={Megaphone}>
                Announcement
              </Badge>
            )}
            {post.isPinned && (
              <Badge tone="amber" icon={Pin}>
                Pinned
              </Badge>
            )}
            {post.isHidden && (
              <Badge tone="rose" icon={EyeOff}>
                Hidden from members
              </Badge>
            )}
          </div>
        )}

        {/* Header */}
        <header className="flex items-start gap-3">
          {author ? (
            <Link to={`/u/${author._id}`} className="shrink-0 rounded-full" aria-label={`${author.name}'s profile`}>
              <Avatar user={author} size="md" className="h-11 w-11" />
            </Link>
          ) : (
            <Avatar name="Former member" size="md" className="h-11 w-11 opacity-70" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 leading-tight">
              {author ? (
                <Link to={`/u/${author._id}`} className="max-w-full truncate text-[15px] font-bold text-ink hover:underline">
                  {author.name}
                </Link>
              ) : (
                <span className="text-[15px] font-bold text-muted">Former member</span>
              )}
              {author?.role === 'platform_admin' && (
                <span className="inline-flex items-center text-teal-600 dark:text-teal-400" title="Hometown Hub team">
                  <ShieldCheck size={15} aria-label="Hometown Hub team" />
                </span>
              )}
              {showCommunity && community?.slug && (
                <>
                  <span className="text-sm text-subtle">in</span>
                  <Link
                    to={`/c/${community.slug}`}
                    className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-2/70 py-0.5 pl-0.5 pr-2.5 text-[13px] font-semibold text-ink transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/10 dark:hover:text-brand-300"
                  >
                    <CommunityAvatar community={community} size={20} className="rounded-full" />
                    <span className="truncate">{community.name}</span>
                  </Link>
                </>
              )}
            </div>
            <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px] text-muted">
              {hint && <span className="truncate">{hint}</span>}
              {hint && (
                <span aria-hidden="true" className="text-subtle">
                  ·
                </span>
              )}
              {expanded ? (
                <span className="shrink-0">{timeEl}</span>
              ) : (
                <Link to={`/posts/${postId}`} className="shrink-0 hover:text-ink hover:underline">
                  {timeEl}
                </Link>
              )}
              {post.editedAt && (
                <span className="shrink-0 text-subtle" title={`Edited ${fullDate(post.editedAt)}`}>
                  · Edited
                </span>
              )}
            </div>
          </div>

          <Dropdown
            width="w-56"
            className="-mr-1.5 -mt-1 shrink-0"
            trigger={(open) => (
              <button
                type="button"
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-xl text-subtle transition hover:bg-surface-2 hover:text-ink',
                  open && 'bg-surface-2 text-ink'
                )}
                aria-label="Post options"
                aria-haspopup="menu"
                aria-expanded={open}
              >
                <Ellipsis size={20} />
              </button>
            )}
          >
            <DropdownItem icon={LinkIcon} onClick={copyLink}>
              Copy link
            </DropdownItem>
            {isAuthor && (
              <DropdownItem icon={Pencil} onClick={() => setEditOpen(true)}>
                Edit post
              </DropdownItem>
            )}
            {canModerate && (
              <>
                <DropdownSeparator />
                <DropdownItem icon={post.isPinned ? PinOff : Pin} onClick={() => pin.mutate()} disabled={pin.isPending}>
                  {post.isPinned ? 'Unpin post' : 'Pin to top'}
                </DropdownItem>
                <DropdownItem icon={post.isHidden ? Eye : EyeOff} onClick={() => hide.mutate()} disabled={hide.isPending}>
                  {post.isHidden ? 'Unhide post' : 'Hide from members'}
                </DropdownItem>
              </>
            )}
            {(canReport || canDelete) && <DropdownSeparator />}
            {canReport && (
              <DropdownItem icon={Flag} onClick={() => setReportOpen(true)}>
                Report post
              </DropdownItem>
            )}
            {canDelete && (
              <DropdownItem icon={Trash2} danger onClick={() => setDeleteOpen(true)}>
                Delete post
              </DropdownItem>
            )}
          </Dropdown>
        </header>

        {/* Body */}
        <PostContent content={post.content} full={expanded} />

        {(post.category || (post.tags || []).length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {post.category && (
              <Badge tone="violet" icon={Tag} size="xs">
                {post.category}
              </Badge>
            )}
            {(post.tags || []).map((t) => (
              <span
                key={t}
                className="rounded-full bg-teal-50 px-2 py-0.5 text-[11.5px] font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
              >
                #{t}
              </span>
            ))}
          </div>
        )}

        {(post.images || []).length > 0 && <PostImages images={post.images} className="mt-3.5" eager={expanded} />}

        {/* Actions */}
        <div className="-mx-1.5 mt-3 flex items-center gap-0.5 border-t border-line pt-2 sm:gap-1">
          <LikeButton liked={Boolean(post.likedByMe)} count={post.likeCount || 0} onToggle={toggleLike} />
          <ActionButton
            icon={MessageCircle}
            count={post.commentCount || 0}
            label="Comment"
            ariaLabel={`${pluralize(post.commentCount || 0, 'comment')}. ${expanded ? 'Write a comment' : showComments ? 'Hide comments' : 'Show comments'}`}
            aria-expanded={expanded ? undefined : showComments}
            active={!expanded && showComments}
            onClick={() => (expanded ? onCommentClick?.() : setShowComments((s) => !s))}
          />
          <ActionButton
            icon={Share2}
            count={post.shareCount || 0}
            label="Share"
            ariaLabel={`Share. ${pluralize(post.shareCount || 0, 'share')}`}
            onClick={share}
            disabled={sharing}
          />
          {!expanded && (
            <Link
              to={`/posts/${postId}`}
              className="ml-auto hidden h-10 items-center rounded-xl px-3 text-[13px] font-semibold text-subtle transition hover:bg-surface-2 hover:text-ink focus-visible:opacity-100 group-hover/post:opacity-100 sm:inline-flex [@media(hover:hover)]:opacity-0"
            >
              View post
            </Link>
          )}
        </div>
      </div>

      {/* Inline comments */}
      <AnimatePresence initial={false}>
        {!expanded && showComments && (
          <motion.div
            key="comments"
            data-no-nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="relative cursor-default overflow-hidden border-t border-line bg-surface-2/30"
          >
            <div className="p-4 sm:px-5">
              <CommentSection post={post} canModerate={canModerate} canComment={canInteract === false ? false : undefined} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <EditPostModal open={editOpen} onClose={() => setEditOpen(false)} post={post} />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => !remove.isPending && remove.mutate()}
        loading={remove.isPending}
        title="Delete this post?"
        description={
          isAuthor
            ? 'Your post and all of its comments will be removed for everyone. This cannot be undone.'
            : 'This post and all of its comments will be removed for everyone. This cannot be undone.'
        }
        confirmLabel="Delete post"
      />
      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} targetType="post" targetId={postId} />
    </article>
  );
}

export default PostCard;
