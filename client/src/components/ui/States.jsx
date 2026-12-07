import { motion } from 'framer-motion';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

/** Shimmering placeholder block. <Skeleton className="h-4 w-32" /> */
export function Skeleton({ className, ...props }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" {...props} />;
}

export function Spinner({ size = 22, className }) {
  return <Loader2 size={size} className={cn('animate-spin text-brand-500', className)} aria-label="Loading" />;
}

/** Centered loader for full pages / route suspense. */
export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite">
      <div className="relative h-12 w-12">
        <span className="absolute inset-0 animate-ping rounded-2xl bg-brand-400/30" />
        <span className="bg-brand-gradient relative flex h-12 w-12 items-center justify-center rounded-2xl shadow-(--shadow-glow)">
          <Loader2 size={22} className="animate-spin text-white" />
        </span>
      </div>
      <span className="text-sm font-medium text-muted">{label}...</span>
    </div>
  );
}

/**
 * Friendly empty state.
 * <EmptyState icon={Users} title="No members yet" description="..." action={<Button/>} />
 */
export function EmptyState({ icon: Icon, title, description, action, className, compact = false }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-10' : 'px-6 py-16', className)}
    >
      {Icon && (
        <div className="relative mb-5">
          <div className="absolute inset-0 rounded-3xl bg-brand-400/20 blur-xl" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-3xl border border-brand-200 bg-gradient-to-br from-brand-50 to-amber-50 text-brand-600 dark:border-brand-500/30 dark:from-brand-500/15 dark:to-amber-500/10 dark:text-brand-300">
            <Icon size={28} strokeWidth={1.8} />
          </div>
        </div>
      )}
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </motion.div>
  );
}

/** Error block with retry. <ErrorState error={error} onRetry={refetch} /> */
export function ErrorState({ error, onRetry, title = "We couldn't load this", className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)} role="alert">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
        <AlertTriangle size={26} />
      </div>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{error?.message || 'Something went wrong. Please try again.'}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" leftIcon={RefreshCw} onClick={() => onRetry()}>
          Try again
        </Button>
      )}
    </div>
  );
}
