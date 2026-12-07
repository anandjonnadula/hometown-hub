import { useInfiniteQuery } from '@tanstack/react-query';
import { communitiesApi, qk } from '@/api';
import { nextPageParam } from '@/hooks';

export const REQUEST_PAGE_SIZE = 20;
export const MEMBER_PAGE_SIZE = 20;

/**
 * Removes an item (by _id) from every infinite list under `prefix`, decrementing meta.total.
 * Returns a snapshot for rollback with restoreCaches().
 */
export function removeFromInfiniteLists(queryClient, prefix, id) {
  const snapshot = queryClient.getQueriesData({ queryKey: prefix });
  snapshot.forEach(([key, data]) => {
    if (!data?.pages) return;
    let removed = false;
    const pages = data.pages.map((p) => {
      if (!Array.isArray(p?.items)) return p;
      const items = p.items.filter((i) => i?._id !== id);
      if (items.length === p.items.length) return p;
      removed = true;
      return { ...p, items };
    });
    if (!removed) return;
    const fixed = pages.map((p) => (p?.meta ? { ...p, meta: { ...p.meta, total: Math.max(0, (p.meta.total || 0) - 1) } } : p));
    queryClient.setQueryData(key, { ...data, pages: fixed });
  });
  return snapshot;
}

/** Pending join requests (shared by the tab badge and the Requests panel). */
export function usePendingRequests(communityId, enabled = true) {
  const params = { status: 'pending' };
  return useInfiniteQuery({
    queryKey: qk.members(communityId, params),
    queryFn: ({ pageParam }) => communitiesApi.members(communityId, { ...params, page: pageParam, limit: REQUEST_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(communityId) && enabled,
  });
}

/** Community reports by status (shared by the tab badge and the Reports panel). */
export function useCommunityReports(communityId, status = 'open', enabled = true) {
  const params = { status };
  return useInfiniteQuery({
    queryKey: qk.communityReports(communityId, params),
    queryFn: ({ pageParam }) => communitiesApi.reports(communityId, { ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled: Boolean(communityId) && enabled,
  });
}

export const totalOf = (infiniteData) => infiniteData?.pages?.[0]?.meta?.total ?? 0;

/** Refreshes community-level data after a moderation change (counts, team, lists). */
export function refreshCommunity(queryClient, community) {
  queryClient.invalidateQueries({ queryKey: qk.community(community.slug) });
  queryClient.invalidateQueries({ queryKey: ['community', community._id, 'members'] });
  queryClient.invalidateQueries({ queryKey: ['communities'] });
}
