import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Heart } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui';
import { LANDING_LINKS, appHomePath, scrollToSection } from './LandingHeader';
import { Reveal } from './primitives';

export function FinalCta() {
  const { user } = useAuth();
  return (
    <section className="px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <Reveal className="mx-auto max-w-6xl">
        <div className="bg-brand-gradient relative isolate overflow-hidden rounded-[2rem] px-6 py-16 text-center shadow-(--shadow-glow) sm:px-12 sm:py-20">
          <svg className="absolute inset-0 -z-10 h-full w-full opacity-[0.12]" aria-hidden="true">
            <defs>
              <pattern id="hh-cta-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M0 20 L20 0 L40 20 L20 40 Z" fill="none" stroke="white" strokeWidth="1.2" />
                <circle cx="20" cy="20" r="2.4" fill="white" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hh-cta-pattern)" />
          </svg>
          <div className="absolute -left-20 -top-24 -z-10 h-72 w-72 rounded-full bg-amber-300/40 blur-3xl" aria-hidden="true" />
          <div className="absolute -bottom-28 -right-16 -z-10 h-80 w-80 rounded-full bg-teal-500/40 blur-3xl" aria-hidden="true" />

          <h2 className="mx-auto max-w-3xl text-balance text-3xl font-semibold leading-tight text-white sm:text-5xl">
            Home is not a place you leave. It is a community you keep.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-white/85 sm:text-lg">
            Bring your hometown into your pocket today. It takes less than a minute to join.
          </p>
          <div className="mt-9 flex flex-col items-stretch justify-center gap-3 min-[420px]:flex-row min-[420px]:items-center">
            <Link
              to={user ? appHomePath(user) : '/register'}
              className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-white px-7 text-base font-semibold text-brand-700 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98]"
            >
              {user ? 'Open your feed' : 'Create free account'} <ArrowRight size={19} />
            </Link>
            <Link
              to="/explore"
              className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl border border-white/40 bg-white/10 px-7 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20 active:scale-[0.98]"
            >
              <Compass size={19} /> Browse communities
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export function LandingFooter() {
  const { user } = useAuth();
  const year = new Date().getFullYear();
  const linkCls = 'text-sm text-muted transition hover:text-ink';
  return (
    <footer className="border-t border-line bg-surface/60">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <Logo to="/" size={34} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            The digital home for every village, town and city. Stay close to your roots, wherever life takes you.
          </p>
        </div>
        <div>
          <h3 className="font-sans text-sm font-bold tracking-normal text-ink">Product</h3>
          <ul className="mt-4 space-y-3">
            {LANDING_LINKS.map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => scrollToSection(l.id)} className={linkCls}>
                  {l.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-sans text-sm font-bold tracking-normal text-ink">Get started</h3>
          <ul className="mt-4 space-y-3">
            <li>
              <Link to="/explore" className={linkCls}>
                Explore communities
              </Link>
            </li>
            {user ? (
              <>
                <li>
                  <Link to={appHomePath(user)} className={linkCls}>
                    Your feed
                  </Link>
                </li>
                <li>
                  <Link to="/communities/new" className={linkCls}>
                    Request a community
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link to="/register" className={linkCls}>
                    Create an account
                  </Link>
                </li>
                <li>
                  <Link to="/login" className={linkCls}>
                    Log in
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
        <div>
          <h3 className="font-sans text-sm font-bold tracking-normal text-ink">About</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted">
            <li>A Unified Mentor project</li>
            <li>Built with React, Node.js and MongoDB</li>
            <li className="flex items-center gap-1.5">
              Made with <Heart size={13} className="text-rose-500" fill="currentColor" aria-label="love" /> for hometowns
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-subtle sm:flex-row sm:px-6 lg:px-8">
          <p>© {year} Hometown Hub. All rights reserved.</p>
          <p>A Unified Mentor project</p>
        </div>
      </div>
    </footer>
  );
}
