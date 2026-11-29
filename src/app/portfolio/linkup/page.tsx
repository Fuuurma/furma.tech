import type { Metadata } from 'next';
import { Video, Shuffle, Shield } from 'lucide-react';
import { ProjectLayout, ProjectHero, ProjectArchiveNotice, ProjectSection, ProjectFeatures } from '@/components/ui/ProjectLayout';
import { getOgImageUrl } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'LinkUp — Furma.tech',
  description:
    'LinkUp was a planned short-video professional matching app — video introductions, contact-based matching, and chat, video and voice calls under privacy controls. Archived; kept for existing links.',
  openGraph: {
    title: 'LinkUp',
    description: 'A planned short-video professional matching app with chat, video and voice. Archived before it shipped.',
    images: [getOgImageUrl({ title: 'LinkUp', subtitle: 'Professional Network', variant: 'product' })],
  },
};

const highlights = [
  { icon: Video, title: 'Short Video Profiles', desc: 'Was designed around a short recorded introduction, so a person could present themselves before a conversation.' },
  { icon: Shuffle, title: 'Random Matching', desc: 'Planned to pair people at random, alongside connections added by contact.' },
  { icon: Shield, title: 'Privacy Controls', desc: 'Was meant to let a person decide who saw their profile, with chat, video and voice carried under that choice.' },
];

export default function LinkUpPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Social"
        title="LinkUp"
        description="LinkUp was an attempt at professional matching through short video — random introductions, contact-based connections, and chat, video and voice under privacy controls. It was archived before it shipped."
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
