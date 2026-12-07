import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, Lightbulb, X } from 'lucide-react';
import { Reveal, SectionHeading } from './primitives';

const BEFORE = [
  { title: 'Scattered across 14 WhatsApp groups', text: 'Important news drowns in forwards, memes and good-morning messages.' },
  { title: 'No structured announcements', text: 'Water cuts, temple festivals and school notices reach people too late, or never.' },
  { title: 'Local issues raised, then forgotten', text: 'A broken streetlight gets 40 replies and zero follow-up.' },
  { title: 'Hard to find people from home', text: 'New in Bengaluru or Dubai? You have no idea who else from your town lives nearby.' },
];

const AFTER = [
  { title: 'One verified space per town', text: 'A dedicated community for every village, town and city, approved by real admins.' },
  { title: 'Pinned announcements that stay on top', text: 'Moderators pin what matters so everyone sees it first, with a notification.' },
  { title: 'Issues tracked and moderated', text: 'Report, discuss and resolve. Moderators keep conversations useful and kind.' },
  { title: 'Discover neighbours anywhere', text: 'See members by hometown and current city, then meet up at the next event.' },
];

function ChatBubble({ children, side = 'left', delay = 0, tone = 'muted' }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
      whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, delay }}
      className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-[12px] leading-snug ${side === 'right' ? 'ml-auto rounded-br-md' : 'rounded-bl-md'} ${
        tone === 'muted' ? 'bg-surface-3 text-muted' : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100'
      }`}
    >
      {children}
    </motion.div>
  );
}

export function ProblemSolution() {
  return (
    <section className="relative px-4 py-24 sm:px-6 sm:py-28 lg:px-8">
      <SectionHeading
        eyebrow="Why Hometown Hub"
        icon={Lightbulb}
        title={
          <>
            Community talk deserves <span className="text-gradient">better than chaos</span>
          </>
        }
        lead="When you move away, staying in touch with home turns into scrolling through noisy group chats. We built a calmer, structured place for it."
      />

      <div className="relative mx-auto mt-14 grid max-w-6xl items-stretch gap-6 lg:grid-cols-[1fr_auto_1fr] lg:gap-4">
        {/* Before */}
        <Reveal className="relative">
          <div className="h-full rounded-3xl border border-line bg-surface-2/60 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                <X size={13} strokeWidth={3} /> Before
              </span>
              <span className="text-xs font-semibold text-subtle">Group chat life</span>
            </div>
            <div className="mt-5 space-y-1.5 rounded-2xl border border-line bg-surface p-3 opacity-90" aria-hidden="true">
              <ChatBubble>Good morning all!! Have a blessed day</ChatBubble>
              <ChatBubble side="right" delay={0.1}>Is the water supply off tomorrow??</ChatBubble>
              <ChatBubble delay={0.2}>Forwarded as received: 10 amazing health tips...</ChatBubble>
              <ChatBubble side="right" delay={0.3}>Sorry, what time is the meeting? Missed it</ChatBubble>
              <p className="pt-1 text-center text-[11px] font-semibold text-subtle">+ 312 unread messages</p>
            </div>
            <ul className="mt-6 space-y-4">
              {BEFORE.map((item) => (
                <li key={item.title} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                    <X size={13} strokeWidth={3} />
                  </span>
                  <div>
                    <p className="text-[15px] font-semibold text-ink/80">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <div className="flex items-center justify-center" aria-hidden="true">
          <div className="bg-brand-gradient flex h-12 w-12 rotate-90 items-center justify-center rounded-full text-white shadow-(--shadow-glow) lg:rotate-0">
            <ArrowRight size={22} />
          </div>
        </div>

        {/* After */}
        <Reveal delay={0.15} className="relative">
          <div className="absolute -inset-px rounded-3xl bg-linear-to-br from-brand-400 via-amber-300 to-teal-400 opacity-70 blur-[2px] dark:opacity-50" aria-hidden="true" />
          <div className="relative h-full rounded-3xl bg-surface p-6 shadow-(--shadow-lift) sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                <Check size={13} strokeWidth={3} /> After
              </span>
              <span className="text-xs font-semibold text-subtle">With Hometown Hub</span>
            </div>
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/25 dark:bg-amber-500/10" aria-hidden="true">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Pinned announcement</p>
              <p className="mt-1 text-[13px] font-semibold text-ink">Water supply paused Tue 10 AM to 2 PM for pipeline repair, Ward 3 and 4.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">Seen by 286</span>
                <ChatBubble tone="good" delay={0.2}>Thanks for the heads-up!</ChatBubble>
              </div>
            </div>
            <ul className="mt-6 space-y-4">
              {AFTER.map((item) => (
                <li key={item.title} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-500 text-white">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <div>
                    <p className="text-[15px] font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
