/**
 * Helpers shared by the posts / feed components (local to this area).
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { qk, usersApi } from '@/api';
import { useAuth } from '@/context/AuthContext';

export const POST_MAX = 5000;
export const COMMENT_MAX = 2000;
export const TAGS_MAX = 10;
export const TAG_MAX_LEN = 30;
export const MAX_IMAGES = 4;
export const READ_MORE_AT = 350;
export const MOD_KEY =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '') ? 'Cmd' : 'Ctrl';

/** Removes duplicate entities (by _id) that can appear across pages when new items shift offsets. */
export function uniqueById(list) {
  const seen = new Set();
  const out = [];
  for (const item of list || []) {
    if (!item || !item._id || seen.has(item._id)) continue;
    seen.add(item._id);
    out.push(item);
  }
  return out;
}

/** "Mango, #Festival , mango" -> { tags: ['mango', 'festival'], error } (mirrors the server rules). */
export function parseTags(text) {
  const raw = String(text || '')
    .split(',')
    .map((t) => t.trim().replace(/^#+/, '').trim().toLowerCase())
    .filter(Boolean);
  const tags = [...new Set(raw)];
  let error = '';
  if (tags.length > TAGS_MAX) error = `Use at most ${TAGS_MAX} tags.`;
  else if (tags.some((t) => t.length > TAG_MAX_LEN)) error = `Each tag can be at most ${TAG_MAX_LEN} characters.`;
  return { tags, error };
}

/** Maps server validation errors ([{ field, message }]) to { field: message } using the top-level field name. */
export function fieldErrors(err) {
  const out = {};
  (err?.errors || []).forEach((e) => {
    const key = String(e?.field || '').split('.')[0];
    if (key && !out[key]) out[key] = e.message;
  });
  return out;
}

export function postLink(id) {
  return `${window.location.origin}/posts/${id}`;
}

export function snippet(text, max = 60) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}...` : clean;
}

/** Short "From Guntur · Lives in Bengaluru" hint for an author. */
export function cityHint(user) {
  if (!user) return '';
  const home = user.hometown?.village || user.hometown?.city || user.hometown?.district || '';
  const now = user.currentCity || '';
  if (home && now && home.toLowerCase() !== now.toLowerCase()) return `From ${home} · in ${now}`;
  if (home) return `From ${home}`;
  if (now) return `Lives in ${now}`;
  return '';
}

/** Invalidates every list that can contain posts of this community. */
export function invalidatePostLists(queryClient, community) {
  queryClient.invalidateQueries({ queryKey: ['feed'] });
  if (community?._id) queryClient.invalidateQueries({ queryKey: ['community', community._id] });
  if (community?.slug) queryClient.invalidateQueries({ queryKey: ['community', community.slug] });
  queryClient.invalidateQueries({ queryKey: ['users'] });
}

/**
 * Inserts a freshly created post at the top of the cached feed and community lists
 * (after pinned posts), so it shows instantly before the background refetch.
 */
export function prependPostToCaches(queryClient, post) {
  const communityId = post?.community?._id;
  const insert = (data, { afterPinned }) => {
    if (!data || !Array.isArray(data.pages) || !data.pages.length) return data;
    const first = data.pages[0];
    const items = Array.isArray(first?.items) ? first.items : [];
    if (items.some((i) => i?._id === post._id)) return data;
    let index = 0;
    if (afterPinned) while (index < items.length && items[index]?.isPinned) index += 1;
    const nextItems = [...items.slice(0, index), post, ...items.slice(index)];
    const meta = first.meta ? { ...first.meta, total: (first.meta.total || 0) + 1 } : first.meta;
    return { ...data, pages: [{ ...first, items: nextItems, meta }, ...data.pages.slice(1)] };
  };

  queryClient.getQueriesData({ queryKey: ['feed'] }).forEach(([key, data]) => {
    queryClient.setQueryData(key, insert(data, { afterPinned: false }));
  });
  if (communityId) {
    queryClient.getQueriesData({ queryKey: ['community', communityId, 'posts'] }).forEach(([key, data]) => {
      const params = key[3] || {};
      if (params.type && params.type !== post.type) return;
      queryClient.setQueryData(key, insert(data, { afterPinned: true }));
    });
  }
}

/** Finds a cached copy of a post (from any feed/list) to show instantly while the detail loads. */
export function findCachedPost(queryClient, id) {
  for (const [, data] of queryClient.getQueriesData({})) {
    if (!data || typeof data !== 'object') continue;
    const lists = Array.isArray(data.pages)
      ? data.pages.map((p) => p?.items).filter(Array.isArray)
      : Array.isArray(data.items)
        ? [data.items]
        : [];
    for (const items of lists) {
      const hit = items.find((i) => i?._id === id && i.community && 'likeCount' in i);
      if (hit) return hit;
    }
  }
  return undefined;
}

/**
 * My approved communities (cached, shared with other screens) and a Map of communityId -> myMembership.
 * Used to work out who can comment / moderate on cross-community feeds.
 */
export function useMyMemberships() {
  const { user, isPlatformAdmin } = useAuth();
  const query = useQuery({
    queryKey: qk.myCommunities('approved'),
    queryFn: () => usersApi.myCommunities('approved'),
    enabled: Boolean(user),
    staleTime: 60_000,
  });
  const communities = useMemo(() => (Array.isArray(query.data) ? query.data : []), [query.data]);
  const map = useMemo(() => new Map(communities.map((c) => [c._id, c.myMembership])), [communities]);
  const canModerateIn = (communityId) =>
    isPlatformAdmin || ['admin', 'moderator'].includes(map.get(communityId)?.role);
  const isMemberOf = (communityId) => isPlatformAdmin || map.get(communityId)?.status === 'approved';
  return { ...query, communities, map, canModerateIn, isMemberOf };
}
