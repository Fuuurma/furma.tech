import type { Metadata } from "next";
import Link from "next/link";
import {
  Hexagon,
  Store,
  Brain,
  ArrowRight,
  Shield,
  Key,
  Cloud,
  Cpu,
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
  title: "Aitlas — AI agent platform | Furma.tech",
  description:
    "Aitlas was a planned agentic operating system — a Nova workspace, a Nexus runtime, and an agents marketplace designed around bring-your-own-keys and MCP. Archived; the pages remain for existing links.",
  openGraph: {
    title: "Aitlas — AI agent platform",
    description:
      "A planned agentic operating system: Nova workspace, Nexus runtime, and an agents marketplace. Archived before launch.",
    images: [
      getOgImageUrl({
        title: "Aitlas",
        subtitle: "AI agent platform",
        variant: "aitlas",
      }),
    ],
  },
};

const pillars = [
  {
    icon: Hexagon,
    name: "Nova",
    tagline: "AI Workspace",
    description:
      "The planned AI command center: bring your own API keys and reach multiple LLM providers without vendor lock-in.",
    features: ["BYOK Architecture", "Multi-Provider", "MCP Tools", "Persistent Threads"],
    status: "Archived",
    href: "/portfolio/aitlas/nova",
  },
  {
    icon: Brain,
    name: "Nexus",
    tagline: "Agent Runtime",
    description:
      "The planned durable runtime for autonomous agents, designed to run long tasks outside serverless request limits.",
    features: ["Durable Execution", "State Persistence", "Task Queue", "MCP Compatible"],
    status: "Archived",
    href: "/portfolio/aitlas/nexus",
  },
  {
    icon: Store,
    name: "Agents",
    tagline: "Marketplace",
    description:
      "A planned marketplace for pre-built AI agents — Crypto Quant, Code Guardian, Support Bot — each with curated skills.",
    features: ["Version Lock", "MCP Native", "Curated Catalog", "Specialist Agents"],
    status: "Archived",
    href: "/portfolio/aitlas/agents",
  },
];

const principles = [
  {
    icon: Key,
    title: "Bring Your Own Keys",
    desc: "The design kept API keys with the user — Furma was never meant to touch tokens.",
  },
  {
    icon: Shield,
    title: "Self-Hosted by Design",
    desc: "Every component was intended to run on infrastructure the team controlled.",
  },
  {
    icon: Cloud,
    title: "MCP Protocol",
    desc: "The plan was to connect any tool, any agent, any provider through MCP.",
  },
  {
    icon: Cpu,
    title: "Durable Execution",
    desc: "Long-running tasks were meant to survive restarts.",
  },
];

export default function AitlasPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="AI Infrastructure"
        title="Aitlas"
        description="Aitlas was a planned modular agentic operating system — a place to own your keys, connect tools via MCP, and run autonomous agents without trust compromises. It never shipped; what remains is the design record."
        status={{ label: "Archived", variant: "archived" }}
        projectId="aitlas"
      >
        <ProjectArchiveNotice />
        <div className="flex flex-wrap items-center gap-6 mt-6">
          <Link
            href="#pillars"
            className="plastic-label motion-link-subtle hover:text-foreground"
          >
            Read the pillar archives
          </Link>
        </div>
      </ProjectHero>

      <ProjectSection>
        <ProjectFeatures
          label="Archive"
          title="What it was designed around"
          description="Four principles shaped the Aitlas concept before it was shelved."
          features={principles}
          columns={4}
        />
      </ProjectSection>

      <ProjectSection id="pillars">
        <ProjectSectionHeader
          label="Archive"
          title="Three pillars, none shipped"
          description="Nova for conversation, Nexus for execution, Agents for specialization. Each was designed to work standalone and together as an operating system — the plan is what remains."
        />

        <StaggerReveal className="grid grid-cols-1 lg:grid-cols-3 gap-px bg-foreground/10 border border-foreground/10">
          {pillars.map((product) => (
            <Link
              key={product.name}
              href={product.href}
              className="motion-card group block bg-background p-6 sm:p-8 hover:bg-foreground/[0.02] transition-colors"
            >
              <div className="flex items-start justify-between gap-4 mb-8">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 shrink-0 border border-foreground flex items-center justify-center group-hover:bg-foreground group-hover:text-background transition-colors duration-500">
                    <product.icon className="w-5 h-5" strokeWidth={1.5} aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-sans text-[18px] font-semibold tracking-tight">
                      {product.name}
                    </h3>
                    <p className="plastic-label mt-1">{product.tagline}</p>
                  </div>
                </div>
                <span className="plastic-label shrink-0 text-foreground">
                  {product.status}
                </span>
              </div>

              <p className="font-mono text-small text-foreground/60 mb-8 leading-relaxed">
                {product.description}
              </p>

              <ul className="grid grid-cols-2 gap-y-3 mb-8 list-none p-0 m-0">
                {product.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-2 font-mono text-meta text-foreground/60 group-hover:text-foreground/70 transition-colors"
                  >
                    <span className="w-1 h-1 bg-foreground/25" aria-hidden />
                    {feature}
                  </li>
                ))}
              </ul>

              <span className="inline-flex items-center gap-2 plastic-label motion-link-subtle group-hover:text-foreground transition-colors">
                Read the {product.name} archive
                <ArrowRight className="w-3 h-3" aria-hidden />
              </span>
            </Link>
          ))}
        </StaggerReveal>
      </ProjectSection>
    </ProjectLayout>
  );
}
