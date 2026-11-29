import type { Metadata } from "next";
import Link from "next/link";
import {
  Coins,
  Shield,
  Bot,
  Microscope,
  ArrowRight,
} from "lucide-react";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectFeatures,
  ProjectArchiveNotice,
} from "@/components/ui/ProjectLayout";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Agents Store — AI Agent Marketplace | Aitlas | Furma.tech",
  description:
    "A marketplace concept for pre-built AI agents within Aitlas.",
  openGraph: {
    title: "Agents Store — AI Agent Marketplace",
    description:
      "A marketplace concept for pre-built AI agents within Aitlas.",
    images: [
      getOgImageUrl({
        title: "Agents Store",
        subtitle: "AI Agent Marketplace",
        variant: "aitlas",
      }),
    ],
  },
};

const plannedAgents = [
  {
    icon: Coins,
    title: "Crypto Quant Agent",
    desc: "Monitor DEXs, track whale wallets, analyze on-chain data, and alert you to opportunities.",
  },
  {
    icon: Shield,
    title: "Code Guardian",
    desc: "Review pull requests, catch bugs before they ship, and enforce coding standards automatically.",
  },
  {
    icon: Bot,
    title: "Support Bot",
    desc: "Handle tier-1 support tickets, process refunds, answer FAQs, and escalate when needed.",
  },
  {
    icon: Microscope,
    title: "Research Agent",
    desc: "Conduct deep dives on any topic, synthesize academic papers, web sources, and generate reports.",
  },
];

const benefits = [
  {
    title: "Version Locking",
    desc: "Agents were designed to lock to specific versions, so workflows would not break when an agent updates.",
  },
  {
    title: "MCP Native",
    desc: "All agents were designed to connect to Nova and Nexus via MCP. Bring your own tools and data.",
  },
  {
    title: "Subscription Billing",
    desc: "A planned subscription model where the platform would handle payments, hosting, and support.",
  },
  {
    title: "Quality Review",
    desc: "Agents were to be reviewed and curated before listing in the marketplace.",
  },
];

export default function AgentsStorePage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Aitlas Marketplace"
        title="Agents Store"
        description="A planned marketplace for pre-built AI agents — hire specialists or publish your own."
        status={{ label: "Archived", variant: "archived" }}
        projectId="aitlas"
      >
        <ProjectArchiveNotice />
        <div className="flex flex-wrap items-center gap-6 mt-6">
          <Link href="#agents" className="plastic-cta motion-link">
            Browse Agents
            <ArrowRight className="w-3 h-3" aria-hidden />
          </Link>
        </div>
      </ProjectHero>

      <ProjectSection id="agents">
        <ProjectFeatures
          label="Planned Agents"
          title="The planned roster."
          description="A curated marketplace of specialized AI agents. Each was designed to be MCP-native and version-locked."
          features={plannedAgents}
          columns={2}
        />
      </ProjectSection>

      <ProjectSection>
        <ProjectFeatures
          label="Design"
          title="Built for the marketplace"
          features={benefits}
          columns={4}
        />
      </ProjectSection>
    </ProjectLayout>
  );
}
