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
  ProjectTrustRow,
  ProjectArchiveNotice,
} from "@/components/ui/ProjectLayout";
import { getOgImageUrl } from "@/lib/metadata";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "restauManager — Restaurant Management | Furma.tech",
  description:
    "Complete restaurant management platform with TheFork integration. Floor plans, reservations, and staff coordination.",
  openGraph: {
    title: "restauManager",
    description:
      "Complete restaurant management platform with TheFork integration.",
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
    desc: "Real-time sync with TheFork. Reservations appear instantly. No more double bookings or manual entry.",
  },
  {
    icon: MapPin,
    title: "Floor Plan Editor",
    desc: "Interactive drag-and-drop floor plan. Assign tables, track occupancy, and optimize seating in real-time.",
  },
  {
    icon: Users,
    title: "Staff Coordination",
    desc: "Assign sections, track service progress, and communicate with your team. Everyone stays in sync.",
  },
  {
    icon: BarChart3,
    title: "Analytics Dashboard",
    desc: "Track covers, revenue, peak hours, and customer preferences. Data-driven decisions for your restaurant.",
  },
  {
    icon: Clock,
    title: "Reservation Management",
    desc: "View all reservations in one place. Filter by date, time, or party size. Send confirmations automatically.",
  },
  {
    icon: Shield,
    title: "Customer Database",
    desc: "Build your customer profile database. Track preferences, allergies, and visit history for personalized service.",
  },
];

export default function RestauManagerPage() {
  return (
    <ProjectLayout>
      <ProjectHero
        label="Hospitality"
        title="restauManager"
        description="Complete restaurant management platform with TheFork integration. Floor plans, reservations, staff coordination, and analytics. Built for busy service, designed to scale."
        status={{ label: "Archived", variant: "archived" }}
        projectId="restauramanager"
      >
        <ProjectArchiveNotice />
        <ProjectTrustRow items={["TheFork ready", "EU based", "GDPR compliant"]} />
      </ProjectHero>

      <ProjectSection>
        <ProjectFeatures label="Features" title="Everything you need" features={features} />
      </ProjectSection>
    </ProjectLayout>
  );
}
