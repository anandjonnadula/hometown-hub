import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, Clock, ShieldX } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS = { error: CircleAlert, blocked: ShieldX, slow: Clock };

/** Animated inline alert used above auth/settings forms. */
export function FormBanner({ message, title, kind = 'error', className }) {
  const Icon = ICONS[kind] || CircleAlert;
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          key={`${title}-${message}`}
          initial={{ opacity: 0, height: 0, y: -6 }}
          animate={{ opacity: 1, height: 'auto', y: 0 }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25 }}
          className="overflow-hidden"
        >
          <div
            role="alert"
            className={cn(
              'flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm',
              kind === 'slow'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
                : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100',
              className
            )}
          >
            <Icon size={18} className={cn('mt-0.5 shrink-0', kind === 'slow' ? 'text-amber-600 dark:text-amber-300' : 'text-rose-600 dark:text-rose-300')} />
            <div className="min-w-0">
              {title && <p className="font-semibold">{title}</p>}
              <p className={cn(title && 'mt-0.5 opacity-90')}>{message}</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
