import { useEffect, useRef } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

const EASE = [0.22, 1, 0.36, 1];

/** Fades + lifts its children into view once, when scrolled to. */
export function Reveal({ children, delay = 0, y = 24, className, as = 'div' }) {
  const reduce = useReducedMotion();
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      initial={reduce ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -80px 0px' }}
      transition={{ duration: 0.7, delay, ease: EASE }}
      className={className}
    >
      {children}
    </Comp>
  );
}

/** Eyebrow + Fraunces title + lead paragraph used by every landing section. */
export function SectionHeading({ eyebrow, title, lead, align = 'center', className, icon: Icon }) {
  return (
    <Reveal className={cn('max-w-2xl', align === 'center' ? 'mx-auto text-center' : 'text-left', className)}>
      {eyebrow && (
        <p
          className={cn(
            'mb-4 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50/80 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-brand-700',
            'dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-brand-300'
          )}
        >
          {Icon && <Icon size={14} />}
          {eyebrow}
        </p>
      )}
      <h2 className="text-balance text-3xl font-semibold leading-[1.1] text-ink sm:text-4xl lg:text-5xl">{title}</h2>
      {lead && <p className="mt-4 text-pretty text-base leading-relaxed text-muted sm:text-lg">{lead}</p>}
    </Reveal>
  );
}

/** Animated number that counts up the first time it scrolls into view. */
export function CountUp({ value = 0, duration = 1.6, suffix = '', className }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -60px 0px' });
  const reduce = useReducedMotion();
  const target = Number(value) || 0;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fmt = (n) => `${Math.round(n).toLocaleString('en-IN')}${suffix}`;
    if (!inView || reduce) {
      el.textContent = fmt(inView || reduce ? target : 0);
      return undefined;
    }
    const controls = animate(0, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = fmt(v);
      },
    });
    return () => controls.stop();
  }, [inView, reduce, target, duration, suffix]);

  // The text is written imperatively (no React children) so the count-up never re-renders the tree.
  return <span ref={ref} className={cn('tabular-nums', className)} />;
}
