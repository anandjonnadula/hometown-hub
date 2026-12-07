import { useId } from 'react';
import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

/**
 * Controlled tabs with an animated indicator.
 * <Tabs value={tab} onChange={setTab} items={[{ value: 'posts', label: 'Posts', icon: Icon, count: 3 }]} variant="underline|pill" />
 */
export function Tabs({ value, onChange, items, variant = 'underline', className }) {
  const layoutId = useId();
  return (
    <div
      role="tablist"
      className={cn(
        'scrollbar-none flex overflow-x-auto',
        variant === 'underline' ? 'gap-1 border-b border-line' : 'gap-1 rounded-2xl bg-surface-2 p-1',
        className
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        const Icon = item.icon;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 whitespace-nowrap px-4 text-sm font-semibold transition-colors',
              variant === 'underline' ? 'h-12' : 'h-10 rounded-xl',
              active ? 'text-ink' : 'text-muted hover:text-ink'
            )}
          >
            {variant === 'pill' && active && (
              <motion.span layoutId={layoutId} className="absolute inset-0 rounded-xl bg-surface shadow-(--shadow-soft)" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
            )}
            <span className="relative flex items-center gap-2">
              {Icon && <Icon size={17} />}
              {item.label}
              {item.count !== undefined && item.count !== null && (
                <span className={cn('rounded-full px-1.5 py-px text-[11px] tabular-nums', active ? 'bg-brand-500 text-white' : 'bg-surface-3 text-muted')}>
                  {item.count}
                </span>
              )}
            </span>
            {variant === 'underline' && active && (
              <motion.span layoutId={layoutId} className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-brand-500" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Route-based tabs: <NavTabs items={[{ to: '/c/x', label: 'Feed', end: true }]} /> */
export function NavTabs({ items, className }) {
  const layoutId = useId();
  return (
    <nav className={cn('scrollbar-none flex gap-1 overflow-x-auto border-b border-line', className)}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn('relative flex h-12 shrink-0 items-center gap-2 px-4 text-sm font-semibold transition-colors', isActive ? 'text-ink' : 'text-muted hover:text-ink')
          }
        >
          {({ isActive }) => (
            <>
              {item.icon && <item.icon size={17} />}
              {item.label}
              {item.count ? <span className="rounded-full bg-brand-500 px-1.5 py-px text-[11px] text-white tabular-nums">{item.count}</span> : null}
              {isActive && (
                <motion.span layoutId={layoutId} className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-brand-500" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
