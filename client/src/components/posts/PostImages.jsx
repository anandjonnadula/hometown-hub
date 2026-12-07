import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react';
import { assetUrl, cn } from '@/lib/utils';

function Tile({ src, index, total, onOpen, className, eager }) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (!failed) onOpen(index);
      }}
      className={cn('group/tile relative block min-h-0 overflow-hidden bg-surface-2 focus-visible:z-10', className)}
      aria-label={total > 1 ? `Open photo ${index + 1} of ${total}` : 'Open photo'}
    >
      {failed ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-subtle">
          <ImageOff size={22} />
          <span className="text-xs font-medium">Photo unavailable</span>
        </span>
      ) : (
        <img
          src={src}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover/tile:scale-[1.03]"
        />
      )}
      <span className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-300 group-hover/tile:bg-black/[0.06]" />
    </button>
  );
}

/**
 * Responsive photo grid for 1-4 images with a full-screen lightbox.
 * 1 = wide, 2 = side by side, 3 = one large + two stacked, 4 = 2x2.
 */
export function PostImages({ images, className, eager = false }) {
  const list = (Array.isArray(images) ? images : []).filter((u) => typeof u === 'string' && u).slice(0, 4).map(assetUrl);
  const [openAt, setOpenAt] = useState(null);
  if (!list.length) return null;
  const n = list.length;

  const grid = {
    1: 'grid-cols-1',
    2: 'grid-cols-2 aspect-[16/10]',
    3: 'grid-cols-2 grid-rows-2 aspect-[4/3]',
    4: 'grid-cols-2 grid-rows-2 aspect-[4/3]',
  }[n];

  return (
    <>
      <div className={cn('grid gap-1 overflow-hidden rounded-2xl border border-line', grid, className)}>
        {list.map((src, i) => (
          <Tile
            key={`${src}-${i}`}
            src={src}
            index={i}
            total={n}
            eager={eager && i === 0}
            onOpen={setOpenAt}
            className={cn(n === 1 && 'aspect-[16/10] sm:aspect-[16/9]', n === 3 && i === 0 && 'row-span-2')}
          />
        ))}
      </div>
      <Lightbox images={list} index={openAt} onIndex={setOpenAt} onClose={() => setOpenAt(null)} />
    </>
  );
}

/** Full-screen image viewer: arrow keys, swipe, Esc to close. */
export function Lightbox({ images, index, onIndex, onClose }) {
  const open = index !== null && index !== undefined;
  const [direction, setDirection] = useState(0);
  const closeRef = useRef(null);
  const total = images.length;

  const go = useCallback(
    (delta) => {
      if (total < 2 || index === null || index === undefined) return;
      setDirection(delta);
      onIndex((index + delta + total) % total);
    },
    [index, total, onIndex]
  );

  const goRef = useRef(go);
  goRef.current = go;
  const closeFnRef = useRef(onClose);
  closeFnRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => closeRef.current?.focus(), 30);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeFnRef.current?.();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goRef.current(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goRef.current(-1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') previouslyFocused.focus({ preventScroll: true });
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          className="fixed inset-0 z-[120] flex flex-col bg-black/92 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget || e.target.dataset?.backdrop) onClose();
          }}
        >
          <div className="flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] text-white">
            <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold tabular-nums">
              {total > 1 ? `${index + 1} / ${total}` : 'Photo'}
            </span>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
              aria-label="Close photo viewer"
            >
              <X size={22} />
            </button>
          </div>

          <div className="relative flex-1 overflow-hidden" data-backdrop="true">
            <AnimatePresence initial={false} custom={direction}>
              <motion.img
                key={index}
                src={images[index]}
                alt={total > 1 ? `Photo ${index + 1} of ${total}` : 'Photo'}
                custom={direction}
                variants={{
                  enter: (d) => ({ x: d === 0 ? 0 : d > 0 ? 80 : -80, opacity: 0, scale: d === 0 ? 0.96 : 1 }),
                  center: { x: 0, opacity: 1, scale: 1 },
                  exit: (d) => ({ x: d > 0 ? -80 : d < 0 ? 80 : 0, opacity: 0 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                drag={total > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.6}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -70 || info.velocity.x < -500) go(1);
                  else if (info.offset.x > 70 || info.velocity.x > 500) go(-1);
                }}
                draggable={false}
                className="absolute inset-0 m-auto max-h-full max-w-full select-none object-contain px-2 sm:px-16"
              />
            </AnimatePresence>

            {total > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/25 sm:left-4"
                  aria-label="Previous photo"
                >
                  <ChevronLeft size={26} />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/25 sm:right-4"
                  aria-label="Next photo"
                >
                  <ChevronRight size={26} />
                </button>
              </>
            )}
          </div>

          {total > 1 && (
            <div className="flex justify-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              {images.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => {
                    setDirection(i > index ? 1 : -1);
                    onIndex(i);
                  }}
                  className={cn(
                    'h-12 w-12 overflow-hidden rounded-lg border-2 transition sm:h-14 sm:w-14',
                    i === index ? 'border-white opacity-100' : 'border-transparent opacity-50 hover:opacity-80'
                  )}
                  aria-label={`Show photo ${i + 1}`}
                  aria-current={i === index || undefined}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" draggable={false} />
                </button>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default PostImages;
