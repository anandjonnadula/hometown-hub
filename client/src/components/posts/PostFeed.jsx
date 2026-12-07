import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { ErrorState } from '@/components/ui';
import { cn } from '@/lib/utils';
import { flattenPages, useInfiniteSentinel } from '@/hooks';
import { PostCard } from './PostCard';
import { PostSkeleton, PostSkeletonList } from './PostSkeleton';
import { uniqueById } from './postHelpers';

/**
 * Renders an infinite list of PostCards from a useInfiniteQuery result.
 * cardProps(post) returns extra props for each PostCard.
 * `insertAfter` = { index, node } renders a node after the Nth post (e.g. suggestions).
 */
export function PostFeed({ query, cardProps, empty, endLabel = "You're all caught up", insertAfter, skeletonCount = 3 }) {
  const { data, isLoading, isError, error, refetch, hasNextPage, isFetchingNextPage, fetchNextPage, isFetchNextPageError } = query;
  const posts = useMemo(() => uniqueById(flattenPages(data)), [data]);

  const sentinelRef = useInfiniteSentinel(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) fetchNextPage();
  }, Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError);

  if (isLoading) return <PostSkeletonList count={skeletonCount} />;
  if (isError && !posts.length) {
    return (
      <div className="card">
        <ErrorState error={error} onRetry={refetch} title="We couldn't load these posts" />
      </div>
    );
  }
  if (!posts.length) return empty || null;

  return (
    <div>
      <div className="space-y-4" role="feed" aria-busy={isFetchingNextPage || undefined}>
        <AnimatePresence>
          {posts.map((post, i) => (
            <motion.div
              key={post._id}
              layout="position"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.4, delay: Math.min(i % 10, 6) * 0.04, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
            >
              <PostCard post={post} {...(cardProps ? cardProps(post) : {})} />
              {insertAfter && i === Math.min(insertAfter.index, posts.length - 1) && <div className={cn('mt-4', insertAfter.className)}>{insertAfter.node}</div>}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div ref={sentinelRef} className="pt-4">
        {isFetchingNextPage ? (
          <div className="space-y-4">
            <PostSkeleton />
            <p className="flex items-center justify-center gap-2 text-sm text-muted">
              <LoaderCircle size={16} className="animate-spin" /> Loading more posts
            </p>
          </div>
        ) : isFetchNextPageError ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => fetchNextPage()}
              className="h-10 rounded-xl px-4 text-sm font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
            >
              Couldn't load more. Tap to retry
            </button>
          </div>
        ) : !hasNextPage && posts.length > 2 ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-brand-500">
              <Sparkles size={18} />
            </span>
            <p className="text-sm font-semibold text-ink">{endLabel}</p>
            <p className="text-xs text-muted">Check back later for fresh news from home.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default PostFeed;
