import { useEffect, useRef, useState } from 'react';

/** Debounces a value. */
export function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** Sets document.title as "<title> · Hometown Hub". */
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Hometown Hub` : 'Hometown Hub - Stay close to home';
  }, [title]);
}

/**
 * Returns a ref to attach to a sentinel element; calls onVisible when it scrolls into view.
 * Returns a callback ref: <div ref={sentinel} />.
 * Use with useInfiniteQuery:
 *   useInfiniteSentinel(() => fetchNextPage(), hasNextPage && !isFetchingNextPage && !isFetchNextPageError)
 */
export function useInfiniteSentinel(onVisible, enabled = true) {
  const [el, setEl] = useState(null);
  const cb = useRef(onVisible);
  cb.current = onVisible;

  // Re-created whenever `enabled` flips. Pass enabled = hasNextPage && !isFetchingNextPage && !isFetchNextPageError
  // so that after each page loads the observer re-checks visibility immediately (keeps filling tall screens)
  // and a failing request does not loop.
  useEffect(() => {
    if (!el || !enabled) return undefined;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && cb.current(), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [el, enabled]);

  return setEl;
}

/** Object URLs for File previews, revoked automatically. */
export function useObjectUrls(files) {
  const cache = useRef(new Map());
  const list = files || [];
  const urls = list.map((f) => {
    if (!(f instanceof Blob)) return f;
    let url = cache.current.get(f);
    if (!url) {
      url = URL.createObjectURL(f);
      cache.current.set(f, url);
    }
    return url;
  });
  useEffect(() => {
    const present = new Set(list);
    for (const [file, url] of cache.current) {
      if (!present.has(file)) {
        URL.revokeObjectURL(url);
        cache.current.delete(file);
      }
    }
  });
  // Revoke whatever is left when the component unmounts. Deferred one tick because
  // StrictMode (dev) runs this cleanup and then mounts again straight away with the
  // same refs: if we were remounted by then, the URLs are still on screen, so keep them.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const map = cache.current;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        if (mounted.current) return;
        for (const url of map.values()) URL.revokeObjectURL(url);
        map.clear();
      }, 0);
    };
  }, []);
  return urls;
}

/** True when the media query matches. */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    mq.addEventListener('change', onChange);
    setMatches(mq.matches);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** Flattens useInfiniteQuery pages of { items, meta } into one array. */
export function flattenPages(data) {
  return data?.pages?.flatMap((p) => p.items) ?? [];
}

/** getNextPageParam for { items, meta } pages. */
export const nextPageParam = (lastPage) => (lastPage?.meta?.hasMore ? lastPage.meta.page + 1 : undefined);
