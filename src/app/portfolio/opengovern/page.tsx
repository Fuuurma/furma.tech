import type { Metadata } from 'next';
import { Building2, Vote, MessageSquare } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'OpenGovern — Furma.tech',
  description: 'OpenGovern was a planned deliberation tool for communities — polls, an agora-style forum, and open discussion threads for shared decisions. Archived; kept for existing links.',
  openGraph: {
    title: 'OpenGovern',
    description: 'A planned deliberation tool for communities: polls, an agora forum, and open discussions. Archived.',
    images: [getOgImageUrl({ title: 'OpenGovern', subtitle: 'Direct Democracy', variant: 'product' })],
  },
};

const highlights = [
  { icon: MessageSquare, title: 'Agora Forums', desc: 'Planned as a forum where a thread could end in something the community could act on, not only in talk.' },
  { icon: Vote, title: 'Community Polls', desc: 'Designed so a question could be put to a vote and the result stayed visible to everyone afterwards.' },
  { icon: Building2, title: 'Municipal Ready', desc: 'Planned for use from a neighborhood group up to a city-wide assembly, with the same flow at either size.' },
];

export default function OpenGovernPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Civic Tech"
        title="OpenGovern"
        description="OpenGovern was an attempt to give communities a place to decide together through polls, an agora-style forum, and open discussions — it was archived before it shipped."
        status={{ label: 'Archived', variant: 'archived' }}
        projectId="opengovern"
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
