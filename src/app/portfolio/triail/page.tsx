import type { Metadata } from "next";
import { ClipboardPaste, EyeOff, FileQuestion } from "lucide-react";
import { TriailAnswerSheet } from "@/components/portfolio/TriailAnswerSheet";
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
  alternates: { canonical: "/portfolio/triail" },
  title: "Triail — Which AI Gets Your Questions Right | Furma.tech",
  description:
    "Triail is in development: write the questions you need AI to get right, test the setups you already use, and grade the answers side by side.",
  openGraph: {
    title: "Triail",
    description:
      "Write the questions you need answered correctly and see which AI gets them right. In development.",
    images: [
      getOgImageUrl({
        title: "Triail",
        subtitle: "Questions into benchmarks",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Triail",
    description:
      "Write the questions you need answered correctly and see which AI gets them right. In development.",
    images: [
      getOgImageUrl({
        title: "Triail",
        subtitle: "Questions into benchmarks",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: FileQuestion,
    title: "Start with one question",
    desc: "Write a question from your own work, and what a good answer has to say. One is enough to begin.",
  },
  {
    icon: ClipboardPaste,
    title: "Test the setup you already use",
    desc: "Paste one prompt into your own agent and it answers the questions. Triail never asks for your provider login.",
  },
  {
    icon: EyeOff,
    title: "Grade without seeing names",
    desc: "When several answers wait for a mark, the names are hidden and the order is shuffled, so you grade the answer and not the brand.",
  },
];

export default function TriailPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="AI Evaluation"
        title="Triail"
        description="Find out which AI gets your questions right. Write a question that matters in your work, test the setups you already use, and grade the answers side by side."
        status={{ label: "In Development", variant: "soon" }}
        projectId="triail"
      />

      <ProjectSection>
        <ProjectFeatures
          label="How it works"
          title="From a question to a benchmark"
          features={features}
        />
      </ProjectSection>

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Answer sheet"
          title="Grade two answers"
          description="Mark both answers against the key. One question can separate two answers, but it cannot name a best model."
        />
        <TriailAnswerSheet />
        <PortfolioExampleContinuation exampleId="triail" />
        <TryWriteLink exampleId="triail" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="In development"
          description="Triail runs today, but it is not open to the public yet."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          You can write a benchmark, run it with your own agent and compare results on our machines. Hosting it for everyone comes next.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Not public yet"
        description="Triail is in development. Write if you have questions an AI keeps getting wrong."
        primaryHref="/#contact?interest=triail"
        primaryLabel="Write about Triail"
        secondaryHref="/portfolio"
        secondaryLabel="Back to Portfolio"
      />
    </ProjectLayout>
  );
}
