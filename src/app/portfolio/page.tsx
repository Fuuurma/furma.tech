import { EvaluationRoom } from "@/components/portfolio/EvaluationRoom";
import { PortfolioListView } from "@/components/portfolio/PortfolioListView";
import type { Metadata } from "next";
import { getOgImageUrl } from "@/lib/metadata";
import "@/components/portfolio/proof-sheet.css";

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio" },
  title: "Portfolio — Furma.tech",
  description:
    "Games, tools and civic software from a bootstrapped studio. Explore the Furma.tech portfolio.",
  openGraph: {
    title: "Portfolio — Furma.tech",
    description:
      "Games, tools and civic software from a bootstrapped studio. Explore the Furma.tech portfolio.",
    images: [
      getOgImageUrl({
        title: "Portfolio",
        subtitle: "The catalogue of products the studio builds.",
        variant: "route" as "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Portfolio — Furma.tech",
    description:
      "Games, tools and civic software from a bootstrapped studio. Explore the Furma.tech portfolio.",
    images: [
      getOgImageUrl({
        title: "Portfolio",
        subtitle: "The catalogue of products the studio builds.",
        variant: "route" as "product",
      }),
    ],
  },
};

export default function PortfolioPage() {
  return (
    <>
      <EvaluationRoom />
      <PortfolioListView />
    </>
  );
}
