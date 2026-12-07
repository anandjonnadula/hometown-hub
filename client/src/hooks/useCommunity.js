import { useQuery } from '@tanstack/react-query';
import { communitiesApi, qk } from '@/api';

/**
 * Loads GET /communities/:slug -> { community, membership, permissions, stats, team }.
 * CommunityLayout provides the same object to child routes via useOutletContext().
 */
export function useCommunity(slug) {
  return useQuery({
    queryKey: qk.community(slug),
    queryFn: () => communitiesApi.get(slug),
    enabled: Boolean(slug),
    staleTime: 30_000,
  });
}
