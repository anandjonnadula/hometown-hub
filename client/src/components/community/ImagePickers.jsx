import { useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useObjectUrls } from '@/hooks';
import { validateImages } from '@/components/ui';
import { cn } from '@/lib/utils';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

/**
 * Wide cover picker with drag & drop and always-visible controls (works on touch devices).
 * <CoverPicker value={file} currentUrl={url} onChange={setFile} onRemove={() => ...} />
 */
export function CoverPicker({ value, currentUrl, onChange, onRemove, aspect = 'aspect-[16/7]', label = 'Upload a cover photo', className, children }) {
  const inputRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [preview] = useObjectUrls(value ? [value] : []);
  const src = preview || currentUrl || '';
  const pick = () => inputRef.current?.click();
  const accept = (list) => {
    const [file] = validateImages(Array.from(list || []), { max: 1 });
    if (file) onChange(file);
  };

  return (
    <div className={className}>
      <div
        className={cn(
          'group relative overflow-hidden rounded-2xl border-2 transition',
          aspect,
          src ? 'border-transparent' : 'border-dashed',
          drag ? 'border-brand-400 bg-brand-50 dark:bg-brand-500/10' : src ? '' : 'border-line-strong bg-surface-2 hover:border-brand-300'
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          accept(e.dataTransfer.files);
        }}
      >
        {src ? (
          <img src={src} alt="Cover preview" className="h-full w-full object-cover" />
        ) : (
          children || (
            <button type="button" onClick={pick} className="bg-dots flex h-full w-full flex-col items-center justify-center gap-1.5 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface text-brand-500 shadow-(--shadow-soft)">
                <ImagePlus size={22} />
              </span>
              <span className="text-sm font-semibold text-ink">{label}</span>
              <span className="text-xs text-muted">Drag and drop, or tap to browse</span>
            </button>
          )
        )}
        {src && (
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button
              type="button"
              onClick={pick}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/95 px-4 text-sm font-semibold text-stone-900 shadow-lg backdrop-blur transition hover:bg-white"
            >
              <RefreshCw size={15} /> Change
            </button>
            {(value || onRemove) && (
              <button
                type="button"
                onClick={() => (value ? onChange(null) : onRemove?.())}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white shadow-lg backdrop-blur transition hover:bg-black/80"
                aria-label="Remove cover photo"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          accept(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/**
 * Round avatar picker with an always-visible camera button.
 * <AvatarPicker value={file} currentUrl={url} name="Ravi" onChange={setFile} />
 */
export function AvatarPicker({ value, currentUrl, fallback, onChange, size = 'h-32 w-32', className }) {
  const inputRef = useRef(null);
  const [preview] = useObjectUrls(value ? [value] : []);
  const src = preview || currentUrl || '';
  const pick = () => inputRef.current?.click();
  return (
    <div className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={pick}
        className={cn('relative block overflow-hidden rounded-full ring-4 ring-surface shadow-(--shadow-lift) transition hover:brightness-95', size)}
        aria-label={src ? 'Change profile photo' : 'Upload profile photo'}
      >
        {src ? <img src={src} alt="Profile preview" className="h-full w-full object-cover" /> : fallback}
      </button>
      <button
        type="button"
        onClick={pick}
        className="bg-brand-gradient absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full text-white shadow-(--shadow-glow) ring-4 ring-surface transition active:scale-95"
        aria-label="Choose a photo"
      >
        <Camera size={17} />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const [file] = validateImages(Array.from(e.target.files || []), { max: 1 });
          if (file) onChange(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
