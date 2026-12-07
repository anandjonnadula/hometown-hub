import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useMatch, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  CalendarDays,
  ChevronRight,
  Clock,
  Ellipsis,
  Flag,
  Globe,
  Hourglass,
  Info,
  Link as LinkIcon,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  Settings,
  Share2,
  Users,
  CircleX,
} from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks';
import { useCommunity } from '@/hooks/useCommunity';
import {
  Avatar,
  AvatarStack,
  Badge,
  Button,
  CommunityAvatar,
  CommunityCover,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  ErrorState,
  NavTabs,
} from '@/components/ui';
import { JoinButton } from '@/components/community/JoinButton';
import { ReportModal } from '@/components/ReportModal';
import { CommunityHeaderSkeleton, CommunityNotFound, LockedPanel, RoleBadge } from '@/components/community/CommunityBits';
import { categoryMeta } from '@/components/community/meta';
import { copyToClipboard, formatCount, placeLabel, pluralize } from '@/lib/utils';

const FADE = 28;

/**
 * Horizontally scrollable tab strip for narrow screens: keeps the active tab in
 * view after every route change and fades the edge(s) that hide more tabs.
 */
function ScrollableTabs({ items }) {
  const wrapRef = useRef(null);
  const { pathname } = useLocation();
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const nav = wrapRef.current?.querySelector('nav');
    if (!nav) return;
    const max = nav.scrollWidth - nav.clientWidth;
    const next = { left: nav.scrollLeft > 1, right: max - nav.scrollLeft > 1 };
    setEdges((e) => (e.left === next.left && e.right === next.right ? e : next));
  }, []);

  // Bring the active tab into view (horizontally only, so the page never jumps).
  useEffect(() => {
    const nav = wrapRef.current?.querySelector('nav');
    const active = nav?.querySelector('[aria-current="page"]');
    if (!nav || !active) return;
    const left = active.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
    const right = left + active.offsetWidth;
    let target = null;
    if (left - FADE < nav.scrollLeft) target = Math.max(0, left - FADE);
    else if (right + FADE > nav.scrollLeft + nav.clientWidth) target = right + FADE - nav.clientWidth;
    if (target !== null) {
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      nav.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
    }
    measure();
  }, [pathname, measure]);

  // Tabs can appear or change width later (e.g. Manage, or a request count badge) without the strip resizing.
  const tabsKey = items.map((t) => `${t.to}:${t.count ?? ''}`).join('|');
  useEffect(() => {
    measure();
  }, [tabsKey, measure]);

  useEffect(() => {
    const nav = wrapRef.current?.querySelector('nav');
    if (!nav) return undefined;
    measure();
    nav.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(nav);
    return () => {
      nav.removeEventListener('scroll', measure);
      ro?.disconnect();
    };
  }, [measure]);

  const mask =
    edges.left || edges.right
      ? `linear-gradient(to right, ${edges.left ? 'transparent' : '#000'} 0, #000 ${FADE}px, #000 calc(100% - ${FADE}px), ${edges.right ? 'transparent' : '#000'} 100%)`
      : undefined;

  return (
    <div ref={wrapRef} style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}>
      <NavTabs items={items} />
    </div>
  );
}

function StatusBanner({ community }) {
  if (community.status === 'pending') {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10"
        role="status"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
          <Hourglass size={19} />
        </span>
        <div className="min-w-0">
          <p className="font-bold text-amber-900 dark:text-amber-200">Waiting for admin approval</p>
          <p className="mt-0.5 text-sm leading-relaxed text-amber-800/90 dark:text-amber-200/80">
            Only you can see this page for now. A platform admin usually reviews new communities within 24 hours, and you'll get a notification as soon as it's live.
          </p>
        </div>
      </motion.div>
    );
  }
  if (community.status === 'rejected') {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10"
        role="status"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
          <CircleX size={19} />
        </span>
        <div className="min-w-0">
          <p className="font-bold text-rose-900 dark:text-rose-200">This community request was not approved</p>
          <p className="mt-0.5 text-sm leading-relaxed text-rose-800/90 dark:text-rose-200/80">
            {community.rejectionReason ? (
              <>
                <span className="font-semibold">Reason:</span> {community.rejectionReason}
              </>
            ) : (
              'The platform team did not share a reason.'
            )}{' '}
            You're welcome to submit a new request with the suggested changes.
          </p>
          <Button to="/communities/new" size="sm" variant="outline" leftIcon={Plus} className="mt-3">
            Submit a new request
          </Button>
        </div>
      </motion.div>
    );
  }
  return null;
}

