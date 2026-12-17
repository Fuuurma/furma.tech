import type { Metadata } from "next";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectSectionHeader,
  ProjectCTA,
} from "@/components/ui/ProjectLayout";
import { RenfeMeasurement } from "@/components/portfolio/RenfeMeasurement";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/putarenfe" },
  title: "Renfe — Furma.tech",
  description:
    "A Renfe reliability dashboard in development: delays, cancellations and skipped stops, with daily measurement planned from the operator's own open-data feeds.",
  openGraph: {
    title: "Renfe",
    description:
      "Renfe reliability dashboard in development — delays measured from the operator's own open-data feeds.",
    images: [
      getOgImageUrl({
        title: "Renfe",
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
        title="Renfe"
        description="A Renfe reliability dashboard in development: delays, cancellations and skipped stops, with daily measurement planned from the operator's own open-data feeds and Adif infrastructure data."
        status={{ label: "In Development", variant: "soon" }}
        projectId="putarenfe"
      />

      <ProjectSection>
        <ProjectSectionHeader
          label="Method"
          title="One arrival, end to end"
          description="The measurement starts from a single arrival: a scheduled time and an observed one, compared as local clock minutes. The same comparison is planned to run over every collected stop once the feeds are wired."
        />
        <RenfeMeasurement />
        <p className="plastic-paragraph mt-10 max-w-[62ch] text-foreground/80">
          Planned sources: the operator&apos;s own open-data feeds for scheduled
          and observed times, plus Adif infrastructure data for the network
          around them. Coverage is still being settled — the first cut aims at
          the lines and stations where a passenger feels the wait, and every
          published figure will name its feed, its window and its sample. A
          number that cannot be traced back to an observation does not get
          published; a feed that goes missing or unhealthy is reported as
          missing or unhealthy, never filled in.
        </p>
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
        description="The Renfe dashboard is in development. Write if you want to ask where the measurement work stands."
        primaryHref="/#contact?interest=putarenfe"
        primaryLabel="Write about Renfe"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
