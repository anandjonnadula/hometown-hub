import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { isToday, isYesterday } from 'date-fns';
import { toast } from 'sonner';
import { Bell, Check, CheckCheck, Compass, Ellipsis, Settings, Trash2 } from 'lucide-react';
import { notificationsApi, qk } from '@/api';
import { useUnreadCount } from '@/components/layout/NotificationBell';
import { NotificationIcon } from '@/components/layout/NotificationIcon';
import { flattenPages, nextPageParam, useDocumentTitle, useInfiniteSentinel } from '@/hooks';
import { Avatar, Button, Dropdown, DropdownItem, ErrorState, PageHeader, Skeleton, Spinner, Tabs } from '@/components/ui';
import { patchEntityInCaches, removeEntityFromCaches, restoreCaches } from '@/lib/cache';
import { cn, fullDate, timeAgo } from '@/lib/utils';

const NOTIFICATIONS_ROOT = ['notifications'];

/** Marks every cached notification as read (single lists and infinite pages). */
function markAllRead(data) {
  if (!data || typeof data !== 'object') return data;
  const markItems = (items) => items.map((n) => (n && n.isRead === false ? { ...n, isRead: true } : n));
  if (Array.isArray(data.pages)) {
    return {
      ...data,
      pages: data.pages.map((p) => (Array.isArray(p?.items) ? { ...p, items: markItems(p.items), meta: p.meta ? { ...p.meta, unreadCount: 0 } : p.meta } : p)),
    };
  }
  if (Array.isArray(data.items)) return { ...data, items: markItems(data.items), meta: data.meta ? { ...data.meta, unreadCount: 0 } : data.meta };
  if (typeof data.count === 'number') return { ...data, count: 0 };
  return data;
}

function groupByDay(items) {
  const groups = [
    { key: 'today', label: 'Today', items: [] },
    { key: 'yesterday', label: 'Yesterday', items: [] },
    { key: 'earlier', label: 'Earlier', items: [] },
  ];
  items.forEach((n) => {
    const d = n.createdAt ? new Date(n.createdAt) : null;
    if (d && isToday(d)) groups[0].items.push(n);
    else if (d && isYesterday(d)) groups[1].items.push(n);
    else groups[2].items.push(n);
  });
  return groups.filter((g) => g.items.length);
}

/** Sleepy bell with sparkles for the empty state. */
function CaughtUpIllustration() {
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto h-40 w-48" aria-hidden="true">
      <div className="absolute inset-x-6 bottom-2 h-4 rounded-full bg-surface-3 blur-[2px]" />
      <div className="absolute inset-0 rounded-full bg-brand-400/20 blur-2xl" />
      <motion.div
        className="absolute left-1/2 top-6 -ml-12 flex h-24 w-24 items-center justify-center rounded-[2rem] bg-linear-to-br from-brand-400 to-brand-600 text-white shadow-(--shadow-glow)"
        animate={reduce ? undefined : { y: [0, -8, 0], rotate: [-4, 4, -4] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Bell size={42} strokeWidth={1.8} />
        <span className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white ring-4 ring-surface">
          <Check size={18} strokeWidth={3} />
        </span>
      </motion.div>
      {[
        { t: 'z', cls: 'right-6 top-4 text-lg', d: 0 },
        { t: 'z', cls: 'right-2 top-0 text-sm', d: 0.6 },
      ].map((z, i) => (
        <motion.span
          key={i}
          className={cn('absolute font-display font-semibold text-brand-400', z.cls)}
          animate={reduce ? undefined : { opacity: [0, 1, 0], y: [6, -6, -14] }}
          transition={{ duration: 2.4, repeat: Infinity, delay: z.d }}
        >
          {z.t}
        </motion.span>
      ))}
      {[
        { cls: 'left-4 top-8 h-2.5 w-2.5 bg-amber-400', d: 0.2 },
        { cls: 'left-10 bottom-10 h-2 w-2 bg-teal-400', d: 1 },
        { cls: 'right-8 bottom-8 h-1.5 w-1.5 bg-violet-400', d: 1.6 },
      ].map((s, i) => (
        <motion.span
          key={i}
          className={cn('absolute rounded-full', s.cls)}
          animate={reduce ? undefined : { scale: [0.6, 1.2, 0.6], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2.2, repeat: Infinity, delay: s.d }}
        />
      ))}
    </div>
  );
}

function RowSkeleton() {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2 pt-1">
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  );
}

