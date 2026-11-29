import type { Metadata } from 'next';
import { Target, Users, Trophy } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'OneToMany — Furma.tech',
  description: 'OneToMany was a planned goal-tracking network — groups committed to a numeric target and members voted on the evidence behind each step. Archived; kept for existing links.',
  openGraph: {
    title: 'OneToMany',
    description: 'A planned goal-tracking network with shared numeric targets and member voting. Archived.',
    images: [getOgImageUrl({ title: 'OneToMany', subtitle: 'Goal Tracking', variant: 'product' })],
  },
};

const highlights = [
  { icon: Target, title: 'Numeric Goals', desc: 'Planned around group missions with a countable target, so progress could be measured rather than described.' },
  { icon: Users, title: 'Community Validation', desc: 'Designed so members posted the evidence behind their progress and voted on whether it counted.' },
  { icon: Trophy, title: 'Achievement System', desc: 'Planned to mark milestones and hand out badges when a group reached its target.' },
];

export default function OneToManyPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Productivity"
        title="OneToMany"
        description="OneToMany was an attempt to run goal groups around a numeric target, with evidence posts and member voting to confirm progress — it was archived before it shipped."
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