function Sidebar({ data }) {
  const { community, team = [], stats = {} } = data;
  const slug = community.slug;
  const rules = community.rules || [];
  return (
    <div className="space-y-5">
      <section className="card p-5">
        <h2 className="font-sans text-[15px] font-bold tracking-normal text-ink">About this community</h2>
        <p className="mt-2.5 line-clamp-5 whitespace-pre-line text-sm leading-relaxed text-muted">{community.description}</p>
        <Link to={`/c/${slug}/about`} className="link mt-2 inline-flex items-center gap-0.5 text-sm">
          Read more <ChevronRight size={15} />
        </Link>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
          <div>
            <p className="font-display text-xl font-semibold tabular-nums text-ink">{formatCount(stats.members ?? community.memberCount)}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">Members</p>
          </div>
          <div>
            <p className="font-display text-xl font-semibold tabular-nums text-ink">{formatCount(stats.posts ?? community.postCount)}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">Posts</p>
          </div>
          <div>
            <p className="font-display text-xl font-semibold tabular-nums text-ink">{formatCount(stats.upcomingEvents ?? 0)}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">Events</p>
          </div>
        </div>
        {community.createdAt && (
          <p className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-[13px] text-muted">
            <Clock size={15} className="text-subtle" /> Founded {format(new Date(community.createdAt), 'MMMM yyyy')}
          </p>
        )}
      </section>

      {rules.length > 0 && (
        <section className="card p-5">
          <h2 className="font-sans text-[15px] font-bold tracking-normal text-ink">Community rules</h2>
          <ol className="mt-3 space-y-2.5">
            {rules.slice(0, 3).map((rule, i) => (
              <li key={`${i}-${rule}`} className="flex gap-2.5 text-sm leading-snug text-muted">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-brand-50 text-[11px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                  {i + 1}
                </span>
                <span className="line-clamp-2">{rule}</span>
              </li>
            ))}
          </ol>
          {rules.length > 3 && (
            <Link to={`/c/${slug}/about`} className="link mt-3 inline-flex items-center gap-0.5 text-sm">
              See all {rules.length} rules <ChevronRight size={15} />
            </Link>
          )}
        </section>
      )}

      {team.length > 0 && (
        <section className="card p-5">
          <h2 className="font-sans text-[15px] font-bold tracking-normal text-ink">Admins and moderators</h2>
          <ul className="mt-3 space-y-1">
            {team.slice(0, 6).map((m) => (
              <li key={m._id}>
                {m.user ? (
                  <Link to={`/u/${m.user._id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-surface-2">
                    <Avatar user={m.user} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{m.user.name}</span>
                    <RoleBadge role={m.role} size="xs" />
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 py-2 text-sm text-muted">Former member</div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function CommunityLayout() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useCommunity(slug);
  const isAbout = Boolean(useMatch('/c/:slug/about'));
  const [reportOpen, setReportOpen] = useState(false);
  useDocumentTitle(data?.community?.name || (isError ? 'Community not found' : 'Community'));

  if (isLoading) return <CommunityHeaderSkeleton />;
  if (isError || !data?.community) {
    if (error?.status === 404 || !error) return <CommunityNotFound />;
    return (
      <div className="card">
        <ErrorState error={error} onRetry={refetch} title="We couldn't load this community" />
      </div>
    );
  }

  const { community, membership, permissions = {}, stats = {}, team = [] } = data;
  const place = placeLabel(community.location);
  const meta = categoryMeta(community.category);
  const locked = community.privacy === 'approval_required';
  const isCreator = user && String(community.createdBy?._id ?? community.createdBy) === String(user._id);
  const teamUsers = team.map((m) => m.user).filter(Boolean);
  const memberCount = stats.members ?? community.memberCount ?? 0;
  const base = `/c/${community.slug}`;

  const share = async () => {
    const url = `${window.location.origin}${base}`;
    const okCopy = await copyToClipboard(url);
    if (okCopy) toast.success('Link copied', { description: 'Share it with friends from home.' });
    else toast.error("Couldn't copy the link. Please copy it from the address bar.");
  };

  const tabs = [
    { to: base, label: 'Feed', end: true, icon: MessageSquare },
    { to: `${base}/events`, label: 'Events', icon: CalendarDays, count: stats.upcomingEvents || undefined },
    { to: `${base}/members`, label: 'Members', icon: Users, count: memberCount || undefined },
    { to: `${base}/about`, label: 'About', icon: Info },
  ];

  let content;
  if (!permissions.canView && !isAbout) {
    const status = membership?.status;
    content =
      status === 'banned' ? (
        <LockedPanel title="You can't view this community" description="The moderators have restricted your access to this community. If you think this is a mistake, reach out to one of its admins." />
      ) : status === 'pending' ? (
        <LockedPanel
          title="Your request is with the moderators"
          description="Hang tight! Once a moderator approves your request you'll see posts, events and members here. We'll notify you."
          action={<JoinButton community={community} membership={membership} />}
        />
      ) : (
        <LockedPanel action={<JoinButton community={community} membership={membership} />} />
      );
  } else {
    content = <Outlet context={data} />;
  }

  return (
    <div>
      <StatusBanner community={community} />

      {/* Hero */}
      <section className="relative">
        <motion.div initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
          <CommunityCover community={community} overlay className="h-56 rounded-3xl shadow-(--shadow-soft) sm:h-72">
            <div className="absolute right-4 top-4 flex flex-wrap justify-end gap-2">
              {community.category && (
                <Badge tone="glass" icon={meta.icon}>
                  {community.category}
                </Badge>
              )}
              <Badge tone="glass" icon={locked ? Lock : Globe}>
                {locked ? 'Approval required' : 'Public'}
              </Badge>
            </div>
          </CommunityCover>
        </motion.div>

        <div className="relative -mt-12 flex flex-col gap-4 px-3 sm:-mt-14 sm:flex-row sm:items-start sm:gap-6 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.1 }}
            className="shrink-0"
          >
            <CommunityAvatar community={community} size={104} className="rounded-3xl shadow-(--shadow-lift) ring-4 ring-bg" />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.4 }} className="min-w-0 flex-1 sm:pt-16">
            <h1 className="break-words text-3xl font-semibold leading-tight text-ink sm:text-4xl">{community.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              {place && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={15} className="text-brand-500" />
                  {place}
                </span>
              )}
              <Link to={`${base}/members`} className="inline-flex items-center gap-2 rounded-lg transition hover:text-ink">
                {teamUsers.length > 0 && <AvatarStack users={teamUsers} max={3} total={teamUsers.length} size="xs" />}
                <span className="font-semibold text-ink tabular-nums">{pluralize(memberCount, 'member')}</span>
              </Link>
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare size={15} className="text-subtle" />
                {pluralize(stats.posts ?? community.postCount ?? 0, 'post')}
              </span>
              {membership?.status === 'approved' && membership.role !== 'member' && <RoleBadge role={membership.role} />}
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.4 }} className="flex flex-wrap items-center gap-2 sm:pt-16">
            <JoinButton community={community} membership={membership} />
            {permissions.canModerate && (
              <Button to={`${base}/manage`} variant="outline" leftIcon={Settings}>
                Manage
              </Button>
            )}
            <Button variant="outline" size="icon" className="h-11 w-11" onClick={share} aria-label="Copy community link">
              <Share2 size={18} />
            </Button>
            <Dropdown
              trigger={(open) => (
                <Button variant="outline" size="icon" className="h-11 w-11" aria-label="More options" aria-expanded={open}>
                  <Ellipsis size={18} />
                </Button>
              )}
            >
              <DropdownItem icon={LinkIcon} onClick={share}>
                Copy link
              </DropdownItem>
              <DropdownItem icon={Info} to={`${base}/about`}>
                About and rules
              </DropdownItem>
              {!isCreator && (
                <>
                  <DropdownSeparator />
                  <DropdownItem icon={Flag} danger onClick={() => setReportOpen(true)}>
                    Report community
                  </DropdownItem>
                </>
              )}
            </Dropdown>
          </motion.div>
        </div>
      </section>

      {/* Tabs */}
      <div className="glass sticky top-16 z-30 -mx-4 mt-6 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <ScrollableTabs items={tabs} />
      </div>

      {/* Body */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">{content}</div>
        <aside className="hidden lg:block" aria-label="Community details">
          <Sidebar data={data} />
        </aside>
      </div>

      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} targetType="community" targetId={community._id} />
    </div>
  );
}
