import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ban, Check, Clock, LogOut, Plus, UserPlus, X } from 'lucide-react';
import { communitiesApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Button, ConfirmDialog } from '@/components/ui';
import { patchEntityInCaches, restoreCaches } from '@/lib/cache';
import { cn } from '@/lib/utils';

const BUTTON_SIZES = { xs: 'xs', sm: 'sm', md: 'md', lg: 'lg' };

/** Refreshes every view that depends on a membership change. */
export function invalidateMembership(queryClient, community) {
  if (!community) return;
  queryClient.invalidateQueries({ queryKey: qk.community(community.slug) });
  queryClient.invalidateQueries({ queryKey: ['community', community._id] });
  // Keep suggestion lists stable on screen (a just-joined card shows "Joined" instead of vanishing),
  // but mark them stale so the next visit is fresh.
  queryClient.invalidateQueries({ queryKey: ['communities'], predicate: (q) => q.queryKey[1] !== 'suggested' });
  queryClient.invalidateQueries({ queryKey: qk.suggested, refetchType: 'none' });
  queryClient.invalidateQueries({ queryKey: ['me'] });
  queryClient.invalidateQueries({ queryKey: ['feed'] });
  queryClient.invalidateQueries({ queryKey: ['events'] });
}

/** Writes membership + member count into every cached copy of the community. Returns a rollback snapshot. */
function writeMembership(queryClient, community, membership, memberCount) {
  const snapshot = patchEntityInCaches(queryClient, community._id, (c) => ({
    myMembership: membership,
    memberCount: memberCount ?? c.memberCount,
  }));
  queryClient.setQueryData(qk.community(community.slug), (d) =>
    d?.community
      ? {
          ...d,
          membership,
          community: { ...d.community, memberCount: memberCount ?? d.community.memberCount },
          stats: d.stats ? { ...d.stats, members: memberCount ?? d.stats.members } : d.stats,
        }
      : d
  );
  return snapshot;
}

/** Cached lists that only members of a private community may read. */
const PRIVATE_LISTS = ['posts', 'events', 'members', 'reports'];

/**
 * Join / request / leave / cancel button with optimistic updates.
 * <JoinButton community={c} membership={c.myMembership} size="sm" />
 * compact: short "Request" label (full text stays in aria-label) for narrow rails.
 */
