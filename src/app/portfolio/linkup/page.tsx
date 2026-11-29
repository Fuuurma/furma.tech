import type { Metadata } from 'next';
import { Video, Shuffle, Shield } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'LinkUp — Furma.tech',
  description: 'LinkUp was a planned professional-matching platform built around short video profiles and random or contact-based connections. Archived; kept for existing links.',
  openGraph: {
    title: 'LinkUp',
    description: 'A planned professional-matching platform built around short video profiles. Archived.',
    images: [getOgImageUrl({ title: 'LinkUp', subtitle: 'Professional Network', variant: 'product' })],
  },
};

const highlights = [
  { icon: Video, title: 'Short Video Profiles', desc: 'Designed as short video introductions — a planned way to present personality before matching.' },
  { icon: Shuffle, title: 'Random Matching', desc: 'Planned random and contact-based matching for professional connections.' },
  { icon: Shield, title: 'Privacy Controls', desc: 'Designed to let users choose who sees what across chat, video, and voice.' },
];

export default function LinkUpPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Social"
        title="LinkUp"
        description="LinkUp was an attempt at professional matching through short video profiles — random and contact-based connections with chat, video, and voice, under user-controlled privacy. It was archived before it shipped; the archive below is the design record."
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
