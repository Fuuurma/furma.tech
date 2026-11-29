import type { Metadata } from "next";
import {
  Calendar,
  MapPin,
  Users,
  BarChart3,
  Clock,
  Shield,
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
  title: "restauManager — Restaurant Management | Furma.tech",
  description:
    "restauManager was a planned restaurant operations platform — TheFork integration, floor plans, reservations, and staff coordination. Archived; kept for existing links.",
  openGraph: {
    title: "restauManager",
    description:
      "A planned restaurant operations platform with TheFork integration. Archived.",
    images: [
      getOgImageUrl({
        title: "restauManager",
        subtitle: "Restaurant Management",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: Calendar,
    title: "TheFork Integration",
    desc: "Designed to sync reservations with TheFork in real time — double-booking prevention and no manual entry were the goals.",
  },
  {
    icon: MapPin,
    title: "Floor Plan Editor",
    desc: "An interactive drag-and-drop floor plan was planned: assign tables, track occupancy, and optimize seating.",
  },
  {
    icon: Users,
    title: "Staff Coordination",
    desc: "Meant to assign sections, track service progress, and keep the team in sync.",
  },
  {
    icon: BarChart3,
    title: "Analytics Dashboard",
    desc: "Planned to track covers, revenue, peak hours, and customer preferences.",
  },
  {
    icon: Clock,
    title: "Reservation Management",
    desc: "Designed to gather reservations in one place — filter by date, time, or party size, with automatic confirmations.",
  },
  {
    icon: Shield,
    title: "Customer Database",
    desc: "Intended to build customer profiles — preferences, allergies, visit history — for personalized service.",
  },
];

export default function RestauManagerPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Hospitality"
        title="restauManager"
        description="restauManager was a planned restaurant operations platform — TheFork integration, an interactive floor plan, staff coordination, and analytics — designed for busy service. It never shipped; the archive below is the design record."
        status={{ label: "Archived", variant: "archived" }}
        projectId="restauramanager"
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
    </ProjectLayout>
  );
}
