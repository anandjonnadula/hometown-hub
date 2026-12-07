import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, MapPin, MessageSquare, Sparkles, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge, Button, CommunityAvatar, CommunityCover, Skeleton } from '@/components/ui';
import { cn, formatCount, placeLabel, pluralize } from '@/lib/utils';
import { JoinButton } from './JoinButton';
import { categoryMeta } from './meta';

function CardAction({ community, user, size, disableLink, compact = false }) {
  const status = community?.myMembership?.status;
  // Without navigation (e.g. onboarding) members keep the Joined/Leave button instead of a View link.
  if (!user || (status === 'approved' && !disableLink)) {
    return (
      <Button to={`/c/${community.slug}`} size={size} variant="outline" rightIcon={ArrowRight} className="relative z-10">
        View
      </Button>
    );
  }
  return <JoinButton community={community} membership={community.myMembership ?? null} size={size} compact={compact} className="relative z-10" />;
}

/**
 * Community preview card.
 * <CommunityCard community={c} variant="default|compact" />
 * The whole card links to /c/:slug (stretched link); buttons sit above the link layer.
 * Optional: disableLink (no navigation, e.g. during onboarding), hideAction (no button, e.g. a live preview).
 */
export function CommunityCard({ community, variant = 'default', disableLink = false, hideAction = false, className }) {
  const { user } = useAuth();
  if (!community) return null;
  const href = `/c/${community.slug}`;
  const place = placeLabel(community.location, { short: true });
  const meta = categoryMeta(community.category);
  const CategoryIcon = meta.icon;
  const locked = community.privacy === 'approval_required';
  const title = disableLink ? (
    <span>{community.name}</span>
  ) : (
    <Link to={href} className="outline-none after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-brand-500/60">
      {community.name}
    </Link>
  );

  if (variant === 'compact') {
    return (
      <div
        className={cn(
          'group relative flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:border-line-strong hover:shadow-(--shadow-soft)',
          className
        )}
      >
        <CommunityAvatar community={community} size={48} className="transition-transform duration-300 group-hover:scale-105" />
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 truncate font-sans text-[15px] font-bold tracking-normal text-ink">
            <span className="truncate">{title}</span>
            {locked && <Lock size={13} className="shrink-0 text-subtle" aria-label="Approval required" />}
          </h3>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted">
            <span className="shrink-0 font-semibold text-ink/80">{pluralize(community.memberCount ?? 0, 'member')}</span>
            {place && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate" title={place}>{place}</span>
              </>
            )}
          </p>
          {community.matchReason && (
            <p className="mt-1 flex min-w-0 items-center gap-1 text-[11.5px] font-semibold text-teal-700 dark:text-teal-300" title={community.matchReason}>
              <Sparkles size={11} className="shrink-0" />
              <span className="truncate">{community.matchReason}</span>
            </p>
          )}
        </div>
        {!hideAction && (
          <div className="shrink-0">
            <CardAction community={community} user={user} size="sm" disableLink={disableLink} compact />
          </div>
        )}
      </div>
    );
  }

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className={cn(
        '@container group card relative flex h-full flex-col overflow-hidden transition-shadow duration-300 hover:shadow-(--shadow-lift)',
        className
      )}
    >
      <div className="relative aspect-[16/7] overflow-hidden">
        <CommunityCover community={community} overlay className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.06]" />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {community.category ? (
            <Badge tone="glass" icon={CategoryIcon}>
              {community.category}
            </Badge>
          ) : (
            <span />
          )}
          {locked && (
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white backdrop-blur-md" title="Approval required to join">
              <Lock size={13} strokeWidth={2.4} />
              <span className="sr-only">Approval required to join</span>
            </span>
          )}
        </div>
        {community.matchReason && (
          <div className="absolute inset-x-3 bottom-3">
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-teal-500/90 px-2.5 py-1 text-[11.5px] font-bold text-white shadow-lg backdrop-blur">
              <Sparkles size={12} className="shrink-0" />
              <span className="truncate">{community.matchReason}</span>
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-1 text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-400">
          {title}
        </h3>
        {place && (
          <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-muted">
            <MapPin size={14} className="shrink-0 text-brand-500" />
            <span className="truncate">{place}</span>
          </p>
        )}
        <p className="mb-4 mt-2.5 line-clamp-2 min-h-[2.75rem] text-sm leading-relaxed text-muted">
          {community.description || 'A new corner of Hometown Hub.'}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex min-w-0 items-center gap-3 text-[13px] font-semibold text-muted">
            <span className="inline-flex items-center gap-1.5" title={pluralize(community.memberCount ?? 0, 'member')}>
              <Users size={15} className="text-teal-600 dark:text-teal-400" />
              <span className="tabular-nums text-ink">{formatCount(community.memberCount)}</span>
              <span className="hidden @[21rem]:inline">{(community.memberCount ?? 0) === 1 ? 'member' : 'members'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5" title={pluralize(community.postCount ?? 0, 'post')}>
              <MessageSquare size={15} className="text-amber-600 dark:text-amber-400" />
              <span className="tabular-nums text-ink">{formatCount(community.postCount)}</span>
              <span className="hidden @[21rem]:inline">{(community.postCount ?? 0) === 1 ? 'post' : 'posts'}</span>
            </span>
          </div>
          {!hideAction && (
            <div className="shrink-0">
              <CardAction community={community} user={user} size="sm" disableLink={disableLink} />
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}

/** Layout-matching skeleton for CommunityCard. */
export function CommunityCardSkeleton({ variant = 'default', className }) {
  if (variant === 'compact') {
    return (
      <div className={cn('flex items-center gap-3 rounded-2xl border border-line bg-surface p-3', className)}>
        <Skeleton className="h-12 w-12 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <Skeleton className="h-9 w-20 rounded-xl" />
      </div>
    );
  }
  return (
    <div className={cn('card overflow-hidden', className)}>
      <Skeleton className="aspect-[16/7] w-full rounded-none" />
      <div className="space-y-3 p-5">
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-3.5 w-2/5" />
        <div className="space-y-2 pt-1">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-4/5" />
        </div>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default CommunityCard;
