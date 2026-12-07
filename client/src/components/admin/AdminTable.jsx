import { useId } from 'react';
import { motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

/** Search box with a clear button. Enter blurs on mobile to close the keyboard. */
export function SearchInput({ value, onChange, placeholder = 'Search', label = 'Search', className }) {
  const id = useId();
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
      <input
        id={id}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        value={value}
        maxLength={100}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-line-strong bg-surface pl-10 pr-10 text-[15px] text-ink outline-none transition placeholder:text-subtle hover:border-ink/25 focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-subtle transition hover:bg-surface-2 hover:text-ink"
          aria-label="Clear search"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

/**
 * Segmented chip filter. <FilterChips value onChange options={[{ value, label, icon }]} label="Type" />
 */
export function FilterChips({ value, onChange, options, label, className }) {
  const layoutId = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex flex-wrap gap-1.5', className)}>
      {options.map((o) => {
        const active = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value || 'all'}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors',
              active
                ? 'border-transparent text-white'
                : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="bg-brand-gradient absolute inset-0 rounded-full shadow-(--shadow-glow)"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">
              {Icon && <Icon size={15} />}
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Card-wrapped table for xl screens. The header sticks under the 64px admin top bar.
 * (No overflow clipping on the wrapper, so row dropdown menus are never cut off.)
 */
export function TableCard({ children, className, busy, cols }) {
  return (
    <div
      className={cn(
        'card hidden transition-opacity duration-200 xl:block',
        busy && 'opacity-60',
        className
      )}
      aria-busy={busy || undefined}
    >
      <table className={cn('w-full border-separate border-spacing-0 text-left text-sm', cols && 'table-fixed')}>
        {cols && (
          <colgroup>
            {cols.map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
          </colgroup>
        )}
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className, align = 'left' }) {
  return (
    <th
      scope="col"
      className={cn(
        'sticky top-16 z-10 whitespace-nowrap border-b border-line bg-surface-2/95 px-3 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-subtle backdrop-blur first:rounded-tl-2xl first:pl-5 last:rounded-tr-2xl last:pr-5',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className, align = 'left' }) {
  return (
    <td
      className={cn(
        'border-b border-line px-3 py-3.5 align-middle first:pl-5 last:pr-5 group-last/row:border-b-0 group-last/row:first:rounded-bl-2xl group-last/row:last:rounded-br-2xl',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className
      )}
    >
      {children}
    </td>
  );
}

/** Row classes: zebra striping + hover tint. Use with motion.tr / tr. */
export const rowClass =
  'group/row [&>td]:transition-colors even:[&>td]:bg-surface-2/40 hover:[&>td]:bg-brand-50/60 dark:hover:[&>td]:bg-brand-500/[0.07]';

/** Skeleton rows matching a table's columns. */
export function SkeletonRows({ rows = 6, columns }) {
  return Array.from({ length: rows }).map((_, r) => (
    <tr key={r} className="group/row">
      {columns.map((col, c) => (
        <Td key={c}>
          {col === 'avatar' ? (
            <div className="flex items-center gap-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ) : col === 'actions' ? (
            <div className="flex justify-end gap-2">
              <Skeleton className="h-9 w-20 rounded-xl" />
            </div>
          ) : (
            <Skeleton className={cn('h-3.5', col || 'w-20')} />
          )}
        </Td>
      ))}
    </tr>
  ));
}

/** Skeleton cards for the < xl card layout. */
export function SkeletonCards({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card space-y-4 p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Skeleton className="h-10 rounded-xl" />
            <Skeleton className="h-10 rounded-xl" />
            <Skeleton className="h-10 rounded-xl" />
          </div>
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

/** Small label/value pair for mobile cards. */
export function MiniStat({ label, children }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2/70 px-3 py-2">
      <p className="text-[10.5px] font-bold uppercase tracking-wider text-subtle">{label}</p>
      <div className="mt-0.5 truncate text-sm font-semibold text-ink">{children}</div>
    </div>
  );
}
