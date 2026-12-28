import type { Metadata } from "next";
import { PondPreview } from "@/components/portfolio/PondPreview";
import { PondOwnNote } from "@/components/portfolio/PondOwnNote";
import { PondNoteImport } from "@/components/portfolio/PondNoteImport";
import { PondWeekPlan } from "@/components/portfolio/PondWeekPlan";
import {
  ProjectLayout,
  ProjectHero,
  ProjectArchiveNotice,
  ProjectSection,
  ProjectSectionHeader,
} from "@/components/ui/ProjectLayout";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Pond — Furma.tech",
  description:
    "Pond was a capture-first library and planner: save a thing, keep it readable, pull it into a day. Archived; kept for existing links.",
  openGraph: {
    title: "Pond",
    description:
      "A capture-first library and planner. Archived.",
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
      "A capture-first library and planner. Archived.",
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
        description="Pond was a capture-first personal library and planner: save something from the internet, keep it readable, and pull it into a day when the time comes."
        status={{ label: "Archived", variant: "archived" }}
        projectId="pond"
      >
        <ProjectArchiveNotice />
      </ProjectHero>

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
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="Archive"
          title="Where it stopped"
          description="The capture half was built and used daily; the planner half was not finished. It never opened to the public."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          Pond was the studio&apos;s own tool first, built against real use: the test
          was whether a captured week could be read back and planned from.
        </p>
      </ProjectSection>
    </ProjectLayout>
  );
}
