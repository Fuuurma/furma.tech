import type { Metadata } from 'next';
import { TrendingUp, Zap, BarChart3 } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'FinanceHub — Furma.tech',
  description: 'FinanceHub was a planned market-monitoring dashboard for stocks, crypto, and ETFs — one board for quotes, watchlists, and technical indicators. Archived; kept for existing links.',
  openGraph: {
    title: 'FinanceHub',
    description: 'A planned market-monitoring dashboard for stocks, crypto, and ETFs. Archived.',
    images: [getOgImageUrl({ title: 'FinanceHub', subtitle: 'Market Data', variant: 'product' })],
  },
};

const highlights = [
  { icon: TrendingUp, title: 'Data Providers', desc: 'Planned to gather quotes for stocks, crypto, ETFs, and indices from several market-data sources behind one board.' },
  { icon: Zap, title: 'Streaming Quotes', desc: 'Designed to push prices over a WebSocket feed, with caching between the source and the screen.' },
  { icon: BarChart3, title: 'Technical Analytics', desc: 'Planned to chart the common technical indicators and let a watchlist raise its own alerts.' },
];

export default function FinanceHubPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Finance"
        title="FinanceHub"
        description="FinanceHub was an attempt to bring stocks, crypto, and ETF quotes onto one board with watchlists and technical indicators — it was archived before it shipped."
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
