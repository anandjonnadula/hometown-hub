import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ExternalLink, Flag, Inbox, Settings2, ShieldAlert, Users } from 'lucide-react';
import { useDocumentTitle } from '@/hooks';
import { useCommunity } from '@/hooks/useCommunity';
import { Button, CommunityAvatar, ErrorState, Skeleton, Tabs } from '@/components/ui';
import { CommunityNotFound, RoleBadge, StatusScreen } from '@/components/community/CommunityBits';
import { RequestsPanel } from '@/components/community/manage/RequestsPanel';
import { MembersPanel } from '@/components/community/manage/MembersPanel';
import { DetailsPanel } from '@/components/community/manage/DetailsPanel';
import { ReportsPanel } from '@/components/community/manage/ReportsPanel';
import { totalOf, useCommunityReports, usePendingRequests } from '@/components/community/manage/shared';
import { formatCount, placeLabel } from '@/lib/utils';

const TAB_VALUES = ['requests', 'members', 'details', 'reports'];

function ManageSkeleton() {
  return (
    <div className="mx-auto max-w-5xl" aria-busy="true" aria-label="Loading moderator tools">
      <Skeleton className="mb-6 h-5 w-40" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-64 max-w-full" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
      <Skeleton className="mt-8 h-12 w-full rounded-xl" />
      <div className="mt-6 space-y-3">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function ManageCommunity() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError, error, refetch } = useCommunity(slug);
  const community = data?.community;
  const permissions = data?.permissions || {};
  const canModerate = Boolean(permissions.canModerate);
  useDocumentTitle(community ? `Manage ${community.name}` : 'Manage community');

  const pending = usePendingRequests(community?._id, canModerate);
  const openReports = useCommunityReports(community?._id, 'open', canModerate);

  const tab = TAB_VALUES.includes(params.get('tab')) ? params.get('tab') : 'requests';
  const setTab = (value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === 'requests') next.delete('tab');
        else next.set('tab', value);
        return next;
      },
      { replace: true }
    );

  if (isLoading) return <ManageSkeleton />;
  if (isError || !community) {
    if (!error || error.status === 404) return <CommunityNotFound />;
    return (
      <div className="card mx-auto max-w-5xl">
        <ErrorState error={error} onRetry={refetch} title="We couldn't load this community" />
      </div>
    );
  }

  if (!canModerate) {
    return (
      <StatusScreen
        icon={ShieldAlert}
        tone="rose"
        title="Only moderators can manage this community"
        description="Moderator tools are reserved for the community's admins and moderators. If you'd like to help out, reach out to one of them."
        actions={
          <>
            <Button to={`/c/${community.slug}`} leftIcon={ArrowLeft}>
              Back to {community.name.length > 28 ? 'community' : community.name}
            </Button>
            <Button to="/explore" variant="outline">
              Explore
            </Button>
          </>
        }
      />
    );
  }

  const pendingCount = totalOf(pending.data);
  const reportCount = totalOf(openReports.data);
  const role = data.membership?.status === 'approved' ? data.membership.role : null;

  const tabs = [
    { value: 'requests', label: 'Join requests', icon: Inbox, count: pendingCount || undefined },
    { value: 'members', label: 'Members', icon: Users, count: formatCount(data.stats?.members ?? community.memberCount ?? 0) },
    { value: 'details', label: 'Rules and details', icon: Settings2 },
    { value: 'reports', label: 'Reports', icon: Flag, count: reportCount || undefined },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <Link to={`/c/${community.slug}`} className="mb-5 inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-semibold text-muted transition hover:text-ink">
        <ArrowLeft size={17} /> Back to community
      </Link>

      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-(--shadow-soft) sm:p-6"
      >
        <div className="bg-mesh pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <CommunityAvatar community={community} size={64} className="rounded-2xl shadow-(--shadow-soft)" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">Moderator tools</p>
            <h1 className="mt-0.5 break-words text-2xl font-semibold text-ink sm:text-3xl">{community.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
              {placeLabel(community.location, { short: true }) && <span>{placeLabel(community.location, { short: true })}</span>}
              {role && role !== 'member' && <RoleBadge role={role} size="xs" />}
              {!role && permissions.isAdmin && <span className="font-semibold text-ink">Platform admin</span>}
            </div>
          </div>
          <Button to={`/c/${community.slug}`} variant="outline" size="sm" rightIcon={ExternalLink} className="self-start sm:self-center">
            View community
          </Button>
        </div>
      </motion.header>

      <Tabs value={tab} onChange={setTab} items={tabs} className="mt-6" />

      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="mt-6">
        {tab === 'requests' && <RequestsPanel community={community} />}
        {tab === 'members' && <MembersPanel community={community} permissions={permissions} />}
        {tab === 'details' && <DetailsPanel key={community._id} community={community} />}
        {tab === 'reports' && <ReportsPanel community={community} />}
      </motion.div>
    </div>
  );
}
