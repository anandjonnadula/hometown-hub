import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Compass, Crown, Lock, SearchX, ShieldCheck, User } from 'lucide-react';
import { Badge, Button, Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

/* ------------------------------------------------------------------ */
/* Role badge                                                          */
/* ------------------------------------------------------------------ */

const ROLE_BADGES = {
  admin: { tone: 'amber', icon: Crown, label: 'Admin' },
  moderator: { tone: 'teal', icon: ShieldCheck, label: 'Moderator' },
  member: { tone: 'neutral', icon: User, label: 'Member' },
};

export function RoleBadge({ role, size = 'sm', showMember = false, className }) {
  const meta = ROLE_BADGES[role];
  if (!meta || (role === 'member' && !showMember)) return null;
  return (
    <Badge tone={meta.tone} icon={meta.icon} size={size} className={className}>
      {meta.label}
    </Badge>
  );
}

/* ------------------------------------------------------------------ */
/* Full-page status screens                                            */
/* ------------------------------------------------------------------ */

/** Big friendly illustrated screen for 404 / 403 style states. */
export function StatusScreen({ icon: Icon = SearchX, title, description, actions, tone = 'brand', className }) {
  const tones = {
    brand: 'from-brand-400 to-amber-400',
    teal: 'from-teal-400 to-sky-400',
    rose: 'from-rose-400 to-brand-400',
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={cn('relative mx-auto flex max-w-xl flex-col items-center overflow-hidden rounded-3xl border border-line bg-surface px-6 py-14 text-center shadow-(--shadow-soft) sm:px-10 sm:py-16', className)}
    >
      <div className="bg-mesh pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="bg-dots pointer-events-none absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" aria-hidden="true" />
      <div className="relative">
        <div className="relative mx-auto mb-6 h-20 w-20">
          <div className={cn('absolute inset-0 animate-pulse rounded-[28px] bg-linear-to-br opacity-30 blur-xl', tones[tone])} />
          <div className={cn('relative flex h-20 w-20 rotate-3 items-center justify-center rounded-[28px] bg-linear-to-br text-white shadow-(--shadow-lift)', tones[tone])}>
            <Icon size={36} strokeWidth={1.8} />
          </div>
        </div>
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted">{description}</p>}
        {actions && <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">{actions}</div>}
      </div>
    </motion.div>
  );
}

export function CommunityNotFound() {
  return (
    <StatusScreen
      icon={SearchX}
      title="Community not found"
      description="This community may have been renamed, removed, or is still waiting for approval. Let's find you another corner of home."
      actions={
        <>
          <Button to="/explore" leftIcon={Compass}>
            Explore communities
          </Button>
          <Button to="/communities/new" variant="outline">
            Request a community
          </Button>
        </>
      }
    />
  );
}

/** Inline locked panel shown in place of community content the viewer can't see. */
export function LockedPanel({ title = 'This community is private', description, action, className }) {
  return (
    <div className={cn('relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-14 text-center', className)}>
      <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" aria-hidden="true" />
      <div className="relative">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl border border-amber-200 bg-linear-to-br from-amber-50 to-brand-50 text-amber-600 dark:border-amber-500/30 dark:from-amber-500/15 dark:to-brand-500/10 dark:text-amber-300">
          <Lock size={28} strokeWidth={1.8} />
        </div>
        <h2 className="text-xl font-semibold text-ink">{title}</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
          {description || 'Only approved members can see posts, events and the member directory. Send a request and the moderators will review it.'}
        </p>
        {action && <div className="mt-6 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

/** Header skeleton matching CommunityLayout's hero. */
export function CommunityHeaderSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading community">
      <Skeleton className="h-56 w-full rounded-3xl sm:h-72" />
      <div className="relative -mt-12 flex flex-col gap-4 px-4 sm:flex-row sm:items-end sm:px-8">
        <Skeleton className="h-24 w-24 rounded-3xl ring-4 ring-bg sm:h-28 sm:w-28" />
        <div className="flex-1 space-y-2.5 pb-1">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex gap-2 pb-1">
          <Skeleton className="h-11 w-28 rounded-xl" />
          <Skeleton className="h-11 w-11 rounded-xl" />
        </div>
      </div>
      <div className="mt-6 flex gap-2 border-b border-line pb-3">
        {['w-16', 'w-20', 'w-24', 'w-14'].map((w) => (
          <Skeleton key={w} className={cn('h-6 rounded-lg', w)} />
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <Skeleton className="hidden h-80 w-full rounded-2xl lg:block" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Celebration                                                         */
/* ------------------------------------------------------------------ */

const CONFETTI_COLORS = ['#f05f2a', '#fb7f4d', '#fbbf24', '#06c4af', '#8b5cf6', '#f43f5e', '#10b981', '#0ea5e9'];

/** Pure Framer Motion confetti burst. Renders absolutely inside a relative parent. */
export function ConfettiBurst({ count = 46, className }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
        const distance = 140 + Math.random() * 220;
        return {
          id: i,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance * 0.7 - 60,
          fall: 220 + Math.random() * 260,
          rotate: (Math.random() - 0.5) * 720,
          delay: Math.random() * 0.15,
          duration: 1.8 + Math.random() * 1.2,
          size: 6 + Math.random() * 7,
          round: Math.random() > 0.6,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        };
      }),
    [count]
  );
  return (
    <div className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden="true">
      <div className="absolute left-1/2 top-[38%]">
        {pieces.map((p) => (
          <motion.span
            key={p.id}
            className="absolute block"
            style={{
              width: p.size,
              height: p.round ? p.size : p.size * 0.45,
              backgroundColor: p.color,
              borderRadius: p.round ? '9999px' : '2px',
            }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
            animate={{
              x: [0, p.x, p.x * 1.08],
              y: [0, p.y, p.y + p.fall],
              opacity: [1, 1, 0],
              rotate: [0, p.rotate * 0.6, p.rotate],
              scale: [0.4, 1, 0.9],
            }}
            transition={{ duration: p.duration, delay: p.delay, ease: [0.16, 1, 0.3, 1], times: [0, 0.35, 1] }}
          />
        ))}
      </div>
    </div>
  );
}
