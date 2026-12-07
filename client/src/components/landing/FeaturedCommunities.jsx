import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, Compass, Flame } from 'lucide-react';
import { communitiesApi, qk } from '@/api';
import { CommunityCard } from '@/components/community/CommunityCard';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { Reveal, SectionHeading } from './primitives';

const PARAMS = { sort: 'popular', limit: 6 };

function CardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <Skeleton className="aspect-[16/7] w-full rounded-none" />
      <div className="space-y-3 p-5">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-3.5 w-full" />
        <div className="flex items-center justify-between pt-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function FeaturedCommunities() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: qk.communities(PARAMS),
    queryFn: () => communitiesApi.list(PARAMS),
    staleTime: 60_000,
  });
  const items = data?.items ?? [];

  return (
    <section id="communities" className="relative scroll-mt-20 px-4 py-24 sm:px-6 sm:py-28 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col items-center gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            align="left"
            className="mx-auto text-center md:mx-0 md:text-left"
            eyebrow="Popular right now"
            icon={Flame}
            title={
              <>
                Communities <span className="text-gradient">buzzing with life</span>
              </>
            }
            lead="Real towns, real neighbours. Peek inside and join the ones that feel like home."
          />
          <Reveal delay={0.1} className="shrink-0">
            <Button variant="outline" to="/explore" rightIcon={ArrowRight}>
              Explore all
            </Button>
          </Reveal>
        </div>

        <div className="mt-12">
          {isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : isError ? (
            <div className="card">
              <ErrorState error={error} onRetry={refetch} title="Couldn't load communities" />
            </div>
          ) : items.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Building2}
                title="Your hometown could be first"
                description="No communities are live yet. Sign up and request one for your village, town or city."
                action={
                  <Button to="/register" rightIcon={ArrowRight}>
                    Start your hometown
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((c, i) => (
                <Reveal key={c._id} delay={(i % 3) * 0.08} className="h-full">
                  <CommunityCard community={c} />
                </Reveal>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <Reveal className="mt-10 flex justify-center">
            <Button variant="soft" to="/explore" leftIcon={Compass}>
              Find your hometown
            </Button>
          </Reveal>
        )}
      </div>
    </section>
  );
}
