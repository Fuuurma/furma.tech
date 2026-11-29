import type { Metadata } from "next";
import Link from "next/link";
import {
  Brain,
  Zap,
  Shield,
  Database,
  CheckCircle2,
  Code2,
  RefreshCcw,
  Workflow,
  Clock,
  Search,
  Mail,
  Terminal,
} from "lucide-react";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectSectionHeader,
  ProjectFeatures,
  ProjectArchiveNotice,
} from "@/components/ui/ProjectLayout";
import { StaggerReveal } from "@/components/motion/StaggerReveal";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Nexus — Durable Agent Runtime | Aitlas | Furma.tech",
  description:
    "Nexus was the planned durable runtime for Aitlas agents — designed to execute long-running autonomous tasks outside serverless request limits. Archived before launch.",
  openGraph: {
    title: "Nexus — Agent Runtime",
    description:
      "A planned durable runtime for long-running autonomous AI tasks. Archived.",
    images: [
      getOgImageUrl({
        title: "Nexus",
        subtitle: "Durable Agent Runtime",
        variant: "aitlas",
      }),
    ],
  },
};

const features = [
  {
    icon: RefreshCcw,
    title: "Durable Execution",
    desc: "Designed so tasks would survive server restarts, cold starts, and timeouts, resuming where they left off.",
  },
  {
    icon: Workflow,
    title: "Task Queue",
    desc: "Planned to enqueue tasks with priorities and scale from one agent to hundreds without infrastructure changes.",
  },
  {
    icon: Database,
    title: "State Persistence",
    desc: "Designed to persist full conversation history, tool states, and context across sessions.",
  },
  {
    icon: Clock,
    title: "Long-Running Tasks",
    desc: "The design goal was tasks measured in hours or days, outside the reach of a serverless request timeout.",
  },
  {
    icon: Shield,
    title: "Reliability by Design",
    desc: "Automatic retries, error handling, and state recovery were the intended behaviors — goals, not shipped guarantees.",
  },
  {
    icon: Zap,
    title: "MCP Native",
    desc: "Designed to integrate with Nova and Agents, connecting tools and data sources via MCP.",
  },
];

const howItWorks = [
  {
    step: "01",
    title: "Submit Task",
    desc: "An app was meant to send a task to Nexus via API, entering a PENDING state.",
  },
  {
    step: "02",
    title: "Queue & Execute",
    desc: "A Nexus worker would pick up the task, decrypt the BYOK key, and execute the LLM/MCP logic.",
  },
  {
    step: "03",
    title: "State Updates",
    desc: "Task state was designed to persist to PostgreSQL, marked COMPLETED at the end.",
  },
  {
    step: "04",
    title: "Results Delivered",
    desc: "The app would poll or receive a webhook with the results.",
  },
];

const useCases = [
  {
    icon: Search,
    title: "Research Agents",
    desc: "The intended use: deep research tasks measured in hours, with the agent meant to keep running.",
  },
  {
    icon: Mail,
    title: "Support Automation",
    desc: "Planned to process ticket queues in the background, many conversations at once.",
  },
  {
    icon: Code2,
    title: "Code Review",
    desc: "Meant to run automated PR reviews with dual-LLM verification, including overnight runs.",
  },
  {
    icon: Terminal,
    title: "Data Pipelines",
    desc: "Designed for ETL workflows with AI across multiple sources.",
  },
];

const architecture = [
  { icon: Code2, title: "Your App", desc: "Next.js / API" },
  { icon: Brain, title: "Nexus Worker", desc: "24/7 Bun Runtime" },
  { icon: Database, title: "PostgreSQL", desc: "State Persistence" },
];

export default function NexusPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Aitlas Runtime"
        title="Nexus Runtime"
        description="Nexus was the planned durable runtime for Aitlas agents — designed to execute long-running autonomous tasks outside serverless request limits. It never shipped; the archive below is the design record."
        status={{ label: "Archived", variant: "archived" }}
        projectId="aitlas"
      >
        <ProjectArchiveNotice />
        <div className="flex flex-wrap items-center gap-6 mt-6">
          <Link
            href="#how-it-works"
            className="plastic-label motion-link-subtle hover:text-foreground"
          >
            See the intended flow
          </Link>
        </div>
      </ProjectHero>

      <ProjectSection>
        <ProjectFeatures
          label="Design"
          title="The intended architecture"
          description="Three components were meant to carry the runtime."
          features={architecture}
          columns={3}
        />
        <div className="flex flex-wrap items-center gap-4 mt-8">
          {["Durable", "Async", "MCP"].map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-2 plastic-label text-foreground"
            >
              <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} aria-hidden />
              {tag}
            </span>
          ))}
        </div>
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectFeatures
          label="Archive"
          title="What it was designed to do"
          features={features}
        />
      </ProjectSection>

      <ProjectSection id="how-it-works">
        <ProjectSectionHeader
          label="Archive"
          title="How it was meant to work"
        />
        <StaggerReveal className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-foreground/10 border border-foreground/10">
          {howItWorks.map((step) => (
            <div key={step.step} className="motion-card bg-background p-6 md:p-8">
              <p className="plastic-label mb-4">{step.step}</p>
              <h3 className="font-sans text-body font-semibold tracking-tight mb-2">
                {step.title}
              </h3>
              <p className="font-mono text-meta text-foreground/60 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </StaggerReveal>
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectFeatures
          label="Archive"
          title="What it was meant to run"
          features={useCases}
          columns={2}
        />
      </ProjectSection>
    </ProjectLayout>
  );
}
