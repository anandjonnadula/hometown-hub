import { motion, useReducedMotion, useTransform } from 'framer-motion';
import { CalendarDays, Check, Heart, MapPin, Megaphone, MessageCircle, Pin, Share2, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

const avatar = (n) => `https://i.pravatar.cc/100?img=${n}`;

/** Moves with the pointer by `depth` px (mx/my are -0.5..0.5 motion values). */
function Layer({ mx, my, depth, className, children, delay = 0 }) {
  const reduce = useReducedMotion();
  const x = useTransform(mx, (v) => v * depth);
  const y = useTransform(my, (v) => v * depth);
  return (
    <motion.div style={{ x, y }} className={cn('absolute', className)}>
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.94 }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function Float({ children, slow = false, delay = 0, className }) {
  return (
    <div className={cn(slow ? 'animate-float-slow' : 'animate-float', className)} style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

function MockAvatar({ n, className }) {
  return <img src={avatar(n)} alt="" width={36} height={36} className={cn('h-9 w-9 shrink-0 rounded-full object-cover', className)} />;
}

/** Sankranti sky: sunset gradient, sun, kites and village rooftops (pure SVG, no network). */
function KiteSky() {
  const reduce = useReducedMotion();
  const kite = (x, y, fill, rotate, d) => (
    <motion.g
      initial={false}
      animate={reduce ? undefined : { y: [0, -6, 0], rotate: [rotate, rotate + 4, rotate] }}
      transition={{ duration: 4 + d, repeat: Infinity, ease: 'easeInOut', delay: d }}
      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
    >
      <path d={`M${x} ${y - 16} L${x + 12} ${y} L${x} ${y + 18} L${x - 12} ${y} Z`} fill={fill} />
      <path d={`M${x} ${y - 16} L${x} ${y + 18} M${x - 12} ${y} L${x + 12} ${y}`} stroke="rgba(255,255,255,.55)" strokeWidth="1" />
      <path d={`M${x} ${y + 18} q 6 10 -2 18 q -6 8 2 16`} stroke="rgba(255,255,255,.7)" strokeWidth="1.2" fill="none" />
    </motion.g>
  );
  return (
    <svg viewBox="0 0 320 170" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="hh-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="0.55" stopColor="#fb7f4d" />
          <stop offset="1" stopColor="#dc4716" />
        </linearGradient>
      </defs>
      <rect width="320" height="170" fill="url(#hh-sky)" />
      <circle cx="232" cy="96" r="34" fill="#fff4d6" opacity="0.85" />
      <circle cx="232" cy="96" r="52" fill="#fff4d6" opacity="0.18" />
      {kite(70, 46, '#0e534d', -12, 0)}
      {kite(150, 30, '#fff', 8, 0.6)}
      {kite(270, 40, '#8b5cf6', -6, 1.2)}
      <path d="M0 140 L22 124 L44 140 L44 170 L0 170 Z" fill="#762a16" />
      <path d="M40 146 L70 120 L100 146 L100 170 L40 170 Z" fill="#912f17" />
      <path d="M96 150 L120 132 L144 150 L144 170 L96 170 Z" fill="#762a16" />
      <rect x="150" y="128" width="10" height="42" fill="#912f17" />
      <path d="M144 132 L155 112 L166 132 Z" fill="#912f17" />
      <path d="M170 148 L200 126 L230 148 L230 170 L170 170 Z" fill="#762a16" />
      <path d="M226 152 L262 128 L298 152 L298 170 L226 170 Z" fill="#912f17" />
      <path d="M294 146 L320 128 L320 170 L294 170 Z" fill="#762a16" />
      <rect x="62" y="150" width="8" height="12" rx="1" fill="#fbbf24" opacity="0.9" />
      <rect x="252" y="154" width="8" height="10" rx="1" fill="#fbbf24" opacity="0.9" />
    </svg>
  );
}

function PostMock() {
  const reduce = useReducedMotion();
  return (
    <div className="rounded-3xl border border-line bg-elevated/95 p-3.5 shadow-(--shadow-lift) backdrop-blur-sm">
      <div className="flex items-center gap-2.5">
        <MockAvatar n={47} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-ink">Lakshmi Devi</p>
          <p className="truncate text-[11px] text-muted">Tenali Townsfolk · 2h</p>
        </div>
        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">Festival</span>
      </div>
      <p className="mt-2.5 text-[12.5px] leading-snug text-ink">
        Sankranti muggulu contest this Sunday at the temple grounds! Kite workshop for kids at 4 PM. Who is coming home?
      </p>
      <div className="mt-2.5 aspect-[16/8.5] overflow-hidden rounded-2xl">
        <KiteSky />
      </div>
      <div className="mt-2.5 flex items-center gap-4 px-1 text-[12px] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5 text-rose-500">
          <motion.span
            className="inline-flex"
            animate={reduce ? undefined : { scale: [1, 1.35, 1] }}
            transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 3.2, ease: 'easeOut' }}
          >
            <Heart size={15} fill="currentColor" />
          </motion.span>
          128
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle size={15} /> 24
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5">
          <Share2 size={14} /> Share
        </span>
      </div>
    </div>
  );
}

function EventMock() {
  return (
    <div className="rounded-3xl border border-line bg-elevated/95 p-3.5 shadow-(--shadow-lift) backdrop-blur-sm">
      <div className="flex gap-3">
        <div className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
          <span className="text-[10px] font-bold uppercase tracking-wider">Dec</span>
          <span className="font-display text-xl font-semibold leading-none">21</span>
        </div>
        <div className="min-w-0">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">Event</p>
          <p className="truncate text-[13.5px] font-bold text-ink">Alumni meetup 2026</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted">
            <MapPin size={11} /> Hyderabad · 6:30 PM
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center">
          <div className="flex -space-x-2">
            {[12, 32, 5].map((n) => (
              <img key={n} src={avatar(n)} alt="" width={24} height={24} className="h-6 w-6 rounded-full object-cover ring-2 ring-elevated" />
            ))}
          </div>
          <span className="ml-2 text-[11px] font-semibold text-muted">42 going</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-1 text-[11px] font-bold text-white">
          <Check size={12} strokeWidth={3} /> Going
        </span>
      </div>
    </div>
  );
}

function ToastMock() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-elevated/95 p-3 pr-4 shadow-(--shadow-lift) backdrop-blur-sm">
      <div className="relative">
        <MockAvatar n={45} />
        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-elevated">
          <UserCheck size={11} strokeWidth={2.6} />
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-[12.5px] leading-snug text-ink">
          <span className="font-bold">Priya</span> approved your request
        </p>
        <p className="truncate text-[11px] text-muted">Guntur Diaspora Hub · just now</p>
      </div>
      <span className="ml-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
    </div>
  );
}

