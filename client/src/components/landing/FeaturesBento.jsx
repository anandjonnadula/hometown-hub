import { motion, useReducedMotion } from 'framer-motion';
import {
  BadgeCheck,
  Bell,
  CalendarDays,
  Check,
  Flag,
  LayoutGrid,
  MapPin,
  Megaphone,
  Moon,
  Pin,
  ShieldCheck,
  Smartphone,
  Sun,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Reveal, SectionHeading } from './primitives';

function Tile({ icon: Icon, title, text, className, children, tint, delay = 0 }) {
  const reduce = useReducedMotion();
  return (
    <Reveal delay={delay} className={cn('h-full', className)}>
      <motion.article
        whileHover={reduce ? undefined : { y: -4 }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
        className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-(--shadow-soft) transition-shadow duration-300 hover:shadow-(--shadow-lift)"
      >
        <div className="relative z-10">
          <span className={cn('inline-flex h-11 w-11 items-center justify-center rounded-2xl', tint)}>
            <Icon size={21} />
          </span>
          <h3 className="mt-4 text-xl font-semibold text-ink">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
        </div>
        {children && <div className="relative mt-6 flex flex-1 items-end">{children}</div>}
      </motion.article>
    </Reveal>
  );
}

/* ---------------------------- Micro illustrations ---------------------------- */

const PINS = [
  { x: 22, y: 34, label: 'Guntur', c: 'bg-brand-500' },
  { x: 58, y: 22, label: 'Tenali', c: 'bg-teal-500' },
  { x: 76, y: 58, label: 'Vijayawada', c: 'bg-amber-500' },
  { x: 38, y: 70, label: 'Nunna', c: 'bg-violet-500' },
];

function MapIllustration() {
  const reduce = useReducedMotion();
  return (
    <div className="relative h-56 w-full overflow-hidden rounded-2xl border border-line bg-linear-to-br from-teal-50 via-surface to-brand-50 sm:h-64 dark:from-teal-500/10 dark:via-surface-2 dark:to-brand-500/10" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full text-teal-600/20 dark:text-teal-300/15" preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d="M0 62 C 18 52, 30 78, 48 64 S 78 40, 100 52" stroke="currentColor" strokeWidth="5" fill="none" />
        <path d="M10 0 C 20 30, 8 60, 26 100" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 2" fill="none" />
        <path d="M70 0 C 60 30, 82 60, 66 100" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 2" fill="none" />
        <path d="M0 28 C 30 22, 60 34, 100 24" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 2" fill="none" />
      </svg>
      {PINS.map((p, i) => (
        <div key={p.label} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
          <div className="relative flex flex-col items-center">
            <span className="mb-1 whitespace-nowrap rounded-full bg-surface px-2 py-0.5 text-[10.5px] font-bold text-ink shadow-(--shadow-soft)">{p.label}</span>
            <span className={cn('relative flex h-7 w-7 items-center justify-center rounded-full text-white shadow-lg', p.c)}>
              {!reduce && (
                <motion.span
                  className={cn('absolute inset-0 rounded-full', p.c)}
                  animate={{ scale: [1, 2.2], opacity: [0.5, 0] }}
                  transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.5, ease: 'easeOut' }}
                />
              )}
              <MapPin size={14} className="relative" />
            </span>
          </div>
        </div>
      ))}
      <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 rounded-xl bg-surface/90 p-2 text-[11.5px] shadow-(--shadow-soft) backdrop-blur">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600 text-white">
          <MapPin size={13} />
        </span>
        <span className="min-w-0 truncate font-semibold text-ink">4 communities near your hometown</span>
      </div>
    </div>
  );
}

function PinnedIllustration() {
  return (
    <div className="w-full space-y-2" aria-hidden="true">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-500/25 dark:bg-amber-500/10">
        <div className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
          <Pin size={11} /> Pinned by moderators
        </div>
        <p className="mt-1 text-[13px] font-semibold text-ink">Gram sabha meeting moved to Saturday, 5 PM at the panchayat office.</p>
      </div>
      <div className="flex gap-2 opacity-70">
        <div className="h-9 flex-1 rounded-xl bg-surface-2" />
        <div className="h-9 w-1/3 rounded-xl bg-surface-2" />
      </div>
    </div>
  );
}

function CalendarIllustration() {
  return (
    <div className="flex w-full items-center gap-3" aria-hidden="true">
      <div className="flex h-16 w-14 shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface text-center shadow-(--shadow-soft)">
        <span className="bg-teal-600 py-0.5 text-[10px] font-bold uppercase text-white">Jan</span>
        <span className="flex flex-1 items-center justify-center font-display text-2xl font-semibold text-ink">14</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold text-ink">Pongal get-together</p>
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-1 text-[11px] font-bold text-white">
          <Check size={12} strokeWidth={3} /> You're going
        </span>
      </div>
    </div>
  );
}

function BellIllustration() {
  const reduce = useReducedMotion();
  return (
    <div className="relative flex w-full items-center justify-center py-2" aria-hidden="true">
      <motion.span
        animate={reduce ? undefined : { rotate: [0, -14, 12, -8, 6, 0] }}
        transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 2.4 }}
        className="bg-brand-gradient relative flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-(--shadow-glow)"
        style={{ originY: 0.15 }}
      >
        <Bell size={28} />
        <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-teal-600 px-1 text-[11px] font-bold ring-4 ring-surface">3</span>
      </motion.span>
    </div>
  );
}

