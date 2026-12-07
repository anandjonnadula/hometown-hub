import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PASSWORD_RULES, passwordStrength } from './validation';

/** Live 4-bar strength meter + rule checklist for a password value. */
export function PasswordStrength({ value = '', className, id }) {
  const strength = passwordStrength(value);
  const touched = value.length > 0;
  return (
    <div className={cn('space-y-2.5', className)} id={id} aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((bar) => (
            <div key={bar} className="h-1.5 overflow-hidden rounded-full bg-surface-3">
              <motion.div
                className={cn('h-full rounded-full', strength.tone)}
                initial={false}
                animate={{ width: touched && strength.score >= bar ? '100%' : touched && bar === 1 ? '35%' : '0%' }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
              />
            </div>
          ))}
        </div>
        <span className={cn('w-16 text-right text-xs font-bold', touched ? strength.text : 'text-subtle')}>
          {touched ? strength.label : 'Strength'}
        </span>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-3">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(value);
          return (
            <li key={rule.key} className={cn('flex items-center gap-1.5 text-xs font-medium transition-colors', ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted')}>
              <span
                className={cn(
                  'relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors',
                  ok ? 'bg-emerald-500 text-white' : 'bg-surface-3 text-subtle'
                )}
              >
                <AnimatePresence initial={false} mode="wait">
                  {ok ? (
                    <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }} className="flex">
                      <Check size={10} strokeWidth={3.5} />
                    </motion.span>
                  ) : (
                    <motion.span key="no" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="flex">
                      <X size={9} strokeWidth={3} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <span>{rule.label}</span>
              <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
