import type { Metadata } from "next";
import { FileSearch, ListOrdered, SlidersHorizontal } from "lucide-react";
import { BenxerWeigh } from "@/components/portfolio/BenxerWeigh";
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
  alternates: { canonical: "/portfolio/benxer" },
  title: "Benxer — Find Your Best AI Model | Furma.tech",
  description:
    "Benxer is in development: AI models ranked from published benchmark results, with sources, cost per task and an index you can build yourself.",
  openGraph: {
    title: "Benxer",
    description:
      "One index of published benchmark results that you can reweigh around your own work. In development.",
    images: [
      getOgImageUrl({
        title: "Benxer",
        subtitle: "Find your best AI model",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Benxer",
    description:
      "One index of published benchmark results that you can reweigh around your own work. In development.",
    images: [
      getOgImageUrl({
        title: "Benxer",
        subtitle: "Find your best AI model",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: ListOrdered,
    title: "One ranking, many benchmarks",
    desc: "Models sit different tests, so a plain average would reward skipping the hard ones. Benxer accounts for how hard each benchmark is.",
  },
  {
    icon: SlidersHorizontal,
    title: "Build your own index",
    desc: "Give more weight to coding, low cost or a single benchmark, set your must-haves, and share the result as a link.",
  },
  {
    icon: FileSearch,
    title: "Every score has a source",
    desc: "Open a model to see each result and where it was published. Numbers a lab reports about its own model do not count by default.",
  },
];

export default function BenxerPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="AI Tools"
        title="Benxer"
        description="Which AI model is best for what you do? One index built from published benchmark results, with every source shown, that you can reweigh around what matters to you."
        status={{ label: "In Development", variant: "soon" }}
        projectId="benxer"
      />

      <ProjectSection>
        <ProjectFeatures
          label="How it works"
          title="From twenty leaderboards to one answer"
          features={features}
        />
      </ProjectSection>

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Your index"
          title="Weigh the benchmarks"
          description="The best model depends on what you need. Move the sliders and see how the order changes."
        />
        <BenxerWeigh />
        <PortfolioExampleContinuation exampleId="benxer" />
        <TryWriteLink exampleId="benxer" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="In development"
          description="Benxer runs today, but it is not open to the public yet."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          It does not run benchmarks or sell anything. It collects results that others publish and makes them comparable.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Not public yet"
        description="Benxer is in development. Write if you want to know when it opens."
        primaryHref="/#contact?interest=benxer"
        primaryLabel="Write about Benxer"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
