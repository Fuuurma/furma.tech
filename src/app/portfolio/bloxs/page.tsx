import type { Metadata } from "next";
import localFont from "next/font/local";
import { PeekPage } from "@/components/peek/PeekPage";
import { StackScene } from "@/components/peek/scenes/StackScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("bloxs");

const geistDisplay = localFont({
  src: "../../fonts/peek/geist.woff2",
  variable: "--peek-display",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/bloxs" },
  title: "Bloxs — Furma.tech",
  description:
    "A component library built the other way round: every piece is studied from a named source, rebuilt from scratch, and shipped with its provenance.",
  openGraph: {
    title: "Bloxs",
    description:
      "Components studied from a named source, rebuilt from scratch, shipped with provenance. Prototype.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Bloxs",
        subtitle: "React components you own",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bloxs",
    description:
      "Components studied from a named source, rebuilt from scratch, shipped with provenance. Prototype.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Bloxs",
        subtitle: "React components you own",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage projectId="bloxs" fontClassName={geistDisplay.variable}>
      <StackScene />
    </PeekPage>
  );
}
