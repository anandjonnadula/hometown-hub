import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

/** Animated number: counts from the previous value to `value` with an ease-out curve. */
export function CountUp({ value = 0, decimals = 0, duration = 900, suffix = '', prefix = '' }) {
  const reduce = useReducedMotion();
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(reduce ? target : 0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (reduce) {
      setDisplay(target);
      fromRef.current = target;
      return undefined;
    }
    const from = fromRef.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      const current = from + (target - from) * eased;
      setDisplay(current);
      if (t < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = target;
    };
  }, [target, duration, reduce]);

  const text = display.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span className="tabular-nums">
      {prefix}
      {text}
      {suffix}
    </span>
  );
}

/** Tiny decorative trend line (aria-hidden: the card's number carries the information). */
export function Sparkline({ data = [], color = '#f05f2a', className }) {
  const gid = useId().replace(/:/g, '');
  if (!data.length) return null;
  const w = 120;
  const h = 36;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min;
  const step = data.length > 1 ? w / (data.length - 1) : w;
  // Scale to the series' own range; a flat series sits on the baseline.
  const pts = data.map((v, i) => [i * step, range ? h - 3 - ((v - min) / range) * (h - 6) : h - 3]);
  // Smooth, non-overshooting path: cubic segments with control points at the horizontal midpoints.
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i += 1) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  const area = `${d} L ${w} ${h} L 0 ${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn('h-9 w-full overflow-visible', className)} aria-hidden="true">
      <defs>
        <linearGradient id={`sg-${gid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sg-${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const tints = {
  brand: 'bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/15 dark:text-brand-300 dark:ring-brand-500/20',
  teal: 'bg-teal-50 text-teal-700 ring-teal-100 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/20',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/20',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/20',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/20',
  neutral: 'bg-surface-2 text-muted ring-line',
};

const glows = {
  brand: 'from-brand-400/25',
  teal: 'from-teal-400/25',
  amber: 'from-amber-400/25',
  violet: 'from-violet-400/25',
  sky: 'from-sky-400/25',
  rose: 'from-rose-400/25',
  emerald: 'from-emerald-400/25',
  neutral: 'from-stone-400/20',
};

/**
 * KPI tile: tinted icon, big count-up number, label, subtext, optional sparkline / link.
 * display: text shown instead of the animated number (e.g. "New" when a percentage would mislead).
 */
export function StatCard({ icon: Icon, label, value, display, decimals = 0, suffix, sub, tone = 'brand', spark, sparkColor, to, index = 0, badge }) {
  const body = (
    <>
      <div
        className={cn(
          'pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-radial to-transparent opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100',
          glows[tone]
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1', tints[tone])}>
          <Icon size={21} strokeWidth={2} />
        </span>
        {badge}
        {to && !badge && (
          <ArrowUpRight size={18} className="text-subtle transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
        )}
      </div>
      <div className="relative mt-4">
        <p className="font-display text-[2rem] font-semibold leading-none tracking-tight text-ink">
          {display ?? <CountUp value={value} decimals={decimals} suffix={suffix} />}
        </p>
        <p className="mt-2 text-sm font-semibold text-ink/85">{label}</p>
        {sub && <div className="mt-0.5 text-[13px] text-muted">{sub}</div>}
      </div>
      {spark && spark.length > 1 ? (
        <div className="relative -mx-1 mt-3">
          <Sparkline data={spark} color={sparkColor} />
        </div>
      ) : null}
    </>
  );

  const cls =
    'card group relative flex h-full flex-col overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-(--shadow-lift)';
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: Math.min(index, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="min-w-0"
    >
      {to ? (
        <Link to={to} className={cls}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </motion.div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="card p-5">
      <Skeleton className="h-11 w-11 rounded-2xl" />
      <Skeleton className="mt-4 h-8 w-24" />
      <Skeleton className="mt-3 h-4 w-32" />
      <Skeleton className="mt-2 h-3 w-20" />
      <Skeleton className="mt-4 h-9 w-full" />
    </div>
  );
}
