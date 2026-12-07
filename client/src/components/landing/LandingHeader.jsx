import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Avatar, Button, Logo } from '@/components/ui';
import { ThemeToggle } from '@/layouts/MainLayout';
import { cn } from '@/lib/utils';

export const LANDING_LINKS = [
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'communities', label: 'Communities' },
  { id: 'faq', label: 'FAQ' },
];

/** Smoothly scrolls to a landing section (sections carry scroll-mt for the sticky header). */
export function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

export function appHomePath(user) {
  if (!user) return '/register';
  return !user.onboarded && user.role !== 'platform_admin' ? '/onboarding' : '/home';
}

export function LandingHeader() {
  const { user, isLoading } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onResize = () => window.innerWidth >= 1024 && setOpen(false);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const go = (id) => {
    setOpen(false);
    // Let the mobile panel collapse before scrolling so the offset is right.
    requestAnimationFrame(() => scrollToSection(id));
  };

  const authActions = isLoading ? (
    <div className="h-10 w-40" aria-hidden="true" />
  ) : user ? (
    <Button size="sm" to={appHomePath(user)} rightIcon={ArrowRight} className="pl-1.5">
      <Avatar user={user} size="xs" className="ring-2 ring-white/40" />
      Open app
    </Button>
  ) : (
    <>
      <Button variant="ghost" size="sm" to="/login">
        Log in
      </Button>
      <Button size="sm" to="/register">
        Join free
      </Button>
    </>
  );

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled || open ? 'glass border-b border-line shadow-(--shadow-soft)' : 'border-b border-transparent'
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:h-[72px] sm:px-6 lg:px-8">
        <Logo to="/" size={36} className="shrink-0" />
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Sections">
          {LANDING_LINKS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => go(l.id)}
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              {l.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <div className="hidden items-center gap-2 sm:flex">{authActions}</div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-surface-2 lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="landing-mobile-menu"
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="landing-mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-line lg:hidden"
          >
            <nav className="mx-auto max-w-7xl space-y-1 px-4 pb-5 pt-3 sm:px-6" aria-label="Sections">
              {LANDING_LINKS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => go(l.id)}
                  className="flex h-12 w-full items-center rounded-xl px-3 text-left text-[15px] font-semibold text-ink transition hover:bg-surface-2"
                >
                  {l.label}
                </button>
              ))}
              <div className="flex gap-2 pt-3 sm:hidden">
                {user ? (
                  <Button to={appHomePath(user)} rightIcon={ArrowRight} className="flex-1">
                    Open app
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" to="/login" className="flex-1">
                      Log in
                    </Button>
                    <Button to="/register" className="flex-1">
                      Join free
                    </Button>
                  </>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