function NotificationRow({ n, onOpen, onRead, onDelete }) {
  const unread = !n.isRead;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.18 } }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="relative focus-within:z-10 hover:z-10"
    >
      <div
        className={cn(
          'group relative flex items-start gap-1 rounded-2xl transition-colors',
          unread ? 'bg-brand-50/70 hover:bg-brand-50 dark:bg-brand-500/[0.08] dark:hover:bg-brand-500/[0.12]' : 'hover:bg-surface-2'
        )}
      >
        {unread && <span className="absolute inset-y-3 left-0 w-1 rounded-full bg-brand-500" aria-hidden="true" />}
        <button type="button" onClick={() => onOpen(n)} className="flex min-w-0 flex-1 items-start gap-3 rounded-2xl py-3.5 pl-4 pr-1 text-left">
          <span className="relative shrink-0">
            {n.actor ? (
              <>
                <Avatar user={n.actor} size="md" className="h-11 w-11" />
                <NotificationIcon type={n.type} small className="absolute -bottom-1 -right-1 ring-surface" />
              </>
            ) : (
              <NotificationIcon type={n.type} className="h-11 w-11" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn('block text-[14.5px] leading-snug', unread ? 'font-semibold text-ink' : 'text-ink/85')}>
              {n.message || 'You have a new notification'}
            </span>
            <time dateTime={n.createdAt} title={fullDate(n.createdAt)} className={cn('mt-1 block text-xs', unread ? 'font-semibold text-brand-600 dark:text-brand-400' : 'text-subtle')}>
              {timeAgo(n.createdAt)}
            </time>
          </span>
          {unread && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-500 shadow-[0_0_0_4px_rgb(240_95_42/0.15)]" aria-label="Unread" />}
        </button>
        <div className="shrink-0 py-2.5 pr-2 opacity-100 transition sm:[@media(hover:hover)]:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 sm:has-[[aria-expanded=true]]:opacity-100">
          <Dropdown
            width="w-48"
            trigger={(open) => (
              <button
                type="button"
                className={cn('flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-surface-3 hover:text-ink', open && 'bg-surface-3 text-ink')}
                aria-label="Notification actions"
                aria-haspopup="menu"
                aria-expanded={open}
              >
                <Ellipsis size={18} />
              </button>
            )}
          >
            {unread && (
              <DropdownItem icon={Check} onClick={() => onRead(n)}>
                Mark as read
              </DropdownItem>
            )}
            <DropdownItem icon={Trash2} danger onClick={() => onDelete(n)}>
              Delete
            </DropdownItem>
          </Dropdown>
        </div>
      </div>
    </motion.li>
  );
}

