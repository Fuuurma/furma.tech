import type { Metadata } from 'next';
import { Target, Users, Trophy } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'OneToMany — Furma.tech',
  description: 'OneToMany was a planned goal-tracking social platform — numeric targets, evidence posts, and community validation. Archived; kept for existing links.',
  openGraph: {
    title: 'OneToMany',
    description: 'A planned goal-tracking social platform with community validation. Archived.',
    images: [getOgImageUrl({ title: 'OneToMany', subtitle: 'Goal Tracking', variant: 'product' })],
  },
};

const highlights = [
  { icon: Target, title: 'Numeric Goals', desc: 'Designed for missions with numeric targets — a shared count the group works toward.' },
  { icon: Users, title: 'Community Validation', desc: 'Planned to have members verify progress through evidence posts and community voting.' },
  { icon: Trophy, title: 'Achievement System', desc: 'Meant to track milestones and badges as groups reached their targets.' },
];

export default function OneToManyPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Productivity"
        title="OneToMany"
        description="OneToMany was an attempt at goal-oriented social accountability — missions with numeric targets, evidence posts, and community voting. It was archived before it shipped; the archive below is the design record."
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
