/**
 * Helpers to patch an entity everywhere it is cached (single queries, paginated
 * { items, meta } pages, and useInfiniteQuery { pages: [{ items, meta }] }).
 */

function patchValue(value, id, updater) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      if (item && item._id === id) {
        changed = true;
        return { ...item, ...updater(item) };
      }
      return item;
    });
    return changed ? next : value;
  }
  if (value._id === id) return { ...value, ...updater(value) };
  if (Array.isArray(value.pages)) {
    const pages = value.pages.map((p) => patchValue(p, id, updater));
    return pages.some((p, i) => p !== value.pages[i]) ? { ...value, pages } : value;
  }
  if (Array.isArray(value.items)) {
    const items = patchValue(value.items, id, updater);
    return items !== value.items ? { ...value, items } : value;
  }
  return value;
}

/**
 * Applies `updater(entity) => partial` to every cached copy of the entity with this _id.
 * Returns a snapshot of only the queries it changed (for restoreCaches).
 */
export function patchEntityInCaches(queryClient, id, updater) {
  const changed = [];
  queryClient.getQueriesData({}).forEach(([key, data]) => {
    const next = patchValue(data, id, updater);
    if (next !== data) {
      changed.push([key, data]);
      queryClient.setQueryData(key, next);
    }
  });
  return changed;
}

/** Restores a snapshot returned by patchEntityInCaches (for optimistic rollback). */
export function restoreCaches(queryClient, snapshot) {
  snapshot?.forEach(([key, data]) => queryClient.setQueryData(key, data));
}

/** Removes an entity (e.g. a deleted post) from every cached list. */
export function removeEntityFromCaches(queryClient, id) {
  const has = (list) => Array.isArray(list) && list.some((i) => i?._id === id);
  queryClient.getQueriesData({}).forEach(([key, data]) => {
    if (!data || typeof data !== 'object') return;
    if (Array.isArray(data.pages)) {
      if (!data.pages.some((p) => has(p?.items))) return;
      const pages = data.pages.map((p) =>
        has(p?.items) ? { ...p, items: p.items.filter((i) => i?._id !== id), meta: p.meta ? { ...p.meta, total: Math.max(0, (p.meta.total || 1) - 1) } : p.meta } : p
      );
      queryClient.setQueryData(key, { ...data, pages });
    } else if (Array.isArray(data.items)) {
      if (!has(data.items)) return;
      queryClient.setQueryData(key, { ...data, items: data.items.filter((i) => i?._id !== id) });
    } else if (Array.isArray(data)) {
      if (data.some((i) => i?._id === id)) queryClient.setQueryData(key, data.filter((i) => i?._id !== id));
    }
  });
}