export function JoinButton({ community, membership: membershipProp, size = 'md', className, fullWidth = false, compact = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmMode, setConfirmMode] = useState('leave'); // 'leave' | 'cancel'
  const [confirmOpen, setConfirmOpen] = useState(false);

  const membership = membershipProp !== undefined ? membershipProp : community?.myMembership ?? null;
  const status = membership?.status || null;
  const needsApproval = community?.privacy === 'approval_required';
  const name = community?.name || 'this community';

  const mutation = useMutation({
    mutationFn: (kind) => (kind === 'join' ? communitiesApi.join(community._id) : communitiesApi.leave(community._id)),
    onMutate: async (kind) => {
      await queryClient.cancelQueries({ queryKey: qk.community(community.slug) });
      const cachedCount = queryClient.getQueryData(qk.community(community.slug))?.community?.memberCount;
      const current = Number(cachedCount ?? community.memberCount ?? 0);
      let nextMembership = null;
      let nextCount = current;
      if (kind === 'join') {
        nextMembership = { role: 'member', status: needsApproval ? 'pending' : 'approved' };
        if (!needsApproval) nextCount = current + 1;
      } else if (status === 'approved') {
        nextCount = Math.max(0, current - 1);
      }
      const snapshot = writeMembership(queryClient, community, nextMembership, nextCount);
      return { snapshot, previousStatus: status };
    },
    onError: (err, _kind, ctx) => {
      restoreCaches(queryClient, ctx?.snapshot);
      toast.error(err?.message || 'Something went wrong. Please try again.');
    },
    onSuccess: (data, kind, ctx) => {
      if (kind === 'join') {
        const next = data?.membership || { role: 'member', status: needsApproval ? 'pending' : 'approved' };
        writeMembership(queryClient, community, next, data?.memberCount);
        if (next.status === 'pending') {
          toast.success('Request sent to the moderators', { description: "We'll let you know once you're approved." });
        } else {
          toast.success(`Welcome to ${name}!`, { description: 'Say hello to your neighbours in the feed.' });
        }
      } else {
        writeMembership(queryClient, community, null, data?.memberCount);
        // Leaving a private community ends read access: mark the cached page as locked and drop
        // its member-only lists before anything is invalidated, so nothing refetches them into a 403.
        if (needsApproval && ctx?.previousStatus === 'approved' && user?.role !== 'platform_admin') {
          queryClient.setQueryData(qk.community(community.slug), (d) =>
            d?.permissions ? { ...d, permissions: { ...d.permissions, canView: false, canPost: false, canModerate: false, isAdmin: false } } : d
          );
          PRIVATE_LISTS.forEach((key) => queryClient.removeQueries({ queryKey: ['community', community._id, key] }));
        }
        toast.success(ctx?.previousStatus === 'pending' ? 'Join request cancelled' : `You left ${name}`);
      }
    },
    onSettled: () => {
      setConfirmOpen(false);
      invalidateMembership(queryClient, community);
    },
  });

  if (!community || (community.status && community.status !== 'approved')) return null;

  const btnSize = BUTTON_SIZES[size] || 'md';
  const busy = mutation.isPending;
  const joining = busy && mutation.variables === 'join';
  const stop = (e) => e.stopPropagation();
  const width = fullWidth && 'w-full';

  if (!user) {
    return (
      <Button
        size={btnSize}
        leftIcon={Plus}
        className={cn(width, className)}
        onClick={(e) => {
          stop(e);
          navigate(`/login?next=${encodeURIComponent(`/c/${community.slug}`)}`);
        }}
      >
        Join
      </Button>
    );
  }

  let button;
  if (status === 'banned') {
    button = (
      <Button size={btnSize} variant="outline" leftIcon={Ban} disabled className={cn(width, className)} title="You can't join this community">
        Banned
      </Button>
    );
  } else if (status === 'approved' || status === 'pending') {
    const pending = status === 'pending';
    button = (
      <Button
        size={btnSize}
        variant="outline"
        loading={busy}
        onClick={(e) => {
          stop(e);
          if (busy) return;
          setConfirmMode(pending ? 'cancel' : 'leave');
          setConfirmOpen(true);
        }}
        aria-label={pending ? `Requested. Cancel your request to join ${name}` : `Joined. Leave ${name}`}
        className={cn(
          'group/join min-w-[7rem]',
          pending
            ? 'border-amber-300 text-amber-700 hover:border-amber-400 hover:bg-amber-50 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10'
            : 'border-emerald-300 text-emerald-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/10 dark:hover:text-rose-300',
          width,
          className
        )}
      >
        {busy ? (
          joining ? (
            pending ? 'Sending' : 'Joining'
          ) : pending ? (
            'Cancelling'
          ) : (
            'Leaving'
          )
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 group-hover/join:hidden">
              {pending ? <Clock size={16} /> : <Check size={16} strokeWidth={2.6} />}
              {pending ? 'Requested' : 'Joined'}
            </span>
            <span className="hidden items-center gap-1.5 group-hover/join:inline-flex">
              {pending ? <X size={16} /> : <LogOut size={16} />}
              {pending ? 'Cancel' : 'Leave'}
            </span>
          </>
        )}
      </Button>
    );
  } else {
    // No membership (or a previously rejected request).
    button = (
      <Button
        size={btnSize}
        variant={needsApproval ? 'teal' : 'primary'}
        leftIcon={needsApproval ? UserPlus : Plus}
        loading={busy}
        aria-label={compact && needsApproval ? `${status === 'rejected' ? 'Request again' : 'Request'} to join ${name}` : undefined}
        className={cn(width, className)}
        onClick={(e) => {
          stop(e);
          if (!busy) mutation.mutate('join');
        }}
      >
        {busy && !joining ? 'Leaving' : needsApproval ? (compact ? 'Request' : status === 'rejected' ? 'Request again' : 'Request to join') : 'Join'}
      </Button>
    );
  }

  const cancelling = confirmMode === 'cancel';
  return (
    <>
      {button}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => !busy && setConfirmOpen(false)}
        onConfirm={() => !busy && mutation.mutate('leave')}
        loading={busy}
        title={cancelling ? 'Cancel your request?' : `Leave ${name}?`}
        description={
          cancelling
            ? "The moderators won't see your request anymore. You can always ask again later."
            : needsApproval
              ? "You'll stop seeing its posts in your feed. Rejoining needs moderator approval again."
              : "You'll stop seeing its posts and events in your feed. You can rejoin any time."
        }
        confirmLabel={cancelling ? 'Cancel request' : 'Leave community'}
        cancelLabel={cancelling ? 'Keep request' : 'Stay'}
      />
    </>
  );
}

export default JoinButton;
