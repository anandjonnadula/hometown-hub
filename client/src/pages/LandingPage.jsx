import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { publicApi, qk } from '@/api';
import { useDocumentTitle } from '@/hooks';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { Hero } from '@/components/landing/Hero';
import { StatsBand } from '@/components/landing/StatsBand';
import { ProblemSolution } from '@/components/landing/ProblemSolution';
import { FeaturesBento } from '@/components/landing/FeaturesBento';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { FeaturedCommunities } from '@/components/landing/FeaturedCommunities';
import { Testimonials } from '@/components/landing/Testimonials';
import { Faq } from '@/components/landing/Faq';
import { FinalCta, LandingFooter } from '@/components/landing/CtaFooter';

export default function LandingPage() {
  useDocumentTitle(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const statsQuery = useQuery({
    queryKey: qk.publicStats,
    queryFn: publicApi.stats,
    staleTime: 5 * 60_000,
  });

  return (
    <div className="min-h-dvh overflow-x-clip bg-bg">
      <a
        href="#main"
        className="sr-only z-[60] rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-bg focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <LandingHeader />
      <main id="main">
        <Hero stats={statsQuery.data} />
        <StatsBand
          stats={statsQuery.data}
          isLoading={statsQuery.isLoading}
          isError={statsQuery.isError}
          onRetry={() => statsQuery.refetch()}
        />
        <ProblemSolution />
        <FeaturesBento />
        <HowItWorks />
        <FeaturedCommunities />
        <Testimonials />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
