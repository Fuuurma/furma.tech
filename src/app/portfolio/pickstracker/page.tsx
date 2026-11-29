import type { Metadata } from 'next';
import { Trophy, Users, TrendingUp } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'PicksTracker — Furma.tech',
  description: 'PicksTracker was a planned sports-prediction tracker — picks, social competition, and accuracy analytics. Archived; kept for existing links.',
  openGraph: {
    title: 'PicksTracker',
    description: 'A planned sports-prediction tracker with social competition. Archived.',
    images: [getOgImageUrl({ title: 'PicksTracker', subtitle: 'Sports Predictions', variant: 'product' })],
  },
};

const highlights = [
  { icon: Trophy, title: 'Pick Tracking', desc: 'Designed to track predictions across multiple sports with an accuracy dashboard.' },
  { icon: Users, title: 'Social Competition', desc: 'Planned competition with friends on prediction accuracy — leaderboards and streaks.' },
  { icon: TrendingUp, title: 'Analytics Engine', desc: 'Intended to provide detailed stats on prediction history, win rate, and performance by sport.' },
];

export default function PicksTrackerPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Sports"
        title="PicksTracker"
        description="PicksTracker was an attempt at social sports prediction — tracking picks across leagues, competing with friends, and reviewing accuracy over time. It was archived before it shipped; the archive below is the design record."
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
