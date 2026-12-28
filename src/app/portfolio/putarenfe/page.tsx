import type { Metadata } from "next";
import { PortfolioExampleContinuation, TryWriteLink } from "@/components/portfolio/PortfolioExamples";
import { RenfeMeasurement } from "@/components/portfolio/RenfeMeasurement";
import { RenfeOwnTimes } from "@/components/portfolio/RenfeOwnTimes";
import { RenfeTimesPattern } from "@/components/portfolio/RenfeTimesPattern";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectSectionHeader,
  ProjectCTA,
} from "@/components/ui/ProjectLayout";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/putarenfe" },
  title: "Puta Renfe — Furma.tech",
  description:
    "A Puta Renfe reliability dashboard being built from the operator's own open-data feeds, so a reported delay can be traced back to its evidence.",
  openGraph: {
    title: "Puta Renfe",
    description:
      "In development: a Renfe reliability dashboard measured from the operator's own open-data feeds.",
    images: [
      getOgImageUrl({
        title: "Puta Renfe",
        subtitle: "Measured, not complained about",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Puta Renfe",
    description:
      "In development: a Renfe reliability dashboard measured from the operator's own open-data feeds.",
    images: [
      getOgImageUrl({
        title: "Puta Renfe",
        subtitle: "Measured, not complained about",
        variant: "product",
      }),
    ],
  },
};

export default function RenfePage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Civic Tech"
        title="Puta Renfe"
        description="A public dashboard for Renfe service reliability being built from the operator&apos;s own open-data feeds and Adif infrastructure data: delays, cancellations and skipped stops a passenger can trace back to the measurement."
        status={{ label: "In Development", variant: "soon" }}
        projectId="putarenfe"
      />

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Method"
          title="Trace one arrival to its evidence"
          description="Local and illustrative: compare a scheduled and an observed time, then withdraw the observation to see why the delay becomes unknown. The planned dashboard will collect delays, cancellations and skipped stops from the operator's own open-data feeds and Adif infrastructure data, and report which lines and stations are affected once collection is built."
        />
        <RenfeMeasurement />
        <RenfeOwnTimes />
        <RenfeTimesPattern />
        <PortfolioExampleContinuation exampleId="putarenfe" />
        <TryWriteLink exampleId="putarenfe" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="In development"
          description="The collection and the measurement are being built now; the dashboard is not public yet. The tone can be blunt — the numbers have to hold."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          This is a civic instrument before it is a product: its value is that a
          passenger can check a claim about their line and find the measurement
          behind it.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Not public yet"
        description="The Puta Renfe dashboard is in development. Write if you want to ask where the measurement work stands."
        primaryHref="/#contact?interest=putarenfe"
        primaryLabel="Write about Puta Renfe"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
