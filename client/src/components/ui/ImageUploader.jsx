import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useObjectUrls } from '@/hooks';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

export function validateImages(files, { max, current = 0 }) {
  const valid = [];
  for (const f of files) {
    if (!ACCEPT.includes(f.type)) {
      toast.error(`${f.name} isn't a supported image (JPG, PNG, WEBP or GIF).`);
    } else if (f.size > MAX_BYTES) {
      toast.error(`${f.name} is larger than 5 MB.`);
    } else {
      valid.push(f);
    }
  }
  const room = Math.max(0, max - current);
  if (valid.length > room) toast.error(`You can add up to ${max} image${max > 1 ? 's' : ''}.`);
  return valid.slice(0, room);
}

/**
 * Multi-image picker with drag & drop and previews.
 * <ImageUploader files={files} onChange={setFiles} max={4} />
 */
export function ImageUploader({ files = [], onChange, max = 4, className, compact = false }) {
  const inputRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const previews = useObjectUrls(files);

  const add = (list) => {
    const next = validateImages(Array.from(list || []), { max, current: files.length });
    if (next.length) onChange([...files, ...next]);
  };

  return (
    <div className={className}>
      {files.length > 0 && (
        <div className={cn('mb-3 grid gap-2', files.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-4')}>
          {previews.map((src, i) => (
            <div key={src} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface-2">
              <img src={src} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white opacity-90 backdrop-blur transition hover:bg-black/80 focus-visible:opacity-100 sm:[@media(hover:hover)]:opacity-0 sm:group-hover:opacity-100"
                aria-label="Remove image"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      {files.length < max && !compact && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            add(e.dataTransfer.files);
          }}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition',
            drag ? 'border-brand-400 bg-brand-50 dark:bg-brand-500/10' : 'border-line-strong hover:border-brand-300 hover:bg-surface-2'
          )}
        >
          <ImagePlus size={22} className="text-brand-500" />
          <span className="text-sm font-semibold text-ink">Add photos</span>
          <span className="text-xs text-muted">Drag & drop or click. Up to {max}, 5 MB each.</span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT.join(',')}
        multiple={max > 1}
        hidden
        onChange={(e) => {
          add(e.target.files);
          e.target.value = '';
        }}
      />
      {compact && (
        <ImageUploader.Trigger onClick={() => inputRef.current?.click()} disabled={files.length >= max} />
      )}
    </div>
  );
}

ImageUploader.Trigger = function Trigger({ onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-50 disabled:opacity-40 dark:text-teal-300 dark:hover:bg-teal-500/10"
    >
      <ImagePlus size={18} /> Photo
    </button>
  );
};

/**
 * Single image picker for covers/avatars with current image preview.
 * <SingleImagePicker value={file} currentUrl={url} onChange={setFile} onRemove={() => ...} aspect="aspect-[3/1]" rounded="rounded-2xl" label="Cover photo" />
 */
export function SingleImagePicker({ value, currentUrl, onChange, onRemove, aspect = 'aspect-[3/1]', rounded = 'rounded-2xl', label = 'Upload image', className, children }) {
  const inputRef = useRef(null);
  const [preview] = useObjectUrls(value ? [value] : []);
  const src = preview || currentUrl;
  return (
    <div className={cn('group relative overflow-hidden border border-line bg-surface-2', aspect, rounded, className)}>
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        children || (
          <div className="bg-dots flex h-full w-full flex-col items-center justify-center gap-1 text-muted">
            <ImagePlus size={24} className="text-brand-500" />
            <span className="text-sm font-semibold">{label}</span>
          </div>
        )
      )}
      <div
        className={cn(
          'absolute inset-0 flex items-center justify-center gap-2 bg-black/0 opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100 focus-within:opacity-100',
          src ? '[@media(hover:none)]:items-end [@media(hover:none)]:justify-end [@media(hover:none)]:p-2 [@media(hover:none)]:opacity-100' : 'pointer-events-none'
        )}
      >
        <button type="button" onClick={() => inputRef.current?.click()} className="rounded-full bg-white/95 px-3.5 py-1.5 text-sm font-semibold text-stone-900 shadow">
          {src ? 'Change' : 'Upload'}
        </button>
        {src && onRemove && (
          <button
            type="button"
            onClick={() => (value ? onChange(null) : onRemove())}
            className="rounded-full bg-black/70 px-3.5 py-1.5 text-sm font-semibold text-white shadow"
          >
            Remove
          </button>
        )}
      </div>
      {!src && <button type="button" className="absolute inset-0" onClick={() => inputRef.current?.click()} aria-label={label} />}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT.join(',')}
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
