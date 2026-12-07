import { Building2, CalendarDays, MapPin, MessagesSquare, RefreshCw, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { CountUp, Reveal } from './primitives';

const ITEMS = [
  { key: 'users', label: 'Neighbours', icon: Users, tint: 'text-brand-600 bg-brand-50 dark:bg-brand-500/15 dark:text-brand-300' },
  { key: 'communities', label: 'Communities', icon: Building2, tint: 'text-teal-700 bg-teal-50 dark:bg-teal-500/15 dark:text-teal-300' },
  { key: 'posts', label: 'Posts shared', icon: MessagesSquare, tint: 'text-amber-700 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300' },
  { key: 'events', label: 'Events hosted', icon: CalendarDays, tint: 'text-violet-700 bg-violet-50 dark:bg-violet-500/15 dark:text-violet-300' },
  { key: 'cities', label: 'Hometowns', icon: MapPin, tint: 'text-rose-700 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-300' },
];

export function StatsBand({ stats, isLoading, isError, onRetry }) {
  return (
    <section aria-label="Hometown Hub in numbers" className="relative px-4 sm:px-6 lg:px-8">
      <Reveal className="mx-auto max-w-6xl">
        <div className="card relative overflow-hidden p-2 sm:p-3">
          <div className="bg-dots absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
          <dl className="relative grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5">
            {ITEMS.map((item, i) => (
              <div
                key={item.key}
                className={`group flex flex-col items-center rounded-2xl px-4 py-5 text-center transition-colors hover:bg-surface-2/70 sm:py-6 ${i === ITEMS.length - 1 ? 'col-span-2 md:col-span-1' : ''}`}
              >
                <div className={`order-1 mb-3 flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 ${item.tint}`} aria-hidden="true">
                  <item.icon size={19} />
                </div>
                <dt className="order-3 mt-1 text-[13px] font-semibold text-muted">{item.label}</dt>
                <dd className="order-2 font-display text-3xl font-semibold text-ink sm:text-4xl">
                  {isLoading ? (
                    <Skeleton className="mx-auto h-9 w-16" />
                  ) : isError ? (
                    <span className="text-subtle">--</span>
                  ) : (
                    <CountUp value={stats?.[item.key] ?? 0} suffix="+" />
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {isError && (
            <p className="relative pb-2 text-center text-xs text-muted">
              Live numbers are taking a break.{' '}
              <button type="button" onClick={onRetry} className="link inline-flex items-center gap-1">
                <RefreshCw size={12} /> Retry
              </button>
            </p>
          )}
        </div>
      </Reveal>
    </section>
  );
}
