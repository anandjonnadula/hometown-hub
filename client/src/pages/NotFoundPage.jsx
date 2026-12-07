import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks';
import { Button } from '@/components/ui';

/** A winding lane that leads to a little house, with a confused signpost. */
function LaneIllustration() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 320 170" className="h-auto w-full max-w-sm" aria-hidden="true">
      <defs>
        <linearGradient id="nf-lane" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#fb7f4d" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="150" rx="150" ry="14" className="fill-surface-3" />
      <motion.path
        d="M20 150 C 90 140, 60 100, 140 100 S 210 70, 250 62"
        fill="none"
        stroke="url(#nf-lane)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray="1 18"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.6, ease: 'easeInOut' }}
      />
      <g transform="translate(244 26)">
        <path d="M0 24 L22 6 L44 24 V48 H0 Z" className="fill-surface stroke-line-strong" strokeWidth="2" />
        <path d="M-4 26 L22 3 L48 26" fill="none" stroke="#dc4716" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="17" y="32" width="10" height="16" rx="2" fill="#f05f2a" />
        <rect x="5" y="28" width="8" height="7" rx="1.5" fill="#fbbf24" />
      </g>
      <motion.g
        initial={false}
        animate={reduce ? undefined : { rotate: [-3, 3, -3] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformBox: 'fill-box', transformOrigin: 'bottom center' }}
      >
        <rect x="88" y="62" width="5" height="62" rx="2" className="fill-muted" />
        <path d="M58 66 H112 L120 74 L112 82 H58 Z" fill="#06c4af" />
        <path d="M124 88 H70 L62 96 L70 104 H124 Z" fill="#f05f2a" />
        <text x="84" y="78" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">HOME?</text>
        <text x="94" y="100" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">404</text>
      </motion.g>
    </svg>
  );
}

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  const { user } = useAuth();
  const navigate = useNavigate();
  const canGoBack = typeof window !== 'undefined' && window.history.state?.idx > 0;

  return (
    <section className="relative isolate flex min-h-[70vh] flex-col items-center justify-center overflow-hidden py-10 text-center">
      <div className="bg-mesh absolute inset-0 -z-10 rounded-[2rem] opacity-70" aria-hidden="true" />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col items-center px-4">
        <p className="text-gradient font-display text-[7rem] font-semibold leading-none tracking-tight sm:text-[9rem]">404</p>
        <LaneIllustration />
        <h1 className="mt-6 text-balance text-3xl font-semibold text-ink sm:text-4xl">Looks like this lane doesn't lead home</h1>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">
          The page you are looking for may have moved, or the link might be a little off. Let's get you back to familiar streets.
        </p>
        <div className="mt-8 flex flex-col items-stretch gap-3 min-[400px]:flex-row min-[400px]:items-center">
          <Button size="lg" to={user ? '/home' : '/'} leftIcon={Home}>
            {user ? 'Back to your feed' : 'Go home'}
          </Button>
          <Button size="lg" variant="outline" to="/explore" leftIcon={Compass}>
            Explore communities
          </Button>
        </div>
        {canGoBack && (
          <button type="button" onClick={() => navigate(-1)} className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-ink">
            <ArrowLeft size={15} /> Go back to the previous page
          </button>
        )}
      </motion.div>
    </section>
  );
}
