import type { Metadata } from 'next';
import { Trophy, Users, TrendingUp } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'PicksTracker — Furma.tech',
  description: 'PicksTracker was a planned sports-prediction log — a record of picks kept against friends who picked the same games. Archived; kept for existing links.',
  openGraph: {
    title: 'PicksTracker',
    description: 'A planned sports-prediction log with shared picks and a running record. Archived.',
    images: [getOgImageUrl({ title: 'PicksTracker', subtitle: 'Sports Predictions', variant: 'product' })],
  },
};

const highlights = [
  { icon: Trophy, title: 'Pick Tracking', desc: 'Planned to keep a record of picks across leagues, with a dashboard showing how they had gone.' },
  { icon: Users, title: 'Social Competition', desc: 'Designed for a group of friends to compare accuracy and keep a standing board between them.' },
  { icon: TrendingUp, title: 'Analytics Engine', desc: 'Planned to summarise a long prediction history: win rate, streaks, and the league a member did best in.' },
];

export default function PicksTrackerPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Sports"
        title="PicksTracker"
        description="PicksTracker was an attempt to keep a record of sports picks and let friends compare their accuracy on the same games — it was archived before it shipped."
        status={{ label: 'Archived', variant: 'archived' }}
        projectId="pickstracker"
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