function CommunityChip() {
  return (
    <div className="flex items-center gap-2.5 rounded-full border border-line bg-elevated/95 py-1.5 pl-1.5 pr-4 shadow-(--shadow-lift) backdrop-blur-sm">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-teal-500 to-teal-700 font-display text-base font-semibold text-white">G</span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] font-bold text-ink">Guntur Diaspora Hub</p>
        <p className="flex items-center gap-1 text-[11px] text-muted">
          <MapPin size={11} /> Guntur, Andhra Pradesh
        </p>
      </div>
    </div>
  );
}

function PinnedPill() {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/95 px-3 py-2 shadow-(--shadow-lift) backdrop-blur-sm dark:border-amber-500/30 dark:bg-amber-950/80">
      <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-500 text-white">
        <Megaphone size={14} />
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
          <Pin size={10} /> Pinned
        </p>
        <p className="truncate text-[12px] font-semibold text-ink">Water supply update for Ward 7</p>
      </div>
    </div>
  );
}

/** Artful floating stack of mock UI cards for the hero (decorative). */
export function HeroComposition({ mx, my }) {
  return (
    <div className="relative mx-auto h-[470px] w-full max-w-[540px] select-none sm:h-[540px] lg:h-[580px]" aria-hidden="true">
      <div className="absolute inset-[12%] rounded-full bg-linear-to-br from-brand-400/40 via-amber-300/30 to-teal-400/30 blur-3xl dark:from-brand-500/25 dark:via-amber-500/10 dark:to-teal-500/20" />
      <svg className="absolute inset-0 h-full w-full text-brand-300/60 dark:text-brand-500/25" viewBox="0 0 540 580" fill="none" preserveAspectRatio="none">
        <path d="M40 90 C 160 40, 300 160, 470 110" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 8" />
        <path d="M60 500 C 200 420, 330 540, 500 450" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 8" />
      </svg>

      <Layer mx={mx} my={my} depth={14} delay={0.15} className="left-[6%] top-[9%] z-10 w-[80%] max-w-[340px]">
        <Float slow>
          <PostMock />
        </Float>
      </Layer>

      <Layer mx={mx} my={my} depth={26} delay={0.35} className="bottom-[3%] right-0 z-20 w-[64%] max-w-[280px]">
        <Float delay={1.4}>
          <EventMock />
        </Float>
      </Layer>

      <Layer mx={mx} my={my} depth={38} delay={1.1} className="right-0 top-[41%] z-30 w-[74%] max-w-[300px]">
        <Float delay={0.6}>
          <ToastMock />
        </Float>
      </Layer>

      <Layer mx={mx} my={my} depth={32} delay={0.6} className="left-0 top-0 z-30 max-w-[78%]">
        <Float slow delay={2}>
          <CommunityChip />
        </Float>
      </Layer>

      <Layer mx={mx} my={my} depth={20} delay={0.85} className="bottom-[22%] left-0 z-30 max-w-[62%]">
        <Float delay={2.6}>
          <PinnedPill />
        </Float>
      </Layer>

      <Layer mx={mx} my={my} depth={44} delay={1.3} className="right-[6%] top-[4%] z-0 hidden sm:block">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-teal-500 to-teal-700 text-white shadow-(--shadow-lift)">
          <CalendarDays size={22} />
        </div>
      </Layer>
    </div>
  );
}
