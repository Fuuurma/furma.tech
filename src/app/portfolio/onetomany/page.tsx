import type { Metadata } from 'next';
import { Target, Users, Trophy } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'OneToMany — Furma.tech',
  description:
    'OneToMany was a planned goal-tracking social app — group missions with numeric targets, evidence posts, and community voting to confirm progress. Archived; kept for existing links.',
  openGraph: {
    title: 'OneToMany',
    description: 'A planned goal-tracking social app with numeric targets and community validation. Archived before it shipped.',
    images: [getOgImageUrl({ title: 'OneToMany', subtitle: 'Goal Tracking', variant: 'product' })],
  },
};

const highlights = [
  { icon: Target, title: 'Numeric Goals', desc: 'Was designed around a mission with a countable target, so progress could be measured rather than described.' },
  { icon: Users, title: 'Community Validation', desc: 'Planned to have members post evidence and vote on whether a target had been reached.' },
  { icon: Trophy, title: 'Achievement System', desc: 'Was meant to mark milestones with badges once a group reached its target.' },
];

export default function OneToManyPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Productivity"
        title="OneToMany"
        description="OneToMany was an attempt at goal tracking that leaned on a group — missions with numeric targets, progress posted as evidence, and community voting to confirm what had been done. It was archived before it shipped."
        status={{ label: 'Archived', variant: 'archived' }}
        projectId="onetomany"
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
