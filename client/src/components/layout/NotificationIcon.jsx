import {
  BadgeCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  Flag,
  Heart,
  Megaphone,
  MessageCircle,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const NOTIFICATION_META = {
  like: { icon: Heart, cls: 'bg-rose-500' },
  comment: { icon: MessageCircle, cls: 'bg-sky-500' },
  join_request: { icon: UserPlus, cls: 'bg-amber-500' },
  join_approved: { icon: UserCheck, cls: 'bg-emerald-500' },
  join_rejected: { icon: UserX, cls: 'bg-stone-500' },
  membership_removed: { icon: UserMinus, cls: 'bg-rose-600' },
  role_changed: { icon: ShieldCheck, cls: 'bg-violet-500' },
  new_event: { icon: CalendarPlus, cls: 'bg-teal-600' },
  event_updated: { icon: CalendarClock, cls: 'bg-amber-500' },
  event_cancelled: { icon: CalendarX, cls: 'bg-rose-600' },
  announcement: { icon: Megaphone, cls: 'bg-brand-500' },
  community_approved: { icon: BadgeCheck, cls: 'bg-emerald-500' },
  community_rejected: { icon: XCircle, cls: 'bg-rose-600' },
  report_resolved: { icon: Flag, cls: 'bg-indigo-500' },
};

/** Colored circular icon for a notification type. */
export function NotificationIcon({ type, small = false, className }) {
  const meta = NOTIFICATION_META[type] || NOTIFICATION_META.announcement;
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full text-white',
        meta.cls,
        small ? 'h-5 w-5 ring-2 ring-elevated' : 'h-10 w-10',
        className
      )}
    >
      <Icon size={small ? 11 : 18} strokeWidth={2.4} fill={type === 'like' ? 'currentColor' : 'none'} />
    </span>
  );
}
