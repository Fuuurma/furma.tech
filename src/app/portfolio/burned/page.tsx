import type { Metadata } from "next";
import { ClipboardPaste, Layers, ShieldCheck } from "lucide-react";
import { BurnedPrivacyCheck } from "@/components/portfolio/BurnedPrivacyCheck";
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
  alternates: { canonical: "/portfolio/burned" },
  title: "Burned — Your Year with AI | Furma.tech",
  description:
    "Burned is in development: paste one prompt into the coding agent you use and see every AI tool, plan and model of your year. Nothing is uploaded.",
  openGraph: {
    title: "Burned",
    description:
      "Your whole year with AI in one place, read on your own computer. In development.",
    images: [
      getOgImageUrl({
        title: "Burned",
        subtitle: "Your year with AI",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Burned",
    description:
      "Your whole year with AI in one place, read on your own computer. In development.",
    images: [
      getOgImageUrl({
        title: "Burned",
        subtitle: "Your year with AI",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: ClipboardPaste,
    title: "Paste one prompt",
    desc: "The coding agent you already use runs the scan and opens your year. If you only use chat apps, drop in the export they give you.",
  },
  {
    icon: Layers,
    title: "Every tool in one picture",
    desc: "Other yearly recaps show one product. Burned joins them: which tool you worked in, which plan paid for it and which model answered.",
  },
  {
    icon: ShieldCheck,
    title: "It stays on your computer",
    desc: "Prompts, code, file paths, repository names and keys never enter the summary. A public link is optional and shows what it would publish first.",
  },
];

export default function BurnedPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="AI Tools"
        title="Burned"
        description="See your whole year with AI in one place. Burned reads the logs of the AI tools on your own computer and turns them into a story, a card and a short reel. Nothing is uploaded."
        status={{ label: "In Development", variant: "soon" }}
        projectId="burned"
      />

      <ProjectSection>
        <ProjectFeatures
          label="How it works"
          title="From logs to a story"
          features={features}
        />
      </ProjectSection>

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Privacy"
          title="See what the summary holds"
          description="Switch the sample tools on and off and read exactly what the summary would carry, and what it leaves out."
        />
        <BurnedPrivacyCheck />
        <PortfolioExampleContinuation exampleId="burned" />
        <TryWriteLink exampleId="burned" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="In development"
          description="Burned runs today, but it is not open to the public yet."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          The scan, the story, the card and the reel all work on our own machines. What is left is putting it online.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Not public yet"
        description="Burned is in development. Write if you want to try it early."
        primaryHref="/#contact?interest=burned"
        primaryLabel="Write about Burned"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
