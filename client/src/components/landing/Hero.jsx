import { useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { ArrowRight, Compass, MapPin, Sparkles, Star } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui';
import { useMediaQuery } from '@/hooks';
import { formatCount } from '@/lib/utils';
import { HeroComposition } from './HeroComposition';
import { appHomePath } from './LandingHeader';

const EASE = [0.22, 1, 0.36, 1];
const TRUST_AVATARS = [12, 32, 47, 5, 68];

/**
 * The headline is the page's LCP text, so every word is visible from the first paint:
 * the entrance animates transform only (a short rise and settle), never opacity.
 */
function Word({ children, index, gradient = false, reduce }) {
  return (
    <span className="inline-block pb-[0.12em] align-bottom">
      <motion.span
        className={gradient ? 'text-gradient inline-block pr-[0.04em]' : 'inline-block'}
        initial={reduce ? false : { y: '0.32em', rotate: 2.5 }}
        animate={{ y: '0em', rotate: 0 }}
        transition={{ duration: 0.85, delay: 0.1 + index * 0.07, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export function Hero({ stats }) {
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const parallax = useMediaQuery('(min-width: 1024px) and (pointer: fine)') && !reduce;
  const ref = useRef(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 60, damping: 18, mass: 0.6 });
  const my = useSpring(rawY, { stiffness: 60, damping: 18, mass: 0.6 });

  const onPointerMove = (e) => {
    if (!parallax || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    rawX.set((e.clientX - r.left) / r.width - 0.5);
    rawY.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onPointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const fade = (delay) => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 18 },
    animate: reduce ? { opacity: 1 } : { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay, ease: EASE },
  });

  // Same rise without the fade, for the hero paragraph (it is often the LCP element).
  const rise = (delay) => ({
    initial: reduce ? false : { y: 14 },
    animate: { y: 0 },
    transition: { duration: 0.7, delay, ease: EASE },
  });

  const users = stats?.users;

  return (
    <section
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative isolate overflow-hidden pb-16 pt-28 sm:pb-20 sm:pt-36 lg:flex lg:min-h-[min(100dvh,980px)] lg:items-center lg:pb-24 lg:pt-32"
    >
      {/* Background: mesh, masked dot grid and drifting orbs */}
      <div className="bg-mesh absolute inset-0 -z-10" aria-hidden="true" />
      <div
        className="bg-dots absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]"
        aria-hidden="true"
      />
      <motion.div
        aria-hidden="true"
        className="absolute -left-24 top-24 -z-10 h-72 w-72 rounded-full bg-brand-400/30 blur-3xl dark:bg-brand-500/20"
        animate={reduce ? undefined : { x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="absolute -right-20 top-10 -z-10 h-80 w-80 rounded-full bg-teal-400/25 blur-3xl dark:bg-teal-500/15"
        animate={reduce ? undefined : { x: [0, -30, 0], y: [0, 40, 0] }}
        transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="absolute bottom-0 left-1/3 -z-10 h-72 w-72 rounded-full bg-amber-300/30 blur-3xl dark:bg-amber-500/10"
        animate={reduce ? undefined : { x: [0, 30, -20, 0], y: [0, -20, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-linear-to-b from-transparent to-bg" aria-hidden="true" />

      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:px-8">
        <div className="text-center lg:text-left">
          <motion.p
            {...fade(0)}
            className="inline-flex max-w-full items-center gap-2 rounded-full border border-brand-200/80 bg-surface/70 py-1 pl-1 pr-3.5 text-[12.5px] font-semibold text-ink shadow-(--shadow-soft) backdrop-blur dark:border-brand-500/25"
          >
            <span className="bg-brand-gradient inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-bold text-white">
              <Sparkles size={12} /> New
            </span>
            <span className="truncate">Built for the people of every town and village</span>
          </motion.p>

          <h1 className="mt-6 text-balance text-[2.5rem] font-semibold leading-[1.02] tracking-tight text-ink min-[400px]:text-5xl sm:text-6xl lg:text-[4.6rem] xl:text-[5.1rem]">
            <span className="sr-only">Your hometown, one tap away</span>
            <span aria-hidden="true">
              <Word index={0} reduce={reduce}>Your</Word> <Word index={1} reduce={reduce}>hometown,</Word>
              <br />
              <Word index={2} gradient reduce={reduce}>one</Word> <Word index={3} gradient reduce={reduce}>tap</Word>{' '}
              <Word index={4} gradient reduce={reduce}>away</Word>
            </span>
          </h1>

          <motion.p {...rise(0.35)} className="mx-auto mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted sm:text-lg lg:mx-0">
            Moved away for work or study? Hometown Hub keeps you close to the people, news and festivals of the place you call home.
            Join verified communities for your village, town or city, catch every announcement and show up for what matters.
          </motion.p>

          <motion.div {...fade(0.75)} className="mt-8 flex flex-col items-stretch justify-center gap-3 min-[420px]:flex-row min-[420px]:items-center lg:justify-start">
            {user ? (
              <Button size="lg" to={appHomePath(user)} rightIcon={ArrowRight}>
                Open your feed
              </Button>
            ) : (
              <Button size="lg" to="/register" rightIcon={ArrowRight}>
                Join your hometown
              </Button>
            )}
            <Button size="lg" variant="outline" to="/explore" leftIcon={Compass} className="bg-surface/70 backdrop-blur">
              Explore communities
            </Button>
          </motion.div>

          <motion.div {...fade(0.9)} className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <div className="flex -space-x-2.5">
              {TRUST_AVATARS.map((n, i) => (
                <img
                  key={n}
                  src={`https://i.pravatar.cc/100?img=${n}`}
                  alt=""
                  width={40}
                  height={40}
                  className="h-10 w-10 rounded-full object-cover ring-[3px] ring-bg"
                  style={{ zIndex: TRUST_AVATARS.length - i }}
                />
              ))}
            </div>
            <div className="text-center sm:text-left">
              <div className="flex items-center justify-center gap-0.5 text-amber-400 sm:justify-start" aria-label="Rated 5 out of 5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} size={14} fill="currentColor" />
                ))}
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {users ? (
                  <>
                    Join <span className="font-bold text-ink">{formatCount(users)}+ neighbours</span> already reconnecting
                  </>
                ) : (
                  <>Join neighbours already reconnecting with home</>
                )}
              </p>
            </div>
            {stats?.cities ? (
              <span className="hidden items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-muted xl:inline-flex">
                <MapPin size={13} className="text-brand-500" /> {stats.cities} cities and counting
              </span>
            ) : null}
          </motion.div>
        </div>

        <HeroComposition mx={mx} my={my} />
      </div>
    </section>
  );
}
