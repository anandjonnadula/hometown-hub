import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import { useDebounce } from '@/hooks';

/**
 * URL-backed page state (tab, page, search, filters) so refresh / back keeps the admin's place.
 * `defaults` values are omitted from the URL. update(patch) merges in one navigation.
 */
export function useUrlParams(defaults, allowed = {}) {
  const [params, setParams] = useSearchParams();
  const key = JSON.stringify(defaults);
  const allowedKey = JSON.stringify(allowed);
  const state = useMemo(() => {
    const base = JSON.parse(key);
    const whitelist = JSON.parse(allowedKey);
    const out = {};
    Object.keys(base).forEach((k) => {
      const raw = params.get(k);
      if (raw === null) out[k] = base[k];
      else if (whitelist[k] && !whitelist[k].includes(raw)) out[k] = base[k]; // ignore hand-edited junk
      else if (typeof base[k] === 'number') {
        const n = parseInt(raw, 10);
        out[k] = Number.isFinite(n) && n > 0 ? n : base[k];
      } else out[k] = raw;
    });
    return out;
  }, [params, key, allowedKey]);

  const update = useCallback(
    (patch) => {
      const base = JSON.parse(key);
      const next = new URLSearchParams(params);
      Object.entries(patch).forEach(([k, v]) => {
        if (v === undefined || v === null || v === '' || v === base[k]) next.delete(k);
        else next.set(k, String(v));
      });
      if (next.toString() !== params.toString()) setParams(next, { replace: true });
    },
    [params, setParams, key]
  );

  return [state, update];
}

/**
 * Search box state synced (debounced) into the URL param `q`.
 * Only pushes when the debounced text itself changes, so clearing filters elsewhere never
 * gets overwritten by a stale debounced value.
 */
export function useDebouncedSearch(urlValue, update, delay = 350) {
  const [search, setSearch] = useState(urlValue);
  const debounced = useDebounce(search.trim(), delay);
  const last = useRef(debounced);
  useEffect(() => {
    if (last.current === debounced) return;
    last.current = debounced;
    if (debounced !== urlValue) update({ q: debounced, page: 1 });
  }, [debounced, urlValue, update]);
  return [search, setSearch];
}

/** Maps server validation errors ([{ field, message }]) to a { field: message } object. */
export function fieldErrorsFrom(err) {
  const out = {};
  (err?.errors || []).forEach((e) => {
    if (e?.field && !out[e.field]) out[e.field] = e.message;
  });
  return out;
}

/* ------------------------------ Chart theme ------------------------------ */
/*
 * Categorical palettes validated (lightness band, chroma, CVD + normal-vision separation)
 * against the light (#ffffff) and dark (#171412) surfaces. Fixed order, never cycled:
 * a category past slot 7 folds into "Other" (neutral).
 */
const LIGHT = {
  series: ['#f05f2a', '#029e8f', '#c98a04', '#7c3aed', '#db2777', '#0284c7', '#65a30d'],
  other: '#a8998d',
  grid: '#eee7de',
  axis: '#9a8b80',
  surface: '#ffffff',
  cursor: '#d8ccbe',
};
const DARK = {
  series: ['#f26a3a', '#06b09d', '#c98a04', '#8b5cf6', '#ec4899', '#0ea5e9', '#65a30d'],
  other: '#6f6359',
  grid: '#2a2521',
  axis: '#7f7369',
  surface: '#171412',
  cursor: '#3d3631',
};

export function useChartTheme() {
  const { resolved } = useTheme();
  return resolved === 'dark' ? DARK : LIGHT;
}

/* ------------------------------- Meta maps ------------------------------- */
export const COMMUNITY_STATUS = {
  pending: { label: 'Pending', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'rose' },
};

export const REASON_META = {
  spam: { label: 'Spam', tone: 'amber' },
  harassment: { label: 'Harassment', tone: 'rose' },
  hate_speech: { label: 'Hate speech', tone: 'rose' },
  misinformation: { label: 'Misinformation', tone: 'violet' },
  inappropriate: { label: 'Inappropriate', tone: 'brand' },
  impersonation: { label: 'Impersonation', tone: 'sky' },
  other: { label: 'Other', tone: 'neutral' },
};

export const REPORT_STATUS = {
  open: { label: 'Open', tone: 'amber' },
  resolved: { label: 'Resolved', tone: 'green' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
};

/** Patches every cached admin list page under `prefix`: drop the row from lists matching `shouldRemove(params)`, patch it elsewhere. */
export function optimisticListUpdate(queryClient, prefix, id, { shouldRemove, patch }) {
  const snapshot = queryClient.getQueriesData({ queryKey: prefix });
  snapshot.forEach(([key, data]) => {
    if (!data || !Array.isArray(data.items)) return;
    if (!data.items.some((i) => i?._id === id)) return;
    const params = key[2] || {};
    if (shouldRemove?.(params)) {
      queryClient.setQueryData(key, {
        ...data,
        items: data.items.filter((i) => i?._id !== id),
        meta: data.meta ? { ...data.meta, total: Math.max(0, (data.meta.total || 1) - 1) } : data.meta,
      });
    } else if (patch) {
      queryClient.setQueryData(key, { ...data, items: data.items.map((i) => (i?._id === id ? { ...i, ...patch(i) } : i)) });
    }
  });
  return snapshot;
}
