import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarCheck,
  CalendarDays,
  ChartArea,
  ChartPie,
  Check,
  CircleCheck,
  FileText,
  Flag,
  Gauge,
  Hourglass,
  LayoutDashboard,
  Minus,
  Trophy,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { adminApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Avatar, Badge, Button, CommunityAvatar, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { cn, formatCount, placeLabel, pluralize, timeAgo } from '@/lib/utils';
import { StatCard, StatCardSkeleton } from '@/components/admin/StatCard';
import { CategoryDonut, GrowthChart, TopCommunities } from '@/components/admin/charts';
import { useChartTheme } from '@/components/admin/adminUtils';
import { CommunityDetailModal, isAlreadyReviewed, RejectModal, useReviewCommunity } from '@/components/admin/CommunityReview';

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Working late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Card shell for dashboard panels. */
function Panel({ title, subtitle, icon: Icon, action, children, className, bodyClassName, index = 0 }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 + index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className={cn('card flex min-w-0 flex-col p-5 sm:p-6', className)}
    >
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
              <Icon size={18} />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="font-sans text-base font-bold tracking-normal text-ink">{title}</h2>
            {subtitle && <p className="text-[13px] text-muted">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className={cn('min-w-0 flex-1', bodyClassName)}>{children}</div>
    </motion.section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-44 w-full rounded-3xl" />
      <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Skeleton className="h-[26rem] rounded-2xl xl:col-span-2" />
        <Skeleton className="h-[26rem] rounded-2xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

/**
 * Direction of the week-over-week community growth rate.
 * null means last week had no joins and this week has some, so a percentage would mislead.
 */
function growthTrend(rate) {
  if (rate === null) return 'new';
  const v = Number(rate) || 0;
  if (v > 0) return 'up';
  if (v < 0) return 'down';
  return 'flat';
}

const GROWTH_BADGE = {
  up: { icon: TrendingUp, label: 'Up', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  down: { icon: TrendingDown, label: 'Down', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
  flat: { icon: Minus, label: 'Flat', cls: 'bg-surface-2 text-muted ring-1 ring-line' },
};

function GrowthBadge({ trend }) {
  const meta = GROWTH_BADGE[trend] || GROWTH_BADGE.flat;
  const Icon = meta.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold tabular-nums', meta.cls)}>
      <Icon size={13} strokeWidth={2.5} />
      {meta.label}
    </span>
  );
}

export default function AdminDashboard() {
  useDocumentTitle('Admin overview');
  const { user } = useAuth();
  const theme = useChartTheme();
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: qk.admin.stats,
    queryFn: adminApi.stats,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const review = useReviewCommunity();
  const [detail, setDetail] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const busyId = review.isPending ? review.variables?.community?._id : null;

  const daily = useMemo(() => data?.charts?.daily ?? [], [data]);
  const sparks = useMemo(() => {
    const totalUsers = data?.totals?.users || 0;
    // Running total of users over the 30 days, derived backwards from today's total.
    let after = 0;
    const cumulative = new Array(daily.length);
    for (let i = daily.length - 1; i >= 0; i -= 1) {
      cumulative[i] = Math.max(0, totalUsers - after);
      after += daily[i].users || 0;
    }
    return {
      users: cumulative,
      newUsers: daily.slice(-14).map((d) => d.users || 0),
      // Distinct communities with a visible post each day (only when the API sends it).
      activeCommunities: daily.some((d) => d.activeCommunities !== undefined) ? daily.map((d) => d.activeCommunities || 0) : null,
      memberships: daily.map((d) => d.memberships || 0),
    };
  }, [daily, data]);

  if (isPending) return <DashboardSkeleton />;
  if (isError) {
    return (
      <div className="card">
        <ErrorState error={error} onRetry={refetch} title="We couldn't load the dashboard" />
      </div>
    );
  }

  const totals = data?.totals || {};
  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const pending = data?.recent?.communities || [];
  const pendingTotal = totals.pendingCommunities || 0;
  const growthTrendKey = growthTrend(kpis.communityGrowthRate);
  const growth = Number(kpis.communityGrowthRate) || 0;
  const joinsThisWeek = Number(kpis.joinsThisWeek) || 0;
  const participationEvents = kpis.participationEvents ?? totals.events ?? 0;
  const firstName = (user?.name || '').split(' ')[0] || 'there';
  const now = new Date();
  // Same date style as the member home hero (follows the browser locale).
  const today = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  const growthCard = {
    new: { icon: TrendingUp, tone: 'emerald', sub: `+${pluralize(joinsThisWeek, 'join')} this week` },
    up: { icon: TrendingUp, tone: 'emerald', sub: 'member joins, this week vs last' },
    down: { icon: TrendingDown, tone: 'rose', sub: 'member joins, this week vs last' },
    flat: { icon: Minus, tone: 'neutral', sub: 'member joins, same as last week' },
  }[growthTrendKey];

  const cards = [
    {
      icon: Users,
      label: 'Registered users',
      value: totals.users,
      sub: `${pluralize(totals.memberships || 0, 'membership')} across communities`,
      tone: 'brand',
      spark: sparks.users,
      sparkColor: theme.series[0],
      to: '/admin/users',
    },
    {
      icon: Building2,
      label: 'Active communities',
      value: kpis.activeCommunities,
      sub: `of ${formatCount(totals.communities || 0)} approved · posted in last 30d`,
      tone: 'teal',
      spark: sparks.activeCommunities,
      sparkColor: theme.series[1],
      to: '/admin/communities?status=approved',
    },
    {
      icon: Activity,
      label: 'Daily active users',
      value: kpis.dau,
      sub: `${formatCount(kpis.wau || 0)} active this week`,
      tone: 'sky',
    },
    {
      icon: Gauge,
      label: 'Engagement rate',
      value: kpis.engagementRate,
      decimals: 1,
      sub: 'interactions per post (30d)',
      tone: 'violet',
    },
    {
      icon: CalendarCheck,
      label: 'Event participation',
      value: kpis.eventParticipationRate,
      decimals: 1,
      sub: `avg RSVPs across ${pluralize(participationEvents, 'event')}`,
      tone: 'emerald',
    },
    {
      icon: growthCard.icon,
      label: 'Community growth',
      value: growth,
      display: growthTrendKey === 'new' ? 'New' : undefined,
      decimals: Number.isInteger(growth) ? 0 : 1,
      suffix: '%',
      sub: growthCard.sub,
      tone: growthCard.tone,
      spark: sparks.memberships,
      sparkColor: theme.series[2],
      // 'New' already says it all; an 'Up' badge next to it would repeat it.
      badge: growthTrendKey === 'new' ? null : <GrowthBadge trend={growthTrendKey} />,
    },
    {
      icon: UserPlus,
      label: 'New users this week',
      value: kpis.newUsersThisWeek,
      sub: 'signups in the last 7 days',
      tone: 'amber',
      spark: sparks.newUsers,
      sparkColor: theme.series[2],
    },
    {
      icon: Flag,
      label: 'Open reports',
      value: totals.openReports,
      sub: totals.openReports ? 'waiting for a decision' : 'all clear, nice work',
      tone: 'rose',
      to: '/admin/reports',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-(--shadow-soft) sm:p-8"
      >
        <div className="bg-mesh pointer-events-none absolute inset-0 opacity-90" />
        <div className="bg-dots pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-40 [mask-image:linear-gradient(to_left,black,transparent)]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
              <LayoutDashboard size={14} /> {today}
            </p>
            <h1 className="text-3xl font-semibold text-ink sm:text-4xl">
              {greeting(now)}, <span className="text-gradient">{firstName}</span>
            </h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">
              {pendingTotal || totals.openReports
                ? `You have ${pluralize(pendingTotal, 'community request')} and ${pluralize(totals.openReports || 0, 'open report')} waiting for you.`
                : 'Everything is reviewed. Here is how your hometown network is doing today.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { icon: FileText, label: pluralize(totals.posts || 0, 'post') },
                { icon: CalendarDays, label: pluralize(totals.events || 0, 'event') },
                { icon: Building2, label: pluralize(totals.communities || 0, 'community', 'communities') },
              ].map((p) => (
                <span key={p.label} className="glass inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink">
                  <p.icon size={13} className="text-subtle" /> {p.label}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button to="/admin/communities" leftIcon={Hourglass}>
              Review queue
              {pendingTotal > 0 && <span className="rounded-full bg-white/25 px-2 py-0.5 text-xs tabular-nums">{pendingTotal}</span>}
            </Button>
            <Button to="/admin/reports" variant="outline" leftIcon={Flag}>
              Reports
              {totals.openReports > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs tabular-nums text-white">{totals.openReports}</span>
              )}
            </Button>
          </div>
        </div>
      </motion.section>

      {/* KPI grid */}
      <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2 xl:grid-cols-4">
        {cards.map((c, i) => (
          <StatCard key={c.label} index={i} {...c} />
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          title="Growth over 30 days"
          subtitle="New users, posts and memberships per day"
          icon={ChartArea}
          className="xl:col-span-2"
          bodyClassName="flex flex-col"
          index={0}
        >
          {/* fill: the chart grows to the row height set by the donut panel, so no blank band is left under it. */}
          <GrowthChart data={daily} fill />
        </Panel>
        <Panel title="Communities by category" subtitle="Approved communities" icon={ChartPie} index={1}>
          <CategoryDonut data={charts.communitiesByCategory || []} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel
          title="Top communities"
          subtitle="By members"
          icon={Trophy}
          index={2}
          action={
            <Link to="/explore" className="link inline-flex items-center gap-1 text-sm">
              Explore <ArrowRight size={14} />
            </Link>
          }
        >
          <TopCommunities data={charts.topCommunities || []} />
        </Panel>

        <Panel
          title="Pending approvals"
          subtitle={pendingTotal ? `${pluralize(pendingTotal, 'request')} waiting` : 'Nothing waiting'}
          icon={Hourglass}
          index={3}
          action={
            <Link to="/admin/communities" className="link inline-flex items-center gap-1 text-sm">
              Full queue <ArrowRight size={14} />
            </Link>
          }
        >
          {pending.length === 0 ? (
            <EmptyState
              compact
              icon={CircleCheck}
              title="All caught up"
              description="No communities are waiting for approval right now."
            />
          ) : (
            <ul className="-mx-2 space-y-1">
              <AnimatePresence initial={false}>
                {pending.map((c) => {
                  const creator = c.createdBy && typeof c.createdBy === 'object' ? c.createdBy : null;
                  const loading = busyId === c._id;
                  return (
                    <motion.li
                      key={c._id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 30, transition: { duration: 0.2 } }}
                      className="flex flex-col gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-surface-2/70 sm:flex-row sm:items-center"
                    >
                      <button
                        type="button"
                        onClick={() => setDetail(c)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        aria-label={`Review ${c.name}`}
                      >
                        <CommunityAvatar community={c} size={44} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-ink">{c.name}</span>
                          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                            {creator && <Avatar user={creator} size="xs" />}
                            <span className="truncate">
                              {creator ? creator.name : 'Former member'} · {placeLabel(c.location, { short: true }) || 'No location'} · {timeAgo(c.createdAt)}
                            </span>
                          </span>
                        </span>
                      </button>
                      <div className="flex shrink-0 gap-2 pl-14 sm:pl-0">
                        <Button
                          size="sm"
                          leftIcon={Check}
                          loading={loading}
                          onClick={() => !loading && review.mutate({ community: c, status: 'approved' })}
                          aria-label={`Approve ${c.name}`}
                        >
                          Approve
                        </Button>
                        <Button size="sm" variant="danger-soft" leftIcon={X} disabled={loading} onClick={() => setRejecting(c)} aria-label={`Reject ${c.name}`}>
                          Reject
                        </Button>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
              {pendingTotal > pending.length && (
                <li className="px-2 pt-2">
                  <Link to="/admin/communities" className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong text-sm font-semibold text-muted transition hover:border-brand-300 hover:text-ink">
                    <Badge tone="amber" size="xs">+{pendingTotal - pending.length}</Badge> more in the queue <ArrowRight size={14} />
                  </Link>
                </li>
              )}
            </ul>
          )}
        </Panel>
      </div>

      <CommunityDetailModal
        open={Boolean(detail)}
        community={detail}
        onClose={() => setDetail(null)}
        onApprove={(c) => review.mutate({ community: c, status: 'approved' }, { onSuccess: () => setDetail(null) })}
        onReject={(c) => {
          setDetail(null);
          setRejecting(c);
        }}
        approving={Boolean(detail) && busyId === detail?._id}
      />
      <RejectModal
        open={Boolean(rejecting)}
        community={rejecting}
        loading={Boolean(rejecting) && busyId === rejecting?._id}
        onClose={() => setRejecting(null)}
        onConfirm={(reason) =>
          review.mutate(
            { community: rejecting, status: 'rejected', rejectionReason: reason },
            {
              onSuccess: () => setRejecting(null),
              // Already reviewed elsewhere: nothing left to reject, so close instead of offering a retry.
              onError: (err) => isAlreadyReviewed(err, 'rejected') && setRejecting(null),
            }
          )
        }
      />
    </div>
  );
}
