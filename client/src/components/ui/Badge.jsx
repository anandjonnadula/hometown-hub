import { cn } from '@/lib/utils';

const tones = {
  neutral: 'bg-surface-2 text-muted border-line',
  brand: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  teal: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
  amber: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  violet: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
  sky: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  solid: 'bg-ink text-bg border-transparent',
  glass: 'bg-black/35 text-white border-white/20 backdrop-blur-md',
};

/** <Badge tone="brand|teal|amber|rose|violet|sky|green|neutral|solid|glass" icon={Icon}>Text</Badge> */
export function Badge({ tone = 'neutral', icon: Icon, className, children, size = 'sm' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border font-semibold',
        size === 'xs' ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-0.5 text-xs',
        tones[tone],
        className
      )}
    >
      {Icon && <Icon size={size === 'xs' ? 11 : 13} strokeWidth={2.4} />}
      {children}
    </span>
  );
}

export default Badge;
