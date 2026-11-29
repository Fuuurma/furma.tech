import type { Metadata } from 'next';
import { Building2, Vote, MessageSquare } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'OpenGovern — Furma.tech',
  description:
    'OpenGovern was a planned direct-democracy tool for municipalities — citizen proposals, transparent voting, and open forums for discussion. Archived; kept for existing links.',
  openGraph: {
    title: 'OpenGovern',
    description: 'A planned direct-democracy platform with proposals, polls and open forums. Archived before it shipped.',
    images: [getOgImageUrl({ title: 'OpenGovern', subtitle: 'Direct Democracy', variant: 'product' })],
  },
};

const highlights = [
  { icon: MessageSquare, title: 'Agora Forums', desc: 'Was designed around threaded forums meant to carry a discussion towards a decision, rather than to host reactions.' },
  { icon: Vote, title: 'Community Polls', desc: 'Planned to put a vote in the open, with the tally and the outcome visible to everyone.' },
  { icon: Building2, title: 'Municipal Scope', desc: 'Was intended for civic bodies, from a neighbourhood to a city council.' },
];

export default function OpenGovernPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Civic Tech"
        title="OpenGovern"
        description="OpenGovern was an attempt at direct democracy as software — proposals, polls and forum threads where a community could see how a decision had been made. It was archived before it shipped."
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
