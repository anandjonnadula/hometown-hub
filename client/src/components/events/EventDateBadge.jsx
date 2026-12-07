import { cn, dateParts } from '@/lib/utils';

const sizes = {
  sm: { box: 'w-12', month: 'text-[9.5px] py-[3px]', day: 'text-xl pt-0.5', weekday: 'text-[9.5px] pb-1' },
  md: { box: 'w-14', month: 'text-[10.5px] py-1', day: 'text-2xl pt-1', weekday: 'text-[10px] pb-1.5' },
  lg: { box: 'w-[4.5rem]', month: 'text-xs py-1', day: 'text-[2rem] pt-1.5', weekday: 'text-[11px] pb-2' },
};

/** Calendar-tile date: month strip, big day number, weekday. */
export function EventDateBadge({ date, size = 'md', muted = false, className }) {
  if (!date || Number.isNaN(new Date(date).getTime())) return null;
  const { month, day, weekday } = dateParts(date);
  const s = sizes[size] || sizes.md;
  return (
    <div
      className={cn(
        'flex shrink-0 select-none flex-col overflow-hidden rounded-2xl border border-line bg-surface text-center shadow-(--shadow-soft)',
        s.box,
        className
      )}
      aria-label={`${weekday} ${month} ${day}`}
      role="img"
    >
      <span
        className={cn(
          'block font-bold uppercase leading-none tracking-[0.12em] text-white',
          muted ? 'bg-stone-400 dark:bg-stone-600' : 'bg-brand-gradient',
          s.month
        )}
      >
        {month}
      </span>
      <span className={cn('block font-display font-semibold leading-none tabular-nums text-ink', s.day)}>{day}</span>
      <span className={cn('block font-semibold uppercase leading-none tracking-wider text-brand-600 dark:text-brand-400', muted && 'text-muted dark:text-muted', s.weekday)}>
        {weekday}
      </span>
    </div>
  );
}

export default EventDateBadge;
