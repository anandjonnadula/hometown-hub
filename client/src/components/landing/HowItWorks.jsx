import { motion, useReducedMotion } from 'framer-motion';
import { HeartHandshake, MapPin, Route, UserPlus, Users } from 'lucide-react';
import { SectionHeading } from './primitives';

const STEPS = [
  { icon: UserPlus, title: 'Sign up', text: 'Create your free account in under a minute. Just your name, email and a password.', tint: 'from-brand-400 to-brand-600' },
  { icon: MapPin, title: 'Pick your hometown', text: 'Tell us your village or city and where you live now. We suggest communities that match.', tint: 'from-amber-400 to-orange-500' },
  { icon: Users, title: 'Join or request', text: 'Open communities welcome you instantly. Private ones send your request to their admins.', tint: 'from-teal-400 to-teal-600' },
  { icon: HeartHandshake, title: 'Share, meet, belong', text: 'Post updates, RSVP to events and help your hometown thrive from anywhere.', tint: 'from-violet-400 to-fuchsia-500' },
];

export function HowItWorks() {
  const reduce = useReducedMotion();
  return (
    <section id="how-it-works" className="relative scroll-mt-20 px-4 py-24 sm:px-6 sm:py-28 lg:px-8">
      <SectionHeading
        eyebrow="How it works"
        icon={Route}
        title={
          <>
            From sign-up to <span className="text-gradient">feeling at home</span>
          </>
        }
        lead="Four simple steps. No complicated setup, no noisy feeds."
      />

      <ol className="relative mx-auto mt-16 grid max-w-6xl gap-10 lg:grid-cols-4 lg:gap-6">
        {/* Connecting line: vertical on mobile, horizontal on desktop */}
        <motion.span
          aria-hidden="true"
          className="absolute bottom-8 left-7 top-8 w-0.5 origin-top rounded-full bg-linear-to-b from-brand-400 via-teal-400 to-violet-400 lg:hidden"
          initial={reduce ? false : { scaleY: 0 }}
          whileInView={{ scaleY: 1 }}
          viewport={{ once: true, margin: '0px 0px -100px 0px' }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.span
          aria-hidden="true"
          className="absolute left-[12.5%] right-[12.5%] top-7 hidden h-0.5 origin-left rounded-full bg-linear-to-r from-brand-400 via-teal-400 to-violet-400 lg:block"
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: '0px 0px -100px 0px' }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        />
        {STEPS.map((step, i) => (
          <motion.li
            key={step.title}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
            whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -80px 0px' }}
            transition={{ duration: 0.6, delay: 0.15 + i * 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex gap-5 lg:flex-col lg:items-center lg:gap-0 lg:text-center"
          >
            <div className="relative shrink-0">
              <span className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br text-white shadow-(--shadow-lift) ring-8 ring-bg ${step.tint}`}>
                <step.icon size={24} />
              </span>
              <span className="absolute -right-2 -top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface text-[11px] font-bold text-ink shadow-(--shadow-soft)">
                {i + 1}
              </span>
            </div>
            <div className="pt-1 lg:mt-6 lg:max-w-[16rem] lg:pt-0">
              <h3 className="text-xl font-semibold text-ink">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.text}</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
