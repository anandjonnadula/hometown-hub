import { useState } from 'react';
import { assetUrl, cn, gradientFor, initials } from '@/lib/utils';

const sizes = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-20 w-20 text-2xl',
  '2xl': 'h-28 w-28 text-4xl',
  '3xl': 'h-36 w-36 text-5xl',
};

/** <Avatar user={{ name, avatarUrl, _id }} size="md" ring /> or <Avatar name src /> */
export function Avatar({ user, name, src, size = 'md', ring = false, className }) {
  const displayName = name ?? user?.name ?? '';
  const url = assetUrl(src ?? user?.avatarUrl);
  const [failedUrl, setFailedUrl] = useState(null);
  const showImg = url && failedUrl !== url;
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-bold text-white',
        sizes[size],
        ring && 'ring-[3px] ring-surface',
        className
      )}
      style={showImg ? undefined : { backgroundImage: gradientFor(user?._id || displayName) }}
      title={displayName}
    >
      {showImg ? (
        <img src={url} alt={displayName} loading="lazy" decoding="async" className="h-full w-full object-cover" onError={() => setFailedUrl(url)} />
      ) : (
        <span aria-hidden="true">{initials(displayName)}</span>
      )}
    </span>
  );
}

/** Overlapping avatars: <AvatarStack users={[...]} max={4} total={42} /> */
export function AvatarStack({ users = [], max = 4, total, size = 'sm', className }) {
  const shown = users.slice(0, max);
  const extra = (total ?? users.length) - shown.length;
  return (
    <div className={cn('flex items-center -space-x-2', className)}>
      {shown.map((u) => (
        <Avatar key={u._id || u.name} user={u} size={size} ring />
      ))}
      {extra > 0 && (
        <span
          className={cn(
            'relative inline-flex items-center justify-center rounded-full bg-surface-3 font-semibold text-muted ring-[3px] ring-surface',
            sizes[size]
          )}
        >
          +{extra > 99 ? '99' : extra}
        </span>
      )}
    </div>
  );
}

export default Avatar;
