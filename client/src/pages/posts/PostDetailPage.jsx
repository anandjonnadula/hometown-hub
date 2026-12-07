import { useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Compass, House, Lock, MapPin, MessageCircle, SearchX, Users } from 'lucide-react';
import { postsApi, qk } from '@/api';
import { useDocumentTitle } from '@/hooks';
import { useCommunity } from '@/hooks/useCommunity';
import { Button, CommunityCover, ErrorState, Skeleton } from '@/components/ui';
import { JoinButton } from '@/components/community/JoinButton';
import { PostCard } from '@/components/posts/PostCard';
import { CommentSection } from '@/components/posts/CommentSection';
import { CommentSkeleton, PostSkeleton } from '@/components/posts/PostSkeleton';
import { findCachedPost, snippet } from '@/components/posts/postHelpers';
import { formatCount, placeLabel, pluralize } from '@/lib/utils';

function FriendlyScreen({ icon: Icon, title, description, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card relative mx-auto mt-4 max-w-xl overflow-hidden px-6 py-14 text-center"
    >
      <div className="bg-mesh pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="relative">
        <div className="relative mx-auto mb-6 h-20 w-20">
          <span className="absolute inset-0 rounded-[26px] bg-brand-400/25 blur-xl" aria-hidden="true" />
          <span className="relative flex h-20 w-20 items-center justify-center rounded-[26px] border border-brand-200 bg-linear-to-br from-brand-50 to-amber-50 text-brand-600 dark:border-brand-500/30 dark:from-brand-500/15 dark:to-amber-500/10 dark:text-brand-300">
            <Icon size={34} strokeWidth={1.8} />
          </span>
        </div>
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{description}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">{children}</div>
      </div>
    </motion.div>
  );
}

