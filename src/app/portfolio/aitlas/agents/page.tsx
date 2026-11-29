import type { Metadata } from "next";
import Link from "next/link";
import {
  Coins,
  Shield,
  Bot,
  Microscope,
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
    "Agents Store was a planned marketplace concept for pre-built AI agents within Aitlas — a curated roster that never opened. Archived.",
  openGraph: {
    title: "Agents Store — AI Agent Marketplace",
    description:
      "A planned marketplace concept for pre-built AI agents within Aitlas. Archived.",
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
    desc: "Was designed to monitor DEXs, track whale wallets, analyze on-chain data, and surface opportunities.",
  },
  {
    icon: Shield,
    title: "Code Guardian",
    desc: "Meant to review pull requests, catch bugs before they shipped, and enforce coding standards.",
  },
  {
    icon: Bot,
    title: "Support Bot",
    desc: "Planned to handle tier-1 support tickets, process refunds, answer FAQs, and escalate when needed.",
  },
  {
    icon: Microscope,
    title: "Research Agent",
    desc: "Intended to conduct deep dives on any topic, synthesizing academic papers and web sources into reports.",
  },
];

const benefits = [
  {
    title: "Version Locking",
    desc: "Agents were designed to lock to specific versions, so workflows would not break when an agent updated.",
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
        description="Agents Store was a planned marketplace for pre-built AI agents within Aitlas — a curated roster of specialists that never opened. The archive below is the design record."
        status={{ label: "Archived", variant: "archived" }}
        projectId="aitlas"
      >
        <ProjectArchiveNotice />
        <div className="flex flex-wrap items-center gap-6 mt-6">
          <Link
            href="#agents"
            className="plastic-label motion-link-subtle hover:text-foreground"
          >
            Read the planned roster
          </Link>
        </div>
      </ProjectHero>

      <ProjectSection id="agents">
        <ProjectFeatures
          label="Archive"
          title="The planned roster."
          description="A curated marketplace of specialized AI agents was the concept — each designed to be MCP-native and version-locked. None of it shipped."
          features={plannedAgents}
          columns={2}
        />
      </ProjectSection>

      <ProjectSection>
        <ProjectFeatures
          label="Design"
          title="How the marketplace was meant to work"
          features={benefits}
          columns={4}
        />
      </ProjectSection>
    </ProjectLayout>
  );
}
