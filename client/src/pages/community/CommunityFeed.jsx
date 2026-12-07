import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Ban, Hourglass, Lock, Megaphone, Newspaper, PenLine, Users } from 'lucide-react';
import { postsApi, qk } from '@/api';
import { useDocumentTitle, nextPageParam } from '@/hooks';
import { EmptyState, Tabs } from '@/components/ui';
import { JoinButton } from '@/components/community/JoinButton';
import { PostComposer } from '@/components/posts/PostComposer';
import { PostFeed } from '@/components/posts/PostFeed';

function LockedState({ community, membership }) {
  const pending = membership?.status === 'pending';
  const banned = membership?.status === 'banned';
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card relative overflow-hidden px-6 py-12 text-center sm:py-16">
      <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" aria-hidden="true" />
      <div className="relative">
        <div className="relative mx-auto mb-6 h-20 w-20">
          <span className="absolute inset-0 rounded-[26px] bg-brand-400/25 blur-xl" aria-hidden="true" />
          <span className="relative flex h-20 w-20 items-center justify-center rounded-[26px] border border-brand-200 bg-linear-to-br from-brand-50 to-amber-50 text-brand-600 dark:border-brand-500/30 dark:from-brand-500/15 dark:to-amber-500/10 dark:text-brand-300">
            {banned ? <Ban size={34} strokeWidth={1.8} /> : pending ? <Hourglass size={34} strokeWidth={1.8} /> : <Lock size={34} strokeWidth={1.8} />}
          </span>
        </div>
        <h2 className="text-2xl font-semibold text-ink">
          {banned ? "You can't view this community" : pending ? 'Your request is pending' : 'This community is private'}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">
          {banned
            ? 'The moderators of this community have restricted your access.'
            : pending
              ? `The admins of ${community.name} will review your request soon. You'll get a notification as soon as you're in.`
              : `Posts, events and members of ${community.name} are visible to members only. Ask to join and an admin will review your request.`}
        </p>
        {!banned && (
          <div className="mt-7 flex justify-center">
            <JoinButton community={community} membership={membership} />
          </div>
        )}
      </div>
    </motion.div>
  );
}

function JoinBanner({ community, membership }) {
  const pending = membership?.status === 'pending';
  const banned = membership?.status === 'banned';
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brand-200/80 bg-linear-to-r from-brand-50 via-amber-50/70 to-teal-50/60 p-4 sm:p-5 dark:border-brand-500/25 dark:from-brand-500/10 dark:via-amber-500/5 dark:to-teal-500/5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-brand-600 shadow-(--shadow-soft) dark:bg-white/10 dark:text-brand-300">
          {pending ? <Hourglass size={20} /> : banned ? <Ban size={20} /> : <PenLine size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">
            {banned ? "You can't post here" : pending ? 'Your join request is pending' : `Join ${community.name} to post`}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {banned
              ? 'Your access to posting in this community has been restricted.'
              : pending
                ? 'You can read along for now. Posting and commenting unlock once an admin approves you.'
                : 'Members can share updates, like, comment and RSVP to events.'}
          </p>
        </div>
        {!banned && <JoinButton community={community} membership={membership} className="w-full sm:w-auto" />}
      </div>
    </div>
  );
}

export default function CommunityFeed() {
  const ctx = useOutletContext() || {};
  const { community, membership, permissions = {} } = ctx;
  const [type, setType] = useState('all');
  useDocumentTitle(community?.name || 'Community');

  const params = type === 'announcement' ? { type: 'announcement' } : {};
  const posts = useInfiniteQuery({
    queryKey: qk.communityPosts(community?._id, params),
    queryFn: ({ pageParam }) => postsApi.list(community._id, { ...params, page: pageParam, limit: 10 }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(community?._id && permissions.canView),
  });

  if (!community) return null;
  if (!permissions.canView) return <LockedState community={community} membership={membership} />;

  const canPost = Boolean(permissions.canPost);
  const canModerate = Boolean(permissions.canModerate);

  return (
    <div className="space-y-5">
      {canPost ? (
        <PostComposer community={community} canAnnounce={canModerate} />
      ) : (
        <JoinBanner community={community} membership={membership} />
      )}

      <div className="flex items-center justify-between gap-3">
        <Tabs
          variant="pill"
          value={type}
          onChange={setType}
          items={[
            { value: 'all', label: 'All posts', icon: Newspaper },
            { value: 'announcement', label: 'Announcements', icon: Megaphone },
          ]}
        />
      </div>

      <PostFeed
        key={type}
        query={posts}
        endLabel={type === 'announcement' ? "That's every announcement" : `You've reached the beginning of ${community.name}`}
        cardProps={() => ({ showCommunity: false, canModerate, canInteract: canPost, highlightPinned: true })}
        empty={
          <div className="card">
            {type === 'announcement' ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements yet"
                description={
                  canModerate
                    ? 'Use the composer above and switch on "Post as announcement" to notify every member.'
                    : 'Important updates from the admins will appear here.'
                }
              />
            ) : (
              <EmptyState
                icon={Users}
                title="No posts yet"
                description={
                  canPost
                    ? `Be the first to say hello to ${community.name}. Share news, a memory or a question.`
                    : `Nobody has posted in ${community.name} yet. Join and start the conversation!`
                }
              />
            )}
          </div>
        }
      />
    </div>
  );
}
