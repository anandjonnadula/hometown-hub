import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  Ban,
  Building2,
  CalendarCheck,
  CalendarDays,
  Compass,
  Crown,
  Ellipsis,
  Flag,
  House,
  Link2,
  Lock,
  MapPin,
  MessagesSquare,
  PenLine,
  Settings,
  ShieldCheck,
  UserPen,
  UserX,
  Users,
} from 'lucide-react';
import { qk, usersApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { flattenPages, nextPageParam, useDocumentTitle, useInfiniteSentinel } from '@/hooks';
import {
  Avatar,
  Badge,
  Button,
  CommunityAvatar,
  Dropdown,
  DropdownItem,
  EmptyState,
  ErrorState,
  FadeIn,
  Skeleton,
  Spinner,
  Tabs,
} from '@/components/ui';
import { PostCard } from '@/components/posts/PostCard';
import { QuickPostModal } from '@/components/posts/QuickPostModal';
import { ReportModal } from '@/components/ReportModal';
import { assetUrl, cn, copyToClipboard, formatCount, gradientFor, placeLabel, pluralize } from '@/lib/utils';

/* --------------------------------- Pieces --------------------------------- */

function Cover({ user }) {
  const url = assetUrl(user?.coverUrl);
  const [failed, setFailed] = useState(null);
  const show = url && failed !== url;
  return (
    <div className="relative h-40 overflow-hidden rounded-3xl bg-surface-2 sm:h-56 lg:h-64">
      {show ? (
        <img src={url} alt="" decoding="async" onError={() => setFailed(url)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0" style={{ backgroundImage: gradientFor(user?._id || user?.name) }}>
          <div className="bg-mesh absolute inset-0 opacity-70" />
          <svg className="absolute inset-0 h-full w-full opacity-20" aria-hidden="true">
            <defs>
              <pattern id="profile-cover-pattern" width="38" height="38" patternUnits="userSpaceOnUse">
                <path d="M0 19 L19 0 L38 19 L19 38 Z" fill="none" stroke="white" strokeWidth="1.2" />
                <circle cx="19" cy="19" r="2" fill="white" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#profile-cover-pattern)" />
          </svg>
        </div>
      )}
      <div className="absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-transparent" />
    </div>
  );
}

const ROLE_BADGE = {
  admin: { tone: 'brand', icon: Crown, label: 'Admin' },
  moderator: { tone: 'teal', icon: ShieldCheck, label: 'Moderator' },
  member: { tone: 'neutral', icon: null, label: 'Member' },
};

/** Phones stack the icon above the number so labels like "Upcoming events" never get cut off. */
const STAT_TILE_BASE = 'group flex min-h-16 flex-1 flex-col items-start gap-2 rounded-2xl border border-line bg-surface px-3 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4';

function StatTile({ icon: Icon, value, label, onClick, to }) {
  const inner = (
    <>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-transform duration-300 group-hover:scale-110 sm:h-10 sm:w-10 dark:bg-brand-500/15 dark:text-brand-300">
        <Icon size={17} className="sm:size-[19px]" />
      </span>
      <span className="min-w-0 max-w-full text-left">
        <span className="block font-display text-2xl font-semibold leading-none text-ink">{formatCount(value)}</span>
        <span className="mt-1 block text-[11px] font-semibold leading-snug text-muted min-[380px]:text-xs sm:truncate">{label}</span>
      </span>
    </>
  );
  const cls = cn(
    STAT_TILE_BASE,
    'transition [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:border-brand-200 [@media(hover:hover)]:hover:shadow-(--shadow-soft) dark:[@media(hover:hover)]:hover:border-brand-500/30'
  );
  if (to)
    return (
      <Link to={to} className={cls}>
        {inner}
      </Link>
    );
  if (!onClick) {
    return <div className={STAT_TILE_BASE}>{inner}</div>;
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading profile">
      <Skeleton className="h-40 rounded-3xl sm:h-56 lg:h-64" />
      <div className="px-4 sm:px-8">
        <div className="-mt-14 flex flex-col gap-4 sm:-mt-16 sm:flex-row sm:items-end">
          <Skeleton className="h-28 w-28 rounded-full ring-4 ring-bg sm:h-36 sm:w-36" />
          <div className="flex-1 space-y-3 pb-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        </div>
        <Skeleton className="mt-6 h-4 w-full max-w-xl" />
        <Skeleton className="mt-2 h-4 w-2/3 max-w-md" />
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="mt-8 space-y-4">
        <PostSkeleton />
        <PostSkeleton />
      </div>
    </div>
  );
}

function PostSkeleton() {
  return (
    <div className="card space-y-4 p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
    </div>
  );
}

function MemberNotFound({ invalid }) {
  return (
    <div className="card mx-auto max-w-xl overflow-hidden">
      <div className="bg-mesh flex flex-col items-center px-6 py-14 text-center">
        <div className="relative mb-5">
          <div className="absolute inset-0 rounded-full bg-brand-400/25 blur-xl" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-line bg-surface text-brand-500 shadow-(--shadow-soft)">
            <UserX size={34} strokeWidth={1.7} />
          </div>
        </div>
        <h1 className="text-3xl font-semibold text-ink">We couldn't find this member</h1>
        <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
          {invalid ? 'That profile link looks incomplete.' : 'This account may have been removed, or the link might be outdated.'} Try finding them through a community instead.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button to="/home" leftIcon={House}>
            Back to feed
          </Button>
          <Button to="/explore" variant="outline" leftIcon={Compass}>
            Explore communities
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Posts tab -------------------------------- */

function PostsTab({ userId, isSelf, firstName, onCompose }) {
  const queryClient = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: qk.userPosts(userId),
    queryFn: ({ pageParam }) => usersApi.posts(userId, { page: pageParam, limit: 10 }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  const sentinel = useInfiniteSentinel(() => hasNextPage && !isFetchingNextPage && fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError);
  const posts = flattenPages(query.data);

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <PostSkeleton />
        <PostSkeleton />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="card">
        <ErrorState error={query.error} onRetry={query.refetch} title="Couldn't load posts" />
      </div>
    );
  }
  if (!posts.length) {
    return (
      <div className="card">
        <EmptyState
          icon={MessagesSquare}
          title={isSelf ? 'Share your first update' : `${firstName} hasn't posted yet`}
          description={
            isSelf
              ? 'Say hello to your hometown. A festival memory, a local question or a quick introduction is a great start.'
              : 'Posts they share in communities you can see will show up here.'
          }
          action={
            isSelf ? (
              <Button leftIcon={PenLine} onClick={onCompose}>
                Write a post
              </Button>
            ) : null
          }
        />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {posts.map((post, i) => (
        <FadeIn key={post._id} index={i % 10}>
          <PostCard
            post={post}
            showCommunity
            onDeleted={() => queryClient.invalidateQueries({ queryKey: qk.user(userId), exact: true })}
          />
        </FadeIn>
      ))}
      <div ref={sentinel} aria-hidden="true" />
      {isFetchingNextPage && (
        <div className="flex justify-center py-4">
          <Spinner />
        </div>
      )}
      {!hasNextPage && posts.length > 3 && <p className="py-4 text-center text-sm text-subtle">You've reached the beginning.</p>}
    </div>
  );
}

/* ---------------------------- Communities tab ----------------------------- */

function CommunitiesTab({ communities, total, isSelf, firstName }) {
  const reduce = useReducedMotion();
  if (!communities.length) {
    return (
      <div className="card">
        <EmptyState
          icon={Building2}
          title={isSelf ? 'Find your people' : `${firstName} hasn't joined any communities yet`}
          description={isSelf ? 'Join communities from your hometown and the city you live in now.' : 'Their communities will appear here once they join some.'}
          action={
            isSelf ? (
              <Button to="/explore" leftIcon={Compass}>
                Explore communities
              </Button>
            ) : null
          }
        />
      </div>
    );
  }
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {communities.map((c, i) => {
          const role = ROLE_BADGE[c.myRole] || ROLE_BADGE.member;
          return (
            <FadeIn key={c._id} index={i}>
              <motion.div whileHover={reduce ? undefined : { y: -3 }} transition={{ type: 'spring', stiffness: 320, damping: 22 }}>
                <Link
                  to={`/c/${c.slug}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-3.5 shadow-(--shadow-soft) transition-shadow hover:shadow-(--shadow-lift)"
                >
                  <CommunityAvatar community={c} size={56} className="rounded-2xl" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-[15px] font-bold text-ink group-hover:text-brand-600 dark:group-hover:text-brand-400">
                      <span className="truncate">{c.name}</span>
                      {c.privacy === 'approval_required' && <Lock size={13} className="shrink-0 text-subtle" aria-label="Approval required" />}
                    </p>
                    {placeLabel(c.location, { short: true }) && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                        <MapPin size={12} className="shrink-0" /> {placeLabel(c.location, { short: true })}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone={role.tone} icon={role.icon} size="xs">
                        {role.label}
                      </Badge>
                      <span className="text-[11.5px] font-semibold text-subtle">{pluralize(c.memberCount || 0, 'member')}</span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            </FadeIn>
          );
        })}
      </div>
      {total > communities.length && (
        <p className="mt-4 text-center text-sm text-muted">
          Showing {communities.length} of {total} communities
        </p>
      )}
    </div>
  );
}

/* --------------------------------- Page ----------------------------------- */

function ProfileView({ data, isSelf }) {
  const { user: me } = useAuth();
  const { user, stats = {}, communities = [] } = data;
  const [tab, setTab] = useState('posts');
  const [reportOpen, setReportOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const firstName = String(user.name || 'This member').split(' ')[0];
  // Full form: village, city, district and state, so old neighbours can place them.
  const from = placeLabel(user.hometown);
  const joined = user.createdAt ? format(new Date(user.createdAt), 'MMMM yyyy') : '';
  const suspended = user.status === 'suspended';

  const copyLink = async () => {
    const okCopy = await copyToClipboard(`${window.location.origin}/u/${user._id}`);
    if (okCopy) toast.success('Profile link copied');
    else toast.error("Couldn't copy the link");
  };

  const switchTab = (next) => {
    setTab(next);
    document.getElementById('profile-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mx-auto max-w-4xl">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
        <Cover user={user} />
      </motion.div>

      <div className="px-2 sm:px-8">
        <div className="-mt-14 flex flex-col gap-4 sm:-mt-16 sm:flex-row sm:items-end sm:justify-between">
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
            className="relative w-fit"
          >
            <Avatar user={user} size="2xl" className="h-28 w-28 text-4xl shadow-(--shadow-lift) ring-4 ring-bg sm:h-36 sm:w-36 sm:text-5xl" />
            {suspended && (
              <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-white ring-4 ring-bg" title="Suspended">
                <Ban size={15} />
              </span>
            )}
          </motion.div>

          <div className="flex flex-wrap items-center gap-2 sm:pb-2">
            {isSelf ? (
              <>
                <Button to="/profile/edit" leftIcon={UserPen} size="sm">
                  Edit profile
                </Button>
                <Button variant="outline" size="icon" onClick={copyLink} aria-label="Copy profile link">
                  <Link2 size={18} />
                </Button>
                <Button variant="outline" size="icon" to="/settings" aria-label="Settings">
                  <Settings size={18} />
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" leftIcon={Link2} onClick={copyLink}>
                  Share
                </Button>
                <Dropdown
                  width="w-52"
                  trigger={(open) => (
                    <button
                      type="button"
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-xl border border-line-strong bg-surface text-ink transition hover:bg-surface-2',
                        open && 'bg-surface-2'
                      )}
                      aria-label="More actions"
                      aria-haspopup="menu"
                      aria-expanded={open}
                    >
                      <Ellipsis size={18} />
                    </button>
                  )}
                >
                  <DropdownItem icon={Link2} onClick={copyLink}>
                    Copy profile link
                  </DropdownItem>
                  {me && (
                    <DropdownItem icon={Flag} danger onClick={() => setReportOpen(true)}>
                      Report user
                    </DropdownItem>
                  )}
                </Dropdown>
              </>
            )}
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.15 }} className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold text-ink sm:text-4xl">{user.name || 'Former member'}</h1>
            {user.role === 'platform_admin' && (
              <Badge tone="violet" icon={ShieldCheck}>
                Platform admin
              </Badge>
            )}
            {suspended && (
              <Badge tone="rose" icon={Ban}>
                Suspended
              </Badge>
            )}
            {isSelf && <Badge tone="neutral">You</Badge>}
          </div>

          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {from && (
              <li className="flex min-w-0 items-start gap-1.5">
                {/* The full place can wrap on phones; the icon keeps its size and sits on the first line. */}
                <House size={15} className="mt-[3px] shrink-0 text-brand-500" />
                <span className="min-w-0">
                  From <span className="font-semibold text-ink">{from}</span>
                </span>
              </li>
            )}
            {user.currentCity && (
              <li className="flex items-center gap-1.5">
                <MapPin size={15} className="text-teal-600 dark:text-teal-400" /> Lives in <span className="font-semibold text-ink">{user.currentCity}</span>
              </li>
            )}
            {joined && (
              <li className="flex items-center gap-1.5">
                <CalendarDays size={15} /> Joined {joined}
              </li>
            )}
          </ul>

          {user.bio ? (
            <p className="mt-4 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-ink/90">{user.bio}</p>
          ) : isSelf ? (
            <p className="mt-4 text-sm text-muted">
              Add a short bio so neighbours know who you are.{' '}
              <Link to="/profile/edit" className="link">
                Add bio
              </Link>
            </p>
          ) : null}

          {suspended && (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              This account is currently suspended by the platform admins.
            </div>
          )}

          <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            <StatTile icon={Users} value={stats.communities ?? 0} label="Communities" onClick={() => switchTab('communities')} />
            <StatTile icon={MessagesSquare} value={stats.posts ?? 0} label="Posts" onClick={() => switchTab('posts')} />
            <StatTile
              icon={CalendarCheck}
              value={stats.eventsAttending ?? 0}
              label="Upcoming events"
              to={isSelf ? '/events' : undefined}
            />
          </div>
        </motion.div>
      </div>

      <div id="profile-tabs" className="mt-8 scroll-mt-20">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'posts', label: 'Posts', icon: MessagesSquare, count: stats.posts ?? 0 },
            { value: 'communities', label: 'Communities', icon: Building2, count: stats.communities ?? 0 },
          ]}
        />
        <div className="mt-5">
          {tab === 'posts' ? (
            <PostsTab userId={user._id} isSelf={isSelf} firstName={firstName} onCompose={() => setComposeOpen(true)} />
          ) : (
            <CommunitiesTab communities={communities} total={stats.communities ?? communities.length} isSelf={isSelf} firstName={firstName} />
          )}
        </div>
      </div>

      {!isSelf && <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} targetType="user" targetId={user._id} />}
      {isSelf && <QuickPostModal open={composeOpen} onClose={() => setComposeOpen(false)} />}
    </div>
  );
}

export default function ProfilePage() {
  const { id } = useParams();
  const { user: me } = useAuth();
  const query = useQuery({
    queryKey: qk.user(id),
    queryFn: () => usersApi.get(id),
    enabled: Boolean(id),
  });
  const isSelf = Boolean(me && me._id === id);
  useDocumentTitle(query.data?.user?.name || (query.isError ? 'Member not found' : 'Profile'));

  if (query.isLoading) return <ProfileSkeleton />;
  if (query.isError) {
    const status = query.error?.status;
    if (status === 404 || status === 400) return <MemberNotFound invalid={status === 400} />;
    return (
      <div className="card mx-auto max-w-xl">
        <ErrorState error={query.error} onRetry={query.refetch} title="Couldn't load this profile" />
      </div>
    );
  }
  if (!query.data?.user) return <MemberNotFound />;
  return <ProfileView key={id} data={query.data} isSelf={isSelf} />;
}
