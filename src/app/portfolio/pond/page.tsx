import type { Metadata } from "next";
import { PondHero } from "@/components/heroes/PondHero";
import { PortfolioExampleContinuation, TryWriteLink } from "@/components/portfolio/PortfolioExamples";
import { PondPreview } from "@/components/portfolio/PondPreview";
import { PondOwnNote } from "@/components/portfolio/PondOwnNote";
import { PondNoteImport } from "@/components/portfolio/PondNoteImport";
import { PondWeekPlan } from "@/components/portfolio/PondWeekPlan";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectSectionHeader,
  ProjectCTA,
} from "@/components/ui/ProjectLayout";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/pond" },
  title: "Pond — Furma.tech",
  description:
    "Capture-first personal library and planner: save anything from the internet, keep it readable, pull it into a day.",
  openGraph: {
    title: "Pond",
    description:
      "A capture-first library and planner. Saved things become scheduled work.",
    images: [
      getOgImageUrl({
        title: "Pond",
        subtitle: "Capture, then plan",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pond",
    description:
      "A capture-first library and planner. Saved things become scheduled work.",
    images: [
      getOgImageUrl({
        title: "Pond",
        subtitle: "Capture, then plan",
        variant: "product",
      }),
    ],
  },
};


export default function PondPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Productivity"
        title="Pond"
        description="A capture-first personal library and planner. Save anything from the internet, keep it readable, and pull it into a day when the time comes."
        status={{ label: "In Development", variant: "soon" }}
        visual={
          <figure className="m-0">
            <PondHero className="w-full h-full max-h-[min(100%,420px)] object-contain" />
            <figcaption className="plastic-label mt-2 opacity-80">
              Concept visual — illustrative mock, not a product screenshot
            </figcaption>
          </figure>
        }
      />

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Shape"
          title="Catch it, read it, move it"
          description="One compact example follows the same note from capture into the library and then across a changed plan."
        />
        <PondPreview />
        <PondOwnNote />
        <p className="mt-8 max-w-[62ch] font-sans text-body leading-relaxed text-foreground/75">
          Have the note in a file? Bring it in below: the file is read locally
          in your browser only.
        </p>
        <PondNoteImport />
        <PondWeekPlan />
        <PortfolioExampleContinuation exampleId="pond" />
        <TryWriteLink exampleId="pond" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="In development"
          description="The capture half is built and in daily use; the planner half is being built now. It is not open to the public yet."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          Pond is the studio&apos;s own tool first. It is being built against real use
          — the test is whether a captured week can be read back and planned from,
          not whether the feature list is long.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Not open yet"
        description="Pond is in development. Write if you want to ask where the capture-and-plan loop stands."
        primaryHref="/#contact?interest=pond"
        primaryLabel="Write about Pond"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
