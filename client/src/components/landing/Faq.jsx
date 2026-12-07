import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CircleHelp, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Reveal, SectionHeading } from './primitives';

const FAQS = [
  {
    q: 'Is Hometown Hub free to use?',
    a: 'Yes. Creating an account, joining communities, posting and RSVPing to events are all free.',
  },
  {
    q: "What if my hometown doesn't have a community yet?",
    a: 'Request one in a few clicks. Tell us the name, location and what it is about. A platform admin reviews it, and once approved you become its first admin.',
  },
  {
    q: 'Why do some communities need approval to join?',
    a: 'Some groups, like village councils or alumni circles, prefer to verify members. Your request goes to their admins and you get a notification as soon as they respond.',
  },
  {
    q: 'How are announcements different from regular posts?',
    a: 'Announcements can only be posted by community admins and moderators. Every member is notified, and they can be pinned so they stay on top of the feed.',
  },
  {
    q: 'How do you keep communities safe?',
    a: 'Anyone can report a post, comment, user or community. Moderators can hide content, remove or ban members, and platform admins can suspend accounts that break the rules.',
  },
  {
    q: 'Can I use it on my phone?',
    a: 'Absolutely. Hometown Hub is designed mobile-first and works beautifully in any modern browser, in light or dark mode.',
  },
];

function FaqItem({ item, open, onToggle }) {
  const id = useId();
  return (
    <div className={cn('rounded-2xl border transition-colors duration-300', open ? 'border-brand-200 bg-surface shadow-(--shadow-soft) dark:border-brand-500/30' : 'border-line bg-surface/60 hover:bg-surface')}>
      <h3 className="font-sans text-base tracking-normal">
        <button
          type="button"
          id={`${id}-btn`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={onToggle}
          className="flex min-h-14 w-full items-center gap-4 px-5 py-4 text-left text-[15px] font-semibold text-ink sm:text-base"
        >
          <span className="flex-1">{item.q}</span>
          <motion.span
            animate={{ rotate: open ? 45 : 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors',
              open ? 'bg-brand-500 text-white' : 'bg-surface-2 text-muted'
            )}
            aria-hidden="true"
          >
            <Plus size={17} />
          </motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-panel`}
            role="region"
            aria-labelledby={`${id}-btn`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="px-5 pb-5 text-[15px] leading-relaxed text-muted">{item.a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="relative scroll-mt-20 px-4 py-24 sm:px-6 sm:py-28 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading
            align="left"
            className="mx-auto text-center lg:mx-0 lg:text-left"
            eyebrow="FAQ"
            icon={CircleHelp}
            title={
              <>
                Questions, <span className="text-gradient">answered</span>
              </>
            }
            lead="Everything you need to know before you bring your hometown online."
          />
        </div>
        <Reveal className="space-y-3">
          {FAQS.map((item, i) => (
            <FaqItem key={item.q} item={item} open={open === i} onToggle={() => setOpen((o) => (o === i ? -1 : i))} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}
