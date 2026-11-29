import type { Metadata } from 'next';
import { Trophy, Users, TrendingUp } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'PicksTracker — Furma.tech',
  description:
    'PicksTracker was a planned sports-prediction tracker — pick logging, leaderboards against friends, and a win-rate history over a season. Archived; kept for existing links.',
  openGraph: {
    title: 'PicksTracker',
    description: 'A planned sports-prediction tracker with pick history and leaderboards. Archived before it shipped.',
    images: [getOgImageUrl({ title: 'PicksTracker', subtitle: 'Sports Predictions', variant: 'product' })],
  },
};

const highlights = [
  { icon: Trophy, title: 'Pick Tracking', desc: 'Was designed to log predictions across several leagues and show the accuracy behind them.' },
  { icon: Users, title: 'Social Competition', desc: 'Planned to put friends on the same leaderboard, with streaks to follow between them.' },
  { icon: TrendingUp, title: 'Analytics Engine', desc: 'Was meant to read back prediction history, win rate and the sports a person did best in.' },
];

export default function PicksTrackerPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Sports"
        title="PicksTracker"
        description="PicksTracker was an attempt at keeping score on sports predictions — logging picks across leagues, comparing them with friends, and tracking accuracy over a season. It was archived before it shipped."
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