function CommunityAside({ data }) {
  const { community, membership, permissions } = data;
  const members = community.memberCount ?? data.stats?.members ?? 0;
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-24 space-y-4">
        <div className="card overflow-hidden">
          <CommunityCover community={community} className="aspect-[2.4/1]" overlay />
          <div className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">Posted in</p>
            <Link to={`/c/${community.slug}`} className="mt-1 block font-display text-lg font-semibold leading-snug text-ink hover:underline">
              {community.name}
            </Link>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              {placeLabel(community.location, { short: true }) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} /> {placeLabel(community.location, { short: true })}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Users size={13} /> {pluralize(members, 'member')}
              </span>
            </div>
            {community.description && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted">{community.description}</p>}
            <div className="mt-4 flex flex-col gap-2">
              {!permissions?.canPost && membership?.status !== 'banned' && <JoinButton community={community} membership={membership} className="w-full" />}
              <Button to={`/c/${community.slug}`} variant="outline" size="sm" rightIcon={ArrowRight} className="w-full">
                Visit community
              </Button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

export default function PostDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const composerRef = useRef(null);
  const commentsRef = useRef(null);

  const postQuery = useQuery({
    queryKey: qk.post(id),
    queryFn: () => postsApi.get(id),
    placeholderData: () => findCachedPost(queryClient, id),
    enabled: Boolean(id),
  });
  const post = postQuery.data;
  const slug = post?.community?.slug;
  const communityQuery = useCommunity(slug);
  const communityData = communityQuery.data;
  const permissions = communityData?.permissions;

  const title = post
    ? `${post.author?.name || 'Former member'}: ${snippet(post.content, 48) || (post.images?.length ? 'Photo' : 'Post')}`
    : postQuery.isError
      ? postQuery.error?.status === 403
        ? 'Private post'
        : 'Post not found'
      : 'Post';
  useDocumentTitle(title);

  const focusComposer = () => {
    const el = composerRef.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => el.focus({ preventScroll: true }), 300);
    } else {
      commentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const backLink = slug ? (
    <Link
      to={`/c/${slug}`}
      className="group mb-4 inline-flex h-10 max-w-full items-center gap-2 rounded-xl pr-3 text-sm font-semibold text-muted transition hover:text-ink"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface transition group-hover:-translate-x-0.5 group-hover:border-line-strong">
        <ArrowLeft size={17} />
      </span>
      <span className="truncate">Back to {post.community.name}</span>
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/home'))}
      className="group mb-4 inline-flex h-10 items-center gap-2 rounded-xl pr-3 text-sm font-semibold text-muted transition hover:text-ink"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface transition group-hover:-translate-x-0.5">
        <ArrowLeft size={17} />
      </span>
      Back
    </button>
  );

  /* ---------------------------- Loading / errors ---------------------------- */
  if (postQuery.isLoading && !post) {
    return (
      <div className="mx-auto max-w-5xl">
        <Skeleton className="mb-4 h-10 w-48 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-5">
            <PostSkeleton withImage />
            <div className="card space-y-4 p-5">
              <Skeleton className="h-5 w-32" />
              <CommentSkeleton />
              <CommentSkeleton />
            </div>
          </div>
          <Skeleton className="hidden h-80 rounded-2xl lg:block" />
        </div>
      </div>
    );
  }

  if (postQuery.isError && !post) {
    const status = postQuery.error?.status;
    if (status === 404 || status === 400) {
      return (
        <FriendlyScreen
          icon={SearchX}
          title="Post not found"
          description="This post may have been deleted by its author or removed by the community moderators."
        >
          <Button to="/home" leftIcon={House}>
            Back to your feed
          </Button>
          <Button to="/explore" variant="outline" leftIcon={Compass}>
            Explore communities
          </Button>
        </FriendlyScreen>
      );
    }
    if (status === 403) {
      return (
        <FriendlyScreen
          icon={Lock}
          title="This post is in a private community"
          description="Only approved members can see posts here. Find the community and ask to join to read along."
        >
          <Button to="/explore" leftIcon={Compass}>
            Find the community
          </Button>
          <Button to="/home" variant="outline" leftIcon={House}>
            Back to your feed
          </Button>
        </FriendlyScreen>
      );
    }
    return (
      <div className="mx-auto max-w-2xl">
        {backLink}
        <div className="card">
          <ErrorState error={postQuery.error} onRetry={postQuery.refetch} title="We couldn't load this post" />
        </div>
      </div>
    );
  }

  if (!post) return null;

  const canModerate = Boolean(permissions?.canModerate);
  const canComment = permissions ? Boolean(permissions.canPost) : undefined;
  const joinAction =
    communityData && !permissions?.canPost && communityData.membership?.status !== 'banned' ? (
      <JoinButton community={communityData.community} membership={communityData.membership} size="sm" />
    ) : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">{post.author?.name ? `Post by ${post.author.name}` : 'Post'}</h1>
      {backLink}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <PostCard
              key={post._id}
              post={post}
              expanded
              showCommunity
              canModerate={canModerate}
              canInteract={canComment}
              onCommentClick={focusComposer}
              onDeleted={() => {
                navigate(slug ? `/c/${slug}` : '/home', { replace: true });
                setTimeout(() => queryClient.removeQueries({ queryKey: qk.post(id), exact: true }), 0);
              }}
            />
          </motion.div>

          <motion.section
            ref={commentsRef}
            id="comments"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="card scroll-mt-24 p-4 sm:p-5"
            aria-labelledby="comments-heading"
          >
            <h2 id="comments-heading" className="mb-4 flex items-center gap-2 font-sans text-base font-bold text-ink">
              <MessageCircle size={18} className="text-brand-500" />
              Comments
              {post.commentCount > 0 && (
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-bold tabular-nums text-muted">{formatCount(post.commentCount)}</span>
              )}
            </h2>
            <CommentSection
              post={post}
              canModerate={canModerate}
              canComment={canComment}
              joinAction={joinAction}
              composerRef={composerRef}
              infinite
            />
          </motion.section>
        </div>

        {communityData?.community ? (
          <CommunityAside data={communityData} />
        ) : (
          <div className="hidden lg:block">{communityQuery.isLoading && <Skeleton className="h-80 rounded-2xl" />}</div>
        )}
      </div>
    </div>
  );
}
