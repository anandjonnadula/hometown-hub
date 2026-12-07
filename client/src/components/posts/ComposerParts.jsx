import { useCallback, useEffect, useId, useLayoutEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Hash, ImagePlus, Tag, X } from 'lucide-react';
import { publicApi, qk } from '@/api';
import { validateImages } from '@/components/ui';
import { useObjectUrls } from '@/hooks';
import { cn } from '@/lib/utils';
import { MAX_IMAGES } from './postHelpers';

/** Post categories (active, sorted by name). */
export function usePostCategories(enabled = true) {
  return useQuery({
    queryKey: qk.categories('post'),
    queryFn: () => publicApi.categories('post'),
    enabled,
    staleTime: 10 * 60_000,
  });
}

/** Grows a textarea with its content between minRows and a max pixel height. */
export function useAutoGrow(ref, value, { max = 420 } = {}) {
  const resize = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, max);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
  }, [ref, max]);
  useLayoutEffect(resize, [value, resize]);
  useEffect(() => {
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [resize]);
  return resize;
}

/** Circular character counter that appears as you approach the limit. */
export function CharRing({ length, max, showFrom = 0.8 }) {
  const ratio = Math.min(length / max, 1);
  const remaining = max - length;
  if (length < max * showFrom) return null;
  const r = 9;
  const c = 2 * Math.PI * r;
  const tone = remaining < 0 ? 'text-rose-500' : remaining <= max * 0.05 ? 'text-amber-500' : 'text-brand-500';
  return (
    <span className="inline-flex items-center gap-1.5" aria-live="polite">
      <svg width="24" height="24" viewBox="0 0 24 24" className="-rotate-90" aria-hidden="true">
        <circle cx="12" cy="12" r={r} fill="none" strokeWidth="2.5" className="stroke-surface-3" />
        <circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          className={cn('transition-[stroke-dashoffset] duration-200', tone)}
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
        />
      </svg>
      <span className={cn('text-xs font-semibold tabular-nums', remaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted')}>
        {remaining < 0 ? `${remaining}` : `${remaining} left`}
      </span>
    </span>
  );
}

/** Small pill select for the post category. */
export function CategorySelect({ value, onChange, categories = [], error, disabled, className }) {
  const id = useId();
  const options = [...categories];
  if (value && !options.some((c) => c.name === value)) options.push({ _id: `current-${value}`, name: value });
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className="sr-only">
        Category
      </label>
      <div className="relative">
        <Tag size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            'h-10 w-full appearance-none rounded-xl border bg-surface pl-9 pr-9 text-sm font-medium text-ink outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15',
            error ? 'border-rose-400' : 'border-line-strong hover:border-ink/25',
            !value && 'text-muted'
          )}
        >
          <option value="">No category</option>
          {options.map((c) => (
            <option key={c._id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-subtle" />
      </div>
      {error && (
        <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Comma separated tags input with live chip preview. */
export function TagsInput({ value, onChange, tags = [], error, disabled, className, onKeyDown }) {
  const id = useId();
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className="sr-only">
        Tags, separated by commas
      </label>
      <div className="relative">
        <Hash size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
        <input
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Tags, comma separated"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            'h-10 w-full rounded-xl border bg-surface pl-9 pr-3 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15',
            error ? 'border-rose-400' : 'border-line-strong hover:border-ink/25'
          )}
        />
      </div>
      {error ? (
        <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      ) : tags.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <span key={t} className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              #{t}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Previews for selected photo Files with animated remove buttons. */
export function ImagePreviews({ files, onRemove, disabled }) {
  const urls = useObjectUrls(files);
  if (!files.length) return null;
  return (
    <div className={cn('grid gap-2', files.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4')}>
      <AnimatePresence initial={false}>
        {urls.map((src, i) => (
          <motion.div
            key={src}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.18 }}
            className={cn(
              'group relative overflow-hidden rounded-xl border border-line bg-surface-2',
              files.length === 1 ? 'aspect-[16/9]' : 'aspect-square'
            )}
          >
            <img src={src} alt={`Selected photo ${i + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(i)}
              className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80 disabled:opacity-50 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10"
              aria-label={`Remove photo ${i + 1}`}
            >
              <X size={15} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** "Photo" button + hidden input. Calls onAdd(validFiles). */
export function PhotoButton({ count, onAdd, disabled, className }) {
  const inputRef = useRef(null);
  const full = count >= MAX_IMAGES;
  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || full}
        className={cn(
          'inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-teal-700 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-teal-300 dark:hover:bg-teal-500/10',
          className
        )}
        title={full ? `Up to ${MAX_IMAGES} photos` : 'Add photos'}
      >
        <ImagePlus size={18} />
        <span>Photo</span>
        {count > 0 && <span className="text-xs font-bold tabular-nums text-teal-600/80 dark:text-teal-300/80">{count}/{MAX_IMAGES}</span>}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        hidden
        onChange={(e) => {
          const picked = validateImages(Array.from(e.target.files || []), { max: MAX_IMAGES, current: count });
          if (picked.length) onAdd(picked);
          e.target.value = '';
        }}
      />
    </>
  );
}
