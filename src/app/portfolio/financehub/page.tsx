import type { Metadata } from 'next';
import { TrendingUp, Zap, BarChart3 } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'FinanceHub — Furma.tech',
  description: 'FinanceHub was a planned portfolio-monitoring dashboard — aggregated market data, streaming updates, and technical analytics. Archived; kept for existing links.',
  openGraph: {
    title: 'FinanceHub',
    description: 'A planned portfolio-monitoring dashboard. Archived.',
    images: [getOgImageUrl({ title: 'FinanceHub', subtitle: 'Market Data', variant: 'product' })],
  },
};

const highlights = [
  { icon: TrendingUp, title: 'Data Provider Aggregation', desc: 'Planned to aggregate stocks, crypto, ETFs, and indices from multiple market data sources into a single dashboard.' },
  { icon: Zap, title: 'Real-time Streaming', desc: 'Designed around WebSocket-powered live data with multi-tier caching.' },
  { icon: BarChart3, title: 'Technical Analytics', desc: 'Intended to include technical indicators with custom alerting and portfolio tracking.' },
];

export default function FinanceHubPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Finance"
        title="FinanceHub"
        description="FinanceHub was an attempt to track stocks, crypto, ETFs, and more in one dashboard — planned around aggregated market data, live streaming updates, and technical analytics. It was archived before it shipped; the archive below is the design record."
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
