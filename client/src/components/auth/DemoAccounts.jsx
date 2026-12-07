import { Loader2, ShieldCheck, Sparkles, User, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

export const DEMO_ACCOUNTS = [
  { key: 'member', label: 'Member', email: 'ravi@hometownhub.dev', password: 'Demo@123', icon: User, tint: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300' },
  { key: 'community-admin', label: 'Community admin', email: 'priya@hometownhub.dev', password: 'Demo@123', icon: Users, tint: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  { key: 'platform-admin', label: 'Platform admin', email: 'admin@hometownhub.dev', password: 'Admin@123', icon: ShieldCheck, tint: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
];

/** One-click demo sign-in buttons. */
export function DemoAccounts({ onPick, loadingKey, disabled }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-surface-2/50 p-4">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-muted">
        <Sparkles size={13} className="text-brand-500" /> Try a demo account
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {DEMO_ACCOUNTS.map((acc) => (
          <button
            key={acc.key}
            type="button"
            onClick={() => onPick(acc)}
            disabled={disabled}
            title={`${acc.email}`}
            className={cn(
              'group flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2 text-left transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-(--shadow-soft) disabled:pointer-events-none disabled:opacity-60 sm:flex-col sm:items-start sm:gap-1.5',
              loadingKey === acc.key && 'border-brand-400 ring-4 ring-brand-500/15'
            )}
          >
            <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', acc.tint)}>
              {loadingKey === acc.key ? <Loader2 size={15} className="animate-spin" /> : <acc.icon size={15} />}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold leading-tight text-ink">{acc.label}</span>
              <span className="block truncate text-[11px] text-muted sm:hidden">{acc.email}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
