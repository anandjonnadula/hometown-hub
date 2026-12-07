import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

/** Layout-matching placeholder for a PostCard. */
export function PostSkeleton({ withImage = false, className }) {
  return (
    <div className={cn('card overflow-hidden p-4 sm:p-5', className)} aria-hidden="true">
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-40 max-w-[60%]" />
          <Skeleton className="h-3 w-56 max-w-[80%]" />
        </div>
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
      <div className="mt-4 space-y-2.5">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-[92%]" />
        <Skeleton className="h-3.5 w-[64%]" />
      </div>
      {withImage && <Skeleton className="mt-4 aspect-[16/9] w-full rounded-2xl" />}
      <div className="mt-4 flex gap-2 border-t border-line pt-3">
        <Skeleton className="h-9 w-20 rounded-xl" />
        <Skeleton className="h-9 w-20 rounded-xl" />
        <Skeleton className="h-9 w-20 rounded-xl" />
      </div>
    </div>
  );
}

export function PostSkeletonList({ count = 3, className }) {
  return (
    <div className={cn('space-y-4', className)} role="status" aria-label="Loading posts">
      {Array.from({ length: count }, (_, i) => (
        <PostSkeleton key={i} withImage={i % 3 === 1} />
      ))}
    </div>
  );
}

export function CommentSkeleton() {
  return (
    <div className="flex gap-3" aria-hidden="true">
      <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2 rounded-2xl bg-surface-2/60 p-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-[85%]" />
      </div>
    </div>
  );
}

export default PostSkeleton;