function ShieldIllustration() {
  return (
    <div className="flex w-full flex-wrap gap-1.5" aria-hidden="true">
      {['Spam removed', 'Report resolved', 'Member approved'].map((t, i) => (
        <span
          key={t}
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold',
            i === 0 && 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
            i === 1 && 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
            i === 2 && 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
          )}
        >
          {i === 0 ? <Flag size={11} /> : <Check size={11} strokeWidth={3} />} {t}
        </span>
      ))}
    </div>
  );
}

function ApprovalIllustration() {
  return (
    <div className="flex w-full items-center gap-2" aria-hidden="true">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
        <UserPlus size={16} />
      </span>
      <span className="h-px flex-1 bg-linear-to-r from-amber-300 to-emerald-400" />
      <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10.5px] font-bold text-muted">Admin review</span>
      <span className="h-px flex-1 bg-linear-to-r from-amber-300 to-emerald-400" />
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
        <UserCheck size={16} />
      </span>
    </div>
  );
}

function PhoneIllustration() {
  return (
    <div className="flex w-full justify-center" aria-hidden="true">
      <div className="relative h-28 w-16 rounded-[18px] border-[3px] border-ink/80 bg-surface-2 p-1.5">
        <div className="mx-auto mb-1.5 h-1 w-5 rounded-full bg-ink/40" />
        <div className="space-y-1">
          <div className="h-5 rounded-md bg-brand-200 dark:bg-brand-500/40" />
          <div className="h-2.5 rounded bg-surface-3" />
          <div className="h-2.5 w-3/4 rounded bg-surface-3" />
          <div className="h-5 rounded-md bg-teal-200 dark:bg-teal-500/40" />
        </div>
        <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn('h-1.5 w-1.5 rounded-full', i === 1 ? 'bg-brand-500' : 'bg-ink/30')} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ThemeIllustration() {
  return (
    <div className="grid w-full grid-cols-2 overflow-hidden rounded-2xl border border-line" aria-hidden="true">
      <div className="flex flex-col items-center gap-1.5 bg-[#fbf8f4] p-3">
        <Sun size={18} className="text-amber-500" />
        <div className="h-1.5 w-10 rounded bg-[#ece5dc]" />
        <div className="h-1.5 w-7 rounded bg-[#ece5dc]" />
      </div>
      <div className="flex flex-col items-center gap-1.5 bg-[#171412] p-3">
        <Moon size={18} className="text-brand-300" />
        <div className="h-1.5 w-10 rounded bg-[#2c2723]" />
        <div className="h-1.5 w-7 rounded bg-[#2c2723]" />
      </div>
    </div>
  );
}

export function FeaturesBento() {
  return (
    <section id="features" className="relative isolate scroll-mt-20 px-4 py-24 sm:px-6 sm:py-28 lg:px-8">
      <div className="absolute inset-x-0 top-1/3 -z-10 h-96 bg-linear-to-b from-transparent via-brand-50/60 to-transparent dark:via-brand-500/[0.04]" aria-hidden="true" />
      <SectionHeading
        eyebrow="Features"
        icon={LayoutGrid}
        title={
          <>
            Everything your town needs, <span className="text-gradient">in one warm place</span>
          </>
        }
        lead="Purpose-built tools for local communities: from pinned announcements to RSVPs, with moderation that keeps things friendly."
      />

      <div className="mx-auto mt-14 grid max-w-6xl auto-rows-auto gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        <Tile
          className="md:col-span-2 lg:row-span-2"
          icon={MapPin}
          tint="bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
          title="Hyperlocal communities"
          text="Find your village, town or city and join the people who share your roots, wherever they live today."
        >
          <MapIllustration />
        </Tile>
        <Tile
          className="md:col-span-2"
          delay={0.05}
          icon={Megaphone}
          tint="bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
          title="Announcements & pinned updates"
          text="Admins post official announcements that notify every member and stay pinned on top."
        >
          <PinnedIllustration />
        </Tile>
        <Tile
          delay={0.1}
          icon={CalendarDays}
          tint="bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"
          title="Events & RSVPs"
          text="Festivals, reunions and clean-up drives with one-tap RSVPs."
        >
          <CalendarIllustration />
        </Tile>
        <Tile
          delay={0.15}
          icon={Bell}
          tint="bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
          title="Real-time notifications"
          text="Likes, comments, approvals and new events, as they happen."
        >
          <BellIllustration />
        </Tile>
        <Tile
          delay={0.05}
          icon={ShieldCheck}
          tint="bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
          title="Moderation & safety"
          text="Reports, hidden posts and bans keep every space respectful."
        >
          <ShieldIllustration />
        </Tile>
        <Tile
          delay={0.1}
          icon={BadgeCheck}
          tint="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          title="Verified onboarding"
          text="New communities and private groups are approved by admins first."
        >
          <ApprovalIllustration />
        </Tile>
        <Tile
          delay={0.15}
          icon={Smartphone}
          tint="bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
          title="Mobile-first"
          text="Designed for the phone in your pocket, smooth on any screen."
        >
          <PhoneIllustration />
        </Tile>
        <Tile
          delay={0.2}
          icon={Moon}
          tint="bg-stone-100 text-stone-700 dark:bg-stone-500/20 dark:text-stone-200"
          title="Light & dark mode"
          text="Easy on the eyes for late-night chats with family abroad."
        >
          <ThemeIllustration />
        </Tile>
      </div>
    </section>
  );
}
