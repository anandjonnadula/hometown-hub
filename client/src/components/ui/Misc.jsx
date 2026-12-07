import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { assetUrl, cn, gradientFor, hashString } from '@/lib/utils';

/** Brand mark + wordmark. */
export function Logo({ className, textClassName, showText = true, to = '/', size = 36 }) {
  return (
    <Link
      to={to}
      className={cn('group inline-flex items-center justify-center gap-2.5 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10', className)}
      aria-label="Hometown Hub home"
    >
      <span
        className="bg-brand-gradient relative inline-flex shrink-0 items-center justify-center rounded-[30%] shadow-(--shadow-glow) transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105"
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 64 64" width={size * 0.62} height={size * 0.62} aria-hidden="true">
          <path d="M32 10 L54 28 V50 a3 3 0 0 1-3 3 H39 V40 H25 V53 H13 a3 3 0 0 1-3-3 V28 Z" fill="#fff" />
          <circle cx="32" cy="29" r="5" fill="#f05f2a" />
        </svg>
      </span>
      {showText && (
        <span className={cn('font-display text-[1.35rem] font-semibold leading-none tracking-tight text-ink', textClassName)}>
          Hometown<span className="text-brand-500">Hub</span>
        </span>
      )}
    </Link>
  );
}

/**
 * Community cover image, or a generated pattern from the slug when there is no image (or it fails to load).
 */
export function CommunityCover({ community, className, children, overlay = false }) {
  const url = assetUrl(community?.coverImageUrl);
  const [failedUrl, setFailedUrl] = useState(null);
  const seed = community?.slug || community?.name || 'x';
  const angle = hashString(seed) % 360;
  const patternId = `cover-pattern-${useId().replace(/:/g, '')}`;
  return (
    <div className={cn('relative overflow-hidden bg-surface-2', className)}>
      {url && failedUrl !== url ? (
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailedUrl(url)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0" style={{ backgroundImage: gradientFor(seed) }}>
          <svg className="absolute inset-0 h-full w-full opacity-25" aria-hidden="true">
            <defs>
              <pattern id={patternId} width="36" height="36" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
                <path d="M0 18 L18 0 L36 18 L18 36 Z" fill="none" stroke="white" strokeWidth="1.2" />
                <circle cx="18" cy="18" r="2.2" fill="white" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </svg>
        </div>
      )}
      {overlay && <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/5" />}
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}

/** Small square community avatar (cover thumbnail or gradient initial). */
export function CommunityAvatar({ community, size = 44, className }) {
  const url = assetUrl(community?.coverImageUrl);
  const [failedUrl, setFailedUrl] = useState(null);
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl font-display font-semibold text-white', className)}
      style={{ width: size, height: size, backgroundImage: gradientFor(community?.slug || community?.name), fontSize: size * 0.42 }}
    >
      {url && failedUrl !== url ? (
        <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} className="h-full w-full object-cover" />
      ) : (
        (community?.name || '?')[0]?.toUpperCase()
      )}
    </span>
  );
}

/** Page heading with optional eyebrow, description and actions. */
export function PageHeader({ eyebrow, title, description, actions, className, icon: Icon }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
            {Icon && <Icon size={14} />}
            {eyebrow}
          </p>
        )}
        <h1 className="text-3xl font-semibold text-ink sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </motion.header>
  );
}

/** Staggered fade-up list wrapper: <FadeIn index={i}>...</FadeIn> */
export function FadeIn({ children, index = 0, className, as = 'div' }) {
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </Comp>
  );
}

/** Sticky-friendly card section with title. */
export function Section({ title, action, children, className, bodyClassName }) {
  return (
    <section className={cn('card', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="font-sans text-[15px] font-bold tracking-normal text-ink">{title}</h2>
          {action}
        </div>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}
