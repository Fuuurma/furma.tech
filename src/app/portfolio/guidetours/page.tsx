import type { Metadata } from "next";
import {
  Globe,
  Calendar,
  MapPin,
  Target,
  TrendingUp,
  Shield,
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
  title: "GuideTours — Tour Operator Platform | Furma.tech",
  description:
    "GuideTours was a planned multi-tenant SaaS platform for tour operators — CRM, staff scheduling, and OTA integrations. Archived; kept for existing links.",
  openGraph: {
    title: "GuideTours",
    description:
      "A planned multi-tenant SaaS platform for tour operators. Archived.",
    images: [
      getOgImageUrl({
        title: "GuideTours",
        subtitle: "Tour Operator Platform",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: Globe,
    title: "Multi-Platform Sync",
    desc: "Designed to connect Viator, GetYourGuide, Airbnb Experiences, TripAdvisor, Klook, Booking.com, and Expedia — real-time availability was the goal.",
  },
  {
    icon: Calendar,
    title: "Smart Calendar",
    desc: "Meant to prevent double-booking: day, week, and month views with availability updates across connected platforms.",
  },
  {
    icon: MapPin,
    title: "Route Management",
    desc: "Planned route planning with stops, logistics optimization, fleet assignments, and tracking.",
  },
  {
    icon: Target,
    title: "CRM & Guest Profiles",
    desc: "Intended customer lifecycle management — loyalty programs, VIP upgrades, segmentation, and export.",
  },
  {
    icon: TrendingUp,
    title: "Staff Scheduling",
    desc: "Designed for guide management, tour scheduling, vacation approval workflows, and shift management.",
  },
  {
    icon: Shield,
    title: "Stripe Payments",
    desc: "A planned factory pattern for multiple payment providers, with secure checkout and reconciliation.",
  },
];

const integrations = [
  { name: "Viator", desc: "Millions of travelers worldwide" },
  { name: "GetYourGuide", desc: "Europe's largest tour marketplace" },
  { name: "Airbnb", desc: "Experiences & guest reach" },
  { name: "TripAdvisor", desc: "Vast audience & reviews" },
  { name: "Klook", desc: "Asia-Pacific travel activities" },
  { name: "Booking.com", desc: "Global accommodation & tours" },
];

export default function GuideToursPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Tourism"
        title="GuideTours"
        description="GuideTours was a planned multi-tenant SaaS platform for tour operators — CRM, staff scheduling, real-time availability, and OTA integrations. It never shipped; the archive below is the design record."
        status={{ label: "Archived", variant: "archived" }}
        projectId="guidetours"
      >
        <ProjectArchiveNotice />
      </ProjectHero>

      <ProjectSection>
        <ProjectFeatures
          label="Archive"
          title="What it was"
          description="The feature set as it stood when the project was last active."
          features={features}
        />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="Archive"
          title="The marketplaces it was meant to reach"
          description="The OTA roster the platform was designed to sync with — planned integrations, not live connections."
        />
        <StaggerReveal className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-px bg-foreground/10 border border-foreground/10">
          {integrations.map((integration) => (
            <div
              key={integration.name}
              className="motion-card bg-background p-6"
            >
              <h3 className="font-sans text-body font-semibold tracking-tight mb-2">
                {integration.name}
              </h3>
              <p className="font-mono text-meta text-foreground/60 leading-relaxed">
                {integration.desc}
              </p>
            </div>
          ))}
        </StaggerReveal>
      </ProjectSection>
    </ProjectLayout>
  );
}
