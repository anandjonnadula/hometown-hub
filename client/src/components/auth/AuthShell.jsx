import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, CalendarDays, Megaphone, Quote, Users } from 'lucide-react';
import { Logo } from '@/components/ui';
import { ThemeToggle } from '@/layouts/MainLayout';
import { TESTIMONIALS } from '@/components/landing/Testimonials';
import { cn } from '@/lib/utils';

const CHIPS = [
  { icon: Users, title: 'Guntur Diaspora Hub', meta: 'Guntur, Andhra Pradesh', cls: 'left-[8%] top-[7%]', delay: 0, iconCls: 'bg-teal-500' },
  {
    icon: Megaphone,
    title: 'Pinned: Temple festival schedule',
    meta: 'Tenali Townsfolk',
    cls: 'right-[6%] top-[22%] [@media(max-height:700px)]:hidden',
    delay: 1.2,
    iconCls: 'bg-amber-500',
  },
  {
    icon: CalendarDays,
    title: 'Alumni meetup',
    meta: 'Sat, 6:30 PM · 42 going',
    cls: 'left-[12%] top-[37%] [@media(max-height:860px)]:hidden',
    delay: 2.1,
    iconCls: 'bg-violet-500',
  },
];

function BrandPanel({ headline }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % TESTIMONIALS.length), 6500);
    return () => clearInterval(t);
  }, [reduce]);
  const t = TESTIMONIALS[index];

  return (
    <div className="relative isolate flex h-full flex-col justify-end overflow-hidden rounded-[2rem] bg-linear-to-br from-brand-500 via-brand-700 to-stone-950 p-10 text-white xl:p-12">
      <div className="absolute inset-0 -z-10 opacity-[0.14]" aria-hidden="true">
        <svg className="h-full w-full">
          <defs>
            <pattern id="hh-auth-pattern" width="44" height="44" patternUnits="userSpaceOnUse">
              <path d="M0 22 L22 0 L44 22 L22 44 Z" fill="none" stroke="white" strokeWidth="1" />
              <circle cx="22" cy="22" r="2" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#hh-auth-pattern)" />
        </svg>
      </div>
      <motion.div
        aria-hidden="true"
        className="absolute -right-24 -top-24 -z-10 h-96 w-96 rounded-full bg-amber-400/40 blur-3xl"
        animate={reduce ? undefined : { scale: [1, 1.15, 1], x: [0, -20, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="absolute -bottom-32 -left-20 -z-10 h-96 w-96 rounded-full bg-teal-500/40 blur-3xl"
        animate={reduce ? undefined : { scale: [1, 1.2, 1], y: [0, -20, 0] }}
        transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Floating community cards */}
      <div className="absolute inset-0" aria-hidden="true">
        {CHIPS.map((c, i) => (
          <motion.div
            key={c.title}
            className={cn('absolute', c.cls)}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 + i * 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="animate-float-slow" style={{ animationDelay: `${c.delay}s` }}>
              <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 py-2.5 pl-2.5 pr-4 shadow-2xl backdrop-blur-md">
                <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl text-white', c.iconCls)}>
                  <c.icon size={17} />
                </span>
                <div>
                  <p className="text-[13px] font-bold">{c.title}</p>
                  <p className="text-[11.5px] text-white/70">{c.meta}</p>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="relative">
        <h2 className="max-w-md text-4xl font-semibold leading-[1.1] text-white xl:text-5xl">{headline}</h2>
        <div className="mt-8 min-h-[176px] rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
          <Quote size={22} className="text-amber-300" fill="currentColor" aria-hidden="true" />
          <AnimatePresence mode="wait">
            <motion.figure
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4 }}
            >
              <blockquote className="mt-2 text-[15px] leading-relaxed text-white/90">{t.quote}</blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                <img src={`https://i.pravatar.cc/100?img=${t.img}`} alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover ring-2 ring-white/30" />
                <div>
                  <p className="text-sm font-bold">{t.name}</p>
                  <p className="text-xs text-white/65">
                    {t.role} · {t.from}
                  </p>
                </div>
              </figcaption>
            </motion.figure>
          </AnimatePresence>
          <div className="mt-4 flex gap-1.5">
            {TESTIMONIALS.map((item, i) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setIndex(i)}
                className="flex h-6 items-center"
                aria-label={`Show story ${i + 1}`}
                aria-current={i === index}
              >
                <span className={cn('h-1.5 rounded-full transition-all duration-300', i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70')} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Split auth layout: form on the left, immersive brand panel on the right (lg+). */
export function AuthShell({ title, subtitle, children, footer, headline }) {
  return (
    <div className="relative min-h-dvh bg-bg lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="bg-mesh pointer-events-none absolute inset-0 opacity-50 lg:hidden" aria-hidden="true" />
      <div className="relative flex min-h-dvh flex-col px-5 py-5 sm:px-8 lg:px-12 xl:px-16">
        <header className="flex items-center justify-between gap-3">
          <Logo to="/" size={34} />
          <div className="flex items-center gap-1">
            <Link
              to="/"
              className="hidden h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-muted transition hover:bg-surface-2 hover:text-ink sm:inline-flex"
            >
              <ArrowLeft size={16} /> Home
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center py-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[440px]"
          >
            <h1 className="text-3xl font-semibold text-ink sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
          </motion.div>
        </main>
        {footer && <footer className="pb-2 text-center text-sm text-muted">{footer}</footer>}
      </div>
      <aside className="hidden p-4 lg:block">
        <div className="sticky top-4 h-[calc(100dvh-2rem)]">
          <BrandPanel headline={headline} />
        </div>
      </aside>
    </div>
  );
}
