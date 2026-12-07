import { useId, useState } from 'react';
import { assetUrl, cn, gradientFor, hashString } from '@/lib/utils';

/**
 * Event cover image, or a generated festive pattern (seeded by the community slug / title)
 * when there is no image or it fails to load. The parent controls the aspect ratio.
 */
export function EventCover({ event, src, className, overlay = false, eager = false, children }) {
  const url = assetUrl(src ?? event?.coverImageUrl);
  const [failedUrl, setFailedUrl] = useState(null);
  const rawId = useId();
  const patternId = `ev-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const seed = event?.community?.slug || event?.title || event?._id || 'event';
  const angle = hashString(`${seed}-${event?.title || ''}`) % 90;
  const showImg = url && failedUrl !== url;

  return (
    <div className={cn('relative overflow-hidden bg-surface-2', className)}>
      {showImg ? (
        <img
          src={url}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={eager ? 'high' : undefined}
          onError={() => setFailedUrl(url)}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div className="absolute inset-0" style={{ backgroundImage: gradientFor(seed) }} aria-hidden="true">
          <svg className="absolute inset-0 h-full w-full opacity-20">
            <defs>
              <pattern id={patternId} width="44" height="44" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
                <circle cx="22" cy="22" r="9" fill="none" stroke="white" strokeWidth="1.2" />
                <circle cx="22" cy="22" r="2.4" fill="white" />
                <path d="M22 4 V10 M22 34 V40 M4 22 H10 M34 22 H40" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </svg>
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
          <div className="absolute -bottom-12 left-1/4 h-36 w-36 rounded-full bg-black/10 blur-2xl" />
        </div>
      )}
      {overlay && <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-black/5" />}
      {children}
    </div>
  );
}

export default EventCover;
