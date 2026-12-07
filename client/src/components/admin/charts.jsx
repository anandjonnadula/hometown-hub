import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartPie, FileText, Trophy, Users } from 'lucide-react';
import { EmptyState } from '@/components/ui';
import { cn, formatCount, pluralize } from '@/lib/utils';
import { useChartTheme } from './adminUtils';

/** 'YYYY-MM-DD' -> local Date at midnight (avoids the UTC off-by-one of new Date('YYYY-MM-DD')). */
const parseDay = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const safeId = (id) => id.replace(/[^a-zA-Z0-9_-]/g, '');

/** Shared tooltip card styled with theme tokens. */
function TooltipCard({ title, rows }) {
  return (
    <div className="min-w-44 rounded-2xl border border-line bg-elevated/95 px-4 py-3 shadow-(--shadow-lift) backdrop-blur-md">
      {title && <p className="mb-2 text-xs font-bold uppercase tracking-wider text-subtle">{title}</p>}
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-6 text-sm">
            <span className="flex items-center gap-2 text-muted">
              <span className="h-2.5 w-2.5 rounded-full ring-2 ring-elevated" style={{ background: r.color }} />
              {r.label}
            </span>
            <span className="font-bold tabular-nums text-ink">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------ Growth chart ----------------------------- */

const GROWTH_SERIES = [
  { key: 'users', label: 'New users', slot: 0 },
  { key: 'posts', label: 'Posts', slot: 1 },
  { key: 'memberships', label: 'Memberships', slot: 2 },
];

/** Rough pixel width of a 12px tabular tick label, used to size the y-axis so labels are never clipped. */
const TICK_CHAR_PX = 7.5;

/**
 * <GrowthChart data fill />
 * fill: the plot grows to the height of its (flex column) parent instead of using a fixed height.
 */
export function GrowthChart({ data = [], fill = false }) {
  const theme = useChartTheme();
  const uid = safeId(useId());
  const [hidden, setHidden] = useState(() => new Set());

  const totals = useMemo(() => {
    const out = {};
    GROWTH_SERIES.forEach((s) => {
      out[s.key] = data.reduce((sum, d) => sum + (Number(d[s.key]) || 0), 0);
    });
    return out;
  }, [data]);

  // Width for the longest y tick label (compact: 1.2k, 15k), so 3-4 digit values fit.
  const yAxisWidth = useMemo(() => {
    let max = 0;
    data.forEach((d) => {
      GROWTH_SERIES.forEach((s) => {
        if (!hidden.has(s.key)) max = Math.max(max, Number(d[s.key]) || 0);
      });
    });
    // Recharts rounds the top tick above the max, so size for a slightly larger value.
    const chars = formatCount(Math.ceil(max * 1.25)).length;
    return Math.round(14 + Math.max(1, chars) * TICK_CHAR_PX);
  }, [data, hidden]);

  const toggle = (key) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (next.size < GROWTH_SERIES.length - 1) next.add(key); // keep at least one visible
      return next;
    });

  const allZero = GROWTH_SERIES.every((s) => totals[s.key] === 0);

  return (
    <div className={cn(fill && 'flex flex-1 flex-col')}>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Toggle chart series">
        {GROWTH_SERIES.map((s) => {
          const on = !hidden.has(s.key);
          const color = theme.series[s.slot];
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(s.key)}
              className={cn(
                'group inline-flex h-10 items-center gap-2.5 rounded-xl border px-3 text-left transition-all',
                on ? 'border-line bg-surface shadow-(--shadow-soft)' : 'border-dashed border-line-strong bg-transparent opacity-55 hover:opacity-80'
              )}
            >
              <span className="h-2.5 w-2.5 rounded-full transition-transform group-hover:scale-125" style={{ background: color }} />
              <span className="text-[13px] font-semibold text-muted">{s.label}</span>
              <span className="text-[13px] font-bold tabular-nums text-ink">{formatCount(totals[s.key])}</span>
            </button>
          );
        })}
      </div>
      <div className={cn('relative h-72 w-full min-w-0 sm:h-80', fill && 'xl:h-auto xl:min-h-80 xl:flex-1')}>
        {allZero && (
          <p className="absolute inset-0 z-[1] flex items-center justify-center text-sm font-medium text-muted">
            No activity in the last 30 days yet
          </p>
        )}
        {/* Absolute layer gives ResponsiveContainer a definite size even when the box is flex-sized. */}
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                {GROWTH_SERIES.map((s) => (
                  <linearGradient key={s.key} id={`g-${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={theme.series[s.slot]} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={theme.series[s.slot]} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke={theme.grid} strokeDasharray="4 4" />
              <XAxis
                dataKey="date"
                tickFormatter={(v) => format(parseDay(v), 'MMM d')}
                tick={{ fill: theme.axis, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                minTickGap={32}
                tickMargin={10}
              />
              <YAxis
                allowDecimals={false}
                tickFormatter={(v) => formatCount(v)}
                tick={{ fill: theme.axis, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={yAxisWidth}
              />
              <Tooltip
                cursor={{ stroke: theme.cursor, strokeWidth: 1.5, strokeDasharray: '4 4' }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  return (
                    <TooltipCard
                      title={format(parseDay(label), 'EEE, MMM d')}
                      rows={GROWTH_SERIES.filter((s) => !hidden.has(s.key)).map((s) => ({
                        label: s.label,
                        value: formatCount(payload.find((p) => p.dataKey === s.key)?.value ?? 0),
                        color: theme.series[s.slot],
                      }))}
                    />
                  );
                }}
              />
              {GROWTH_SERIES.map((s) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  hide={hidden.has(s.key)}
                  stroke={theme.series[s.slot]}
                  strokeWidth={2}
                  fill={`url(#g-${uid}-${s.key})`}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: theme.surface, fill: theme.series[s.slot] }}
                  animationDuration={900}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

/* ------------------------- Communities by category ------------------------ */

export function CategoryDonut({ data = [] }) {
  const theme = useChartTheme();
  const [active, setActive] = useState(null);

  const slices = useMemo(() => {
    const rows = [...data].filter((d) => d?.value > 0);
    let list = rows;
    if (rows.length > 7) {
      const rest = rows.slice(6).reduce((sum, d) => sum + d.value, 0);
      list = [...rows.slice(0, 6), { name: 'Other', value: rest, other: true }];
    }
    return list.map((d, i) => ({ ...d, color: d.other ? theme.other : theme.series[i] }));
  }, [data, theme]);

  const total = slices.reduce((s, d) => s + d.value, 0);

  if (!total) {
    return <EmptyState compact icon={ChartPie} title="No categories yet" description="Approved communities will appear here by category." />;
  }

  const focus = active !== null ? slices[active] : null;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
      <div className="relative h-52 w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="66%"
              outerRadius="96%"
              paddingAngle={slices.length > 1 ? 2 : 0}
              cornerRadius={5}
              stroke={theme.surface}
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              animationDuration={900}
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
            >
              {slices.map((s, i) => (
                <Cell key={s.name} fill={s.color} opacity={active === null || active === i ? 1 : 0.35} style={{ transition: 'opacity 200ms', outline: 'none' }} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-3xl font-semibold tabular-nums text-ink">{focus ? focus.value : total}</span>
          <span className="max-w-24 truncate text-xs font-semibold text-muted">{focus ? focus.name : 'communities'}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1">
        {slices.map((s, i) => {
          const pct = Math.round((s.value / total) * 100);
          return (
            <li key={s.name}>
              <div
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                className={cn('flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors', active === i && 'bg-surface-2')}
              >
                <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: s.color }} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{s.name}</span>
                <span className="text-sm font-bold tabular-nums text-ink">{s.value}</span>
                <span className="w-10 text-right text-xs font-semibold tabular-nums text-subtle">{pct}%</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ----------------------------- Top communities ---------------------------- */

export function TopCommunities({ data = [] }) {
  if (!data.length) {
    return <EmptyState compact icon={Trophy} title="No communities yet" description="Once communities are approved, the biggest ones show up here." />;
  }
  const max = Math.max(...data.map((c) => c.memberCount || 0), 1);
  return (
    <ol className="space-y-2">
      {data.map((c, i) => {
        const pct = Math.max(4, Math.round(((c.memberCount || 0) / max) * 100));
        return (
          <li key={c._id}>
            <Link
              to={`/c/${c.slug}`}
              className="group block rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-2"
            >
              <div className="mb-2 flex items-center gap-3">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums',
                    i === 0 ? 'bg-brand-gradient text-white' : 'bg-surface-3 text-muted'
                  )}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink group-hover:text-brand-600 dark:group-hover:text-brand-400">
                  {c.name}
                </span>
                <span className="hidden items-center gap-1 text-xs text-subtle sm:inline-flex" title={pluralize(c.postCount || 0, 'post')}>
                  <FileText size={12} /> {formatCount(c.postCount || 0)}
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-ink">
                  <Users size={13} className="text-subtle" /> {formatCount(c.memberCount || 0)}
                </span>
              </div>
              <div className="ml-9 h-2 overflow-hidden rounded-full bg-surface-3">
                <motion.div
                  className="h-full rounded-full bg-linear-to-r from-brand-400 to-brand-600"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.9, delay: 0.15 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