export default function NotificationsPage() {
  useDocumentTitle('Notifications');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all');
  const { data: unreadCount = 0 } = useUnreadCount();
  const unreadOnly = filter === 'unread';

  const query = useInfiniteQuery({
    queryKey: qk.notifications({ view: 'page', limit: 20, unread: unreadOnly ? 'true' : undefined }),
    queryFn: ({ pageParam }) => notificationsApi.list({ page: pageParam, limit: 20, unread: unreadOnly ? 'true' : undefined }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  const sentinel = useInfiniteSentinel(() => hasNextPage && !isFetchingNextPage && fetchNextPage(), Boolean(hasNextPage) && !isFetchingNextPage && !isFetchNextPageError);
  const items = useMemo(() => flattenPages(query.data), [query.data]);
  const groups = useMemo(() => groupByDay(items), [items]);

  const decrementUnread = () =>
    queryClient.setQueryData(qk.unreadCount, (d) => (d && typeof d.count === 'number' ? { ...d, count: Math.max(0, d.count - 1) } : d));

  const readOne = useMutation({
    mutationFn: (n) => notificationsApi.read(n._id),
    onMutate: async (n) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_ROOT });
      const snapshot = patchEntityInCaches(queryClient, n._id, () => ({ isRead: true }));
      decrementUnread();
      return { snapshot };
    },
    onError: (err, _n, ctx) => {
      restoreCaches(queryClient, ctx?.snapshot);
      toast.error(err.message || "Couldn't mark that as read");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_ROOT }),
  });

  const removeOne = useMutation({
    mutationFn: (n) => notificationsApi.remove(n._id),
    onMutate: async (n) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_ROOT });
      const snapshot = queryClient.getQueriesData({ queryKey: NOTIFICATIONS_ROOT });
      removeEntityFromCaches(queryClient, n._id);
      if (!n.isRead) decrementUnread();
      return { snapshot };
    },
    onSuccess: () => toast.success('Notification deleted'),
    onError: (err, _n, ctx) => {
      restoreCaches(queryClient, ctx?.snapshot);
      toast.error(err.message || "Couldn't delete that notification");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_ROOT }),
  });

  const readAll = useMutation({
    mutationFn: notificationsApi.readAll,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_ROOT });
      const snapshot = queryClient.getQueriesData({ queryKey: NOTIFICATIONS_ROOT });
      snapshot.forEach(([key, data]) => queryClient.setQueryData(key, markAllRead(data)));
      return { snapshot };
    },
    onSuccess: () => toast.success("You're all caught up!"),
    onError: (err, _v, ctx) => {
      restoreCaches(queryClient, ctx?.snapshot);
      toast.error(err.message || "Couldn't mark notifications as read");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_ROOT }),
  });

  const open = (n) => {
    if (!n.isRead) readOne.mutate(n);
    const link = typeof n.link === 'string' ? n.link : '';
    if (link.startsWith('/') && !link.startsWith('//') && link !== '/notifications') navigate(link);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Inbox"
        icon={Bell}
        title="Notifications"
        description={unreadCount > 0 ? `You have ${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}.` : 'Updates from your communities, all in one place.'}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={CheckCheck}
              onClick={() => readAll.mutate()}
              loading={readAll.isPending}
              disabled={unreadCount === 0 || readAll.isPending}
            >
              Mark all as read
            </Button>
            <Button variant="ghost" size="icon" to="/settings" aria-label="Notification settings">
              <Settings size={18} />
            </Button>
          </>
        }
      />

      <div className="mt-6">
        <Tabs
          variant="pill"
          value={filter}
          onChange={setFilter}
          className="w-full min-[420px]:w-fit"
          items={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread', count: unreadCount > 0 ? unreadCount : undefined },
          ]}
        />
      </div>

      <div className="card mt-5 p-2 sm:p-3">
        {query.isLoading ? (
          <div aria-busy="true" aria-label="Loading notifications">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <RowSkeleton key={i} />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} title="Couldn't load notifications" />
        ) : items.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="px-6 py-12 text-center">
            <CaughtUpIllustration />
            <h2 className="mt-4 text-2xl font-semibold text-ink">{unreadOnly ? 'No unread notifications' : "You're all caught up"}</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
              {unreadOnly
                ? 'Nice work staying on top of things. New activity will show up here.'
                : 'When neighbours like your posts, reply, or your communities share news, you will hear about it here.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {unreadOnly ? (
                <Button variant="outline" onClick={() => setFilter('all')}>
                  View all notifications
                </Button>
              ) : (
                <Button to="/explore" leftIcon={Compass}>
                  Explore communities
                </Button>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="space-y-4">
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={`notif-${g.key}`}>
                <h2 id={`notif-${g.key}`} className="px-4 pb-1 pt-2 font-sans text-xs font-bold uppercase tracking-[0.14em] text-subtle">
                  {g.label}
                </h2>
                <ul className="space-y-1">
                  <AnimatePresence initial={false}>
                    {g.items.map((n) => (
                      <NotificationRow key={n._id} n={n} onOpen={open} onRead={(x) => readOne.mutate(x)} onDelete={(x) => removeOne.mutate(x)} />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
            <div ref={sentinel} aria-hidden="true" />
            {isFetchingNextPage && (
              <div className="flex justify-center py-3">
                <Spinner />
              </div>
            )}
            {!hasNextPage && items.length > 8 && <p className="pb-3 text-center text-xs text-subtle">That's everything for now.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
