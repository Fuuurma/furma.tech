import type { Metadata } from "next";
import { Palette, ScanLine, SlidersHorizontal } from "lucide-react";
import { PortfolioExampleContinuation, TryWriteLink } from "@/components/portfolio/PortfolioExamples";
import { QArtScanCheck } from "@/components/portfolio/QArtScanCheck";
import { QArtOwnText } from "@/components/portfolio/QArtOwnText";
import { QArtPrintSheet } from "@/components/portfolio/QArtPrintSheet";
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
  alternates: { canonical: "/portfolio/qart" },
  title: "QArt — AI QR Code Generator | Furma.tech",
  description:
    "QArt is in development: a QR code stays machine-readable while its visual treatment is generated and art-directed.",
  openGraph: {
    title: "QArt — AI QR Code Generator",
    description:
      "A QR code stays scannable while its look is generated and art-directed.",
    images: [
      getOgImageUrl({
        title: "QArt",
        subtitle: "AI QR Code Generator",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "QArt — AI QR Code Generator",
    description:
      "A QR code stays scannable while its look is generated and art-directed.",
    images: [
      getOgImageUrl({
        title: "QArt",
        subtitle: "AI QR Code Generator",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: ScanLine,
    title: "Scannability is the bar",
    desc: "Every camera, print run and screen size is the acceptance test. Readability is what the generator is being built toward, not a shipped claim.",
  },
  {
    icon: Palette,
    title: "The look is generated",
    desc: "The idea: a plain QR code painted into a visual treatment — pattern, palette, texture — while the modules underneath stay machine-readable.",
  },
  {
    icon: SlidersHorizontal,
    title: "Brand fit, art-directed",
    desc: "Color, style and composition are what the art direction is for — a code that can carry a brand's look instead of fighting it.",
  },
];

export default function QArtPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Marketing"
        title="QArt"
        description="A QR code stays machine-readable while its visual treatment is generated and art-directed — the quality bar is scannability first, brand fit second."
        status={{ label: "In Development", variant: "soon" }}
        projectId="qart"
      />

      <ProjectSection>
        <ProjectFeatures
          label="Direction"
          title="What the bar is"
          features={features}
        />
      </ProjectSection>

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Print check"
          title="Test a size against the bar"
          description="Pick a code version and a print width to see the module size the print would carry, and whether it clears the studio's scannability bar. The check is arithmetic only: it does not decode a code."
        />
        <QArtScanCheck />
        <QArtOwnText />
        <QArtPrintSheet />
        <PortfolioExampleContinuation exampleId="qart" />
        <TryWriteLink exampleId="qart" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="In development"
          description="QArt is being built now and is not public yet — there is no signup, no waitlist and no launch date to quote."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          The premise is narrow on purpose: a QR code remains machine-readable
          while its visual treatment is generated. Everything on this page is
          the quality bar being built toward, not a shipped capability.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Not public yet"
        description="QArt is in development. Write if you want to ask where the scannability work stands."
        primaryHref="/#contact?interest=qart"
        primaryLabel="Write about QArt"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
