import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi, qk } from '@/api';
import { Avatar, Dropdown, Skeleton } from '@/components/ui';
import { cn, timeAgo } from '@/lib/utils';
import { NotificationIcon } from './NotificationIcon';

export function useUnreadCount() {
  return useQuery({
    queryKey: qk.unreadCount,
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    select: (d) => d?.count ?? 0,
  });
}

function Preview() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: qk.notifications({ limit: 6, preview: 1 }),
    queryFn: () => notificationsApi.list({ limit: 6 }),
  });
  const readAll = useMutation({
    mutationFn: notificationsApi.readAll,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const open = async (n) => {
    if (!n.isRead) {
      notificationsApi.read(n._id).then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] })).catch(() => {});
    }
    navigate(n.link || '/notifications');
  };
  const items = data?.items || [];
  return (
    <div className="w-[min(92vw,380px)]">
      <div className="flex items-center justify-between px-3 pb-2 pt-1.5">
        <span className="text-sm font-bold">Notifications</span>
        {data?.meta?.unreadCount > 0 && (
          <button type="button" onClick={() => readAll.mutate()} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400 [@media(pointer:coarse)]:min-h-10">
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
      </div>
      <div className="max-h-[60vh] overflow-y-auto">
        {isLoading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="flex gap-3 px-3 py-2.5">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted">You're all caught up.</div>
        ) : (
          items.map((n) => (
            <button
              type="button"
              key={n._id}
              onClick={() => open(n)}
              data-menu-item
              className={cn('flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-surface-2', !n.isRead && 'bg-brand-50/60 dark:bg-brand-500/[0.07]')}
            >
              <div className="relative">
                {n.actor ? <Avatar user={n.actor} size="md" /> : <NotificationIcon type={n.type} />}
                {n.actor && <NotificationIcon type={n.type} small className="absolute -bottom-1 -right-1" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[13.5px] leading-snug text-ink">{n.message}</p>
                <p className="mt-0.5 text-xs text-subtle">{timeAgo(n.createdAt)}</p>
              </div>
              {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />}
            </button>
          ))
        )}
      </div>
      <Link to="/notifications" data-menu-item className="mt-1 block rounded-xl px-3 py-2.5 text-center text-sm font-semibold text-brand-600 hover:bg-surface-2 dark:text-brand-400">
        See all notifications
      </Link>
    </div>
  );
}

export function NotificationBell() {
  const { data: count = 0 } = useUnreadCount();
  return (
    <Dropdown
      width="w-auto"
      role="dialog"
      label="Notifications"
      trigger={(open) => (
        <button
          type="button"
          className={cn('relative flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink', open && 'bg-surface-2 text-ink')}
          aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <Bell size={20} />
          <AnimatePresence>
            {count > 0 && (
              <motion.span
                key={count}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white ring-2 ring-bg"
              >
                {count > 99 ? '99+' : count}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      )}
    >
      <Preview />
    </Dropdown>
  );
}
