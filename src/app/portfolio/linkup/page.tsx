import type { Metadata } from "next";
import { DoorOpen, MessagesSquare, ShieldCheck } from "lucide-react";
import { LinkUpConsentGate } from "@/components/portfolio/LinkUpConsentGate";
import { PortfolioExampleContinuation, TryWriteLink } from "@/components/portfolio/PortfolioExamples";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectSectionHeader,
  ProjectFeatures,
  ProjectCTA,
} from "@/components/ui/ProjectLayout";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/linkup" },
  title: "LinkUp — Strangers for a Second | Furma.tech",
  description:
    "LinkUp is in development: talk to a stranger or a small group by text, voice or video, with temporary names and an easy way out.",
  openGraph: {
    title: "LinkUp",
    description:
      "Talk to someone new by text, voice or video, without a public profile. In development.",
    images: [
      getOgImageUrl({
        title: "LinkUp",
        subtitle: "Conversation rooms",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "LinkUp",
    description:
      "Talk to someone new by text, voice or video, without a public profile. In development.",
    images: [
      getOgImageUrl({
        title: "LinkUp",
        subtitle: "Conversation rooms",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: MessagesSquare,
    title: "Start with text",
    desc: "Pick a pair or a small group and a topic, and join without signing up. If the talk stalls, the room offers a question or a game.",
  },
  {
    icon: ShieldCheck,
    title: "Nothing switches on by itself",
    desc: "Before a call you see who is there and which devices will turn on. The microphone and camera wait for you to press Join.",
  },
  {
    icon: DoorOpen,
    title: "Leaving is one step",
    desc: "Next, leave, block and report are always within reach. Names are temporary and rooms usually clear after 30 minutes.",
  },
];

export default function LinkUpPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Social"
        title="LinkUp"
        description="Talk to a stranger or a small group by text, voice or video without a public profile. Temporary names, consent before any camera or microphone, and an easy way out."
        status={{ label: "In Development", variant: "soon" }}
        projectId="linkup"
      />

      <ProjectSection>
        <ProjectFeatures
          label="How it works"
          title="An easy start and an easier exit"
          features={features}
        />
      </ProjectSection>

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Consent"
          title="Check the consent gate"
          description="Choose how to talk and what to allow. Text opens straight away; the microphone and camera stay off until you say so."
        />
        <LinkUpConsentGate />
        <PortfolioExampleContinuation exampleId="linkup" />
        <TryWriteLink exampleId="linkup" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="In development"
          description="LinkUp runs today, but it is not open to the public yet."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          Opening rooms to strangers waits for one decision: who it is for and how we keep them safe.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Not public yet"
        description="LinkUp is in development. Write if you want to ask how the rooms work."
        primaryHref="/#contact?interest=linkup"
        primaryLabel="Write about LinkUp"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
