import type { Metadata } from 'next';
import { Video, Shuffle, Shield } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'LinkUp — Furma.tech',
  description: 'LinkUp was a planned professional-matching app built on short video profiles — with chat, video, and voice and per-contact privacy settings. Archived; kept for existing links.',
  openGraph: {
    title: 'LinkUp',
    description: 'A planned professional-matching app built on short video profiles. Archived.',
    images: [getOgImageUrl({ title: 'LinkUp', subtitle: 'Professional Network', variant: 'product' })],
  },
};

const highlights = [
  { icon: Video, title: 'Short Video Profiles', desc: 'Designed around a short recorded introduction in place of a written profile.' },
  { icon: Shuffle, title: 'Random Matching', desc: 'Planned to pair a visitor with another person at random, alongside matching through saved contacts.' },
  { icon: Shield, title: 'Privacy Controls', desc: 'Designed to let each member decide who can see a profile and open a chat, video, or voice channel.' },
];

export default function LinkUpPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Social"
        title="LinkUp"
        description="LinkUp was an attempt to match people through short video introductions, with chat, video, and voice and per-contact privacy settings — it was archived before it shipped."
        status={{ label: 'Archived', variant: 'archived' }}
        projectId="linkup"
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
