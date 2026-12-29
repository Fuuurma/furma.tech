import type { Metadata } from "next";
import localFont from "next/font/local";
import { PeekPage } from "@/components/peek/PeekPage";
import { RailScene } from "@/components/peek/scenes/RailScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("putarenfe");

const geistDisplay = localFont({
  src: "../../fonts/peek/geist.woff2",
  variable: "--peek-display",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/putarenfe" },
  title: "Puta Renfe — Furma.tech",
  description:
    "Puta Renfe's panel is open on bundled official data: how late Renfe trains really run, each figure with its source.",
  openGraph: {
    title: "Puta Renfe",
    description:
      "In development: a Renfe reliability dashboard measured from the operator's own open-data feeds.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Puta Renfe",
        subtitle: "Measured, not complained about",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Puta Renfe",
    description:
      "In development: a Renfe reliability dashboard measured from the operator's own open-data feeds.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Puta Renfe",
        subtitle: "Measured, not complained about",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="putarenfe"
      line="How late do Spanish trains really run?"
      state="Open on bundled official data. The live train feeds are off."
      fontClassName={geistDisplay.variable}
    >
      <RailScene />
    </PeekPage>
  );
}
