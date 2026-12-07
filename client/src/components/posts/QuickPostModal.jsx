import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ArrowLeft, Check, ChevronRight, Compass, Megaphone, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge, Button, CommunityAvatar, EmptyState, ErrorState, Modal, Skeleton } from '@/components/ui';
import { placeLabel, pluralize } from '@/lib/utils';
import { PostComposer } from './PostComposer';
import { useMyMemberships } from './postHelpers';

const LAST_KEY = 'hh-last-post-community';

function readLast() {
  try {
    return localStorage.getItem(LAST_KEY) || '';
  } catch {
    return '';
  }
}

function writeLast(id) {
  try {
    localStorage.setItem(LAST_KEY, id);
  } catch {
    /* storage unavailable */
  }
}

function PickSkeleton() {
  return (
    <div className="space-y-2.5" role="status" aria-label="Loading your communities">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-line p-3">
          <Skeleton className="h-12 w-12 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function QuickPostContent({ onClose }) {
  const navigate = useNavigate();
  const { isPlatformAdmin } = useAuth();
  const { communities, isLoading, isError, error, refetch } = useMyMemberships();
  const [selectedId, setSelectedId] = useState(null);
  const [direction, setDirection] = useState(1);
  const lastId = useMemo(readLast, []);

  const ordered = useMemo(() => {
    if (!lastId) return communities;
    const last = communities.find((c) => c._id === lastId);
    return last ? [last, ...communities.filter((c) => c._id !== lastId)] : communities;
  }, [communities, lastId]);

  // Only one community: skip straight to writing.
  useEffect(() => {
    if (!selectedId && communities.length === 1) setSelectedId(communities[0]._id);
  }, [communities, selectedId]);

  const selected = communities.find((c) => c._id === selectedId) || null;
  const canAnnounce = Boolean(selected && (isPlatformAdmin || ['admin', 'moderator'].includes(selected.myMembership?.role)));

  const choose = (c) => {
    setDirection(1);
    setSelectedId(c._id);
    writeLast(c._id);
  };

  if (isLoading) return <PickSkeleton />;
  if (isError) return <ErrorState error={error} onRetry={refetch} title="We couldn't load your communities" className="py-8" />;
  if (!communities.length) {
    return (
      <EmptyState
        compact
        icon={Users}
        title="Join a community first"
        description="Posts live inside hometown communities. Find your village, town or city and join in to start sharing."
        action={
          <Button
            leftIcon={Compass}
            onClick={() => {
              onClose();
              navigate('/explore');
            }}
          >
            Explore communities
          </Button>
        }
      />
    );
  }

  return (
    <div className="relative">
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        {!selected ? (
          <motion.div
            key="pick"
            custom={direction}
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.18 }}
          >
            <p className="mb-3 text-sm text-muted">Where would you like to post?</p>
            <ul className="space-y-2.5" role="list">
              {ordered.map((c, i) => {
                const role = c.myMembership?.role;
                return (
                  <li key={c._id}>
                    <motion.button
                      type="button"
                      onClick={() => choose(c)}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 6) * 0.03 }}
                      className="group flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-brand-300 hover:bg-brand-50/50 hover:shadow-(--shadow-soft) dark:hover:border-brand-500/40 dark:hover:bg-brand-500/[0.06]"
                    >
                      <CommunityAvatar community={c} size={48} />
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-semibold text-ink">{c.name}</span>
                          {c._id === lastId && communities.length > 1 && (
                            <Badge tone="teal" size="xs">
                              Last used
                            </Badge>
                          )}
                        </span>
                        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted">
                          <span className="truncate">{placeLabel(c.location, { short: true }) || c.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">{pluralize(c.memberCount || 0, 'member')}</span>
                        </span>
                      </span>
                      {(role === 'admin' || role === 'moderator') && (
                        <Badge tone="brand" size="xs" className="hidden min-[400px]:inline-flex">
                          {role === 'admin' ? 'Admin' : 'Moderator'}
                        </Badge>
                      )}
                      <ChevronRight size={18} className="shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
                    </motion.button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        ) : (
          <motion.div
            key="compose"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.18 }}
          >
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-2.5 pr-2">
              <CommunityAvatar community={selected} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-subtle">Posting in</p>
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                  <Check size={14} className="shrink-0 text-emerald-500" />
                  <span className="truncate">{selected.name}</span>
                </p>
              </div>
              {communities.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={ArrowLeft}
                  onClick={() => {
                    setDirection(-1);
                    setSelectedId(null);
                  }}
                >
                  Change
                </Button>
              )}
            </div>
            {canAnnounce && (
              <p className="mb-3 flex items-center gap-1.5 text-xs text-muted">
                <Megaphone size={13} className="text-brand-500" /> You can post this as an announcement to notify every member.
              </p>
            )}
            <PostComposer
              key={selected._id}
              community={selected}
              canAnnounce={canAnnounce}
              variant="plain"
              startExpanded
              autoFocus
              toastOnSuccess={false}
              onPosted={(post) => {
                writeLast(selected._id);
                onClose();
                toast.success(post?.type === 'announcement' ? 'Announcement posted' : `Posted in ${selected.name}`, {
                  description: post?.type === 'announcement' ? 'Every member has been notified.' : 'Your neighbours can see it now.',
                  action: post?._id ? { label: 'View post', onClick: () => navigate(`/posts/${post._id}`) } : undefined,
                });
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The global "+" flow: choose one of my communities, write, post. */
export function QuickPostModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Share with your hometown" description="Post an update, a question or a photo in a few taps." size="lg">
      {open ? <QuickPostContent onClose={onClose} /> : null}
    </Modal>
  );
}

export default QuickPostModal;
