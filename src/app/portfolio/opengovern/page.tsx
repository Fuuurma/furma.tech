import type { Metadata } from 'next';
import { Building2, Vote, MessageSquare } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'OpenGovern — Furma.tech',
  description: 'OpenGovern was a planned civic-governance platform — polls, forums, and discussions for community decision-making. Archived; kept for existing links.',
  openGraph: {
    title: 'OpenGovern',
    description: 'A planned civic-governance platform with polls and forums. Archived.',
    images: [getOgImageUrl({ title: 'OpenGovern', subtitle: 'Direct Democracy', variant: 'product' })],
  },
};

const highlights = [
  { icon: MessageSquare, title: 'Agora Forums', desc: 'Designed as structured discussions intended to lead to actionable outcomes.' },
  { icon: Vote, title: 'Community Polls', desc: 'Planned transparent voting where every voice was weighted and decisions tracked.' },
  { icon: Building2, title: 'Municipal Governance', desc: 'Intended for civic engagement from neighborhood to city-wide governance.' },
];

export default function OpenGovernPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Civic Tech"
        title="OpenGovern"
        description="OpenGovern was an attempt at community decision-making — polls, forums, and discussions designed for civic engagement. It was archived before it shipped; the archive below is the design record."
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
