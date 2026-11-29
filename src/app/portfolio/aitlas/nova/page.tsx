import type { Metadata } from "next";
import Link from "next/link";
import {
  Brain,
  Zap,
  Shield,
  Monitor,
  Smartphone,
  Globe,
  Key,
  Cloud,
  MessageSquare,
  Code,
  FileText,
  Settings,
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
  title: "Nova — AI Workspace | Aitlas | Furma.tech",
  description:
    "Nova was the planned AI workspace within Aitlas — a single interface designed to reach multiple LLM providers through bring-your-own-keys. Archived before launch.",
  openGraph: {
    title: "Nova — AI Workspace",
    description:
      "A planned AI workspace: bring-your-own-keys access to multiple LLM providers. Archived.",
    images: [
      getOgImageUrl({
        title: "Nova",
        subtitle: "AI Workspace",
        variant: "aitlas",
      }),
    ],
  },
};

const features = [
  {
    icon: Key,
    title: "Bring Your Own Keys",
    desc: "Designed to connect OpenAI, Anthropic, or DeepSeek keys directly — Furma was never meant to store or profit from tokens.",
  },
  {
    icon: Cloud,
    title: "Multi-Provider Support",
    desc: "Planned to switch between GPT-4, Claude, and other models through one interface.",
  },
  {
    icon: Zap,
    title: "MCP Tool Integration",
    desc: "Designed to connect specialized agents via the Model Context Protocol and extend Nova on demand.",
  },
  {
    icon: MessageSquare,
    title: "Persistent Threads",
    desc: "Conversations were meant to be saved and organized, picking up where the user left off.",
  },
  {
    icon: Brain,
    title: "Agentic Mode",
    desc: "An intended autonomous mode: set tasks, define goals, let the workspace execute complex workflows.",
  },
  {
    icon: Shield,
    title: "Zero Token Liability",
    desc: "The plan was for users to pay providers directly, with no markup on API costs.",
  },
];

const providers = [
  { name: "GPT-4 / Codex", provider: "OpenAI" },
  { name: "Claude 3", provider: "Anthropic" },
  { name: "DeepSeek Coder", provider: "DeepSeek" },
  { name: "Llama 3", provider: "Meta" },
];

const useCases = [
  {
    icon: Code,
    title: "Code Assistant",
    desc: "The intended use: debug, refactor, and write code with Claude or GPT-4, with repository context.",
  },
  {
    icon: FileText,
    title: "Research & Writing",
    desc: "Planned for analyzing documents, summarizing papers, and drafting content.",
  },
  {
    icon: Settings,
    title: "Agent Workflows",
    desc: "Meant to delegate multi-step tasks to autonomous agents — connect tools, define goals, execute.",
  },
];

const devices = [
  { icon: Monitor, title: "Desktop", desc: "Planned as a full-featured web app" },
  { icon: Smartphone, title: "Mobile", desc: "Responsive design was the intent" },
  { icon: Globe, title: "Any Browser", desc: "Chrome, Safari, Firefox" },
];

export default function NovaPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="AI Workspace"
        title="Nova Workspace"
        description="Nova was the planned AI workspace for Aitlas — a single interface designed to reach multiple LLM providers through bring-your-own-keys, without vendor lock-in. It never shipped; the archive below is the design record."
        status={{ label: "Archived", variant: "archived" }}
        projectId="aitlas"
      >
        <ProjectArchiveNotice />
        <div className="flex flex-wrap items-center gap-6 mt-6">
          <Link
            href="#archive"
            className="plastic-label motion-link-subtle hover:text-foreground"
          >
            Read the archive
          </Link>
        </div>
      </ProjectHero>

      <ProjectSection variant="muted" id="archive">
        <ProjectSectionHeader
          label="Archive"
          title="The providers it was designed around"
          description="The target roster at archival — planned integrations, not a shipped availability board."
        />
        <StaggerReveal className="grid grid-cols-2 md:grid-cols-4 gap-px bg-foreground/10 border border-foreground/10">
          {providers.map((provider) => (
            <div
              key={provider.name}
              className="motion-card bg-background p-6 text-center"
            >
              <div className="font-sans text-body font-semibold tracking-tight mb-1">
                {provider.name}
              </div>
              <div className="plastic-label">{provider.provider}</div>
            </div>
          ))}
        </StaggerReveal>
      </ProjectSection>

      <ProjectSection>
        <ProjectFeatures
          label="Archive"
          title="What it was designed to do"
          features={features}
        />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectFeatures
          label="Archive"
          title="The workflows it was meant for"
          features={useCases}
        />
      </ProjectSection>

      <ProjectSection>
        <ProjectFeatures
          label="Archive"
          title="Where it was meant to run"
          description="Nova was intended to run on desktop and mobile, in any modern browser."
          features={devices}
        />
      </ProjectSection>
    </ProjectLayout>
  );
}
