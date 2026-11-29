import type { Metadata } from 'next';
import { TrendingUp, Zap, BarChart3 } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'FinanceHub — Furma.tech',
  description:
    'FinanceHub was a planned portfolio-monitoring dashboard for stocks, crypto and ETFs — market data, quotes, technical indicators and alerts in one place. Archived; kept for existing links.',
  openGraph: {
    title: 'FinanceHub',
    description: 'A planned portfolio-monitoring dashboard for stocks, crypto and ETFs. Archived before it shipped.',
    images: [getOgImageUrl({ title: 'FinanceHub', subtitle: 'Market Data', variant: 'product' })],
  },
};

const highlights = [
  { icon: TrendingUp, title: 'Data Providers', desc: 'Planned to aggregate stocks, crypto, ETFs and indices from several market-data sources into one dashboard.' },
  { icon: Zap, title: 'Real-time Streaming', desc: 'Designed around WebSocket feeds with multi-tier caching, so quotes would arrive without a refresh.' },
  { icon: BarChart3, title: 'Technical Analytics', desc: 'Was meant to chart price with a set of technical indicators, custom alerts and portfolio tracking.' },
];

export default function FinanceHubPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Finance"
        title="FinanceHub"
        description="FinanceHub was an attempt to put stocks, crypto and ETFs on one dashboard — market data from several providers, live quotes, technical indicators and alerts. It was archived before it shipped."
        status={{ label: 'Archived', variant: 'archived' }}
        projectId="financehub"
      >
        <ProjectArchiveNotice />
      </ProjectHero>
      <ProjectSection>
        <ProjectFeatures
          label="Archive"
          title="What it was"
          description="The feature set as it stood when the project was last active."
          features={highlights}
          columns={3}
        />
      </ProjectSection>
    </ProjectLayout>
  );
}
