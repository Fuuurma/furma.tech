import type { Metadata } from "next";
import localFont from "next/font/local";
import { PeekPage } from "@/components/peek/PeekPage";
import { VanishScene } from "@/components/peek/scenes/VanishScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("tic-tac-toe");

const syneDisplay = localFont({
  src: "../../fonts/peek/syne.woff2",
  variable: "--peek-display",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/tic-tac-toe-disappear" },
  title: "Tic-Tac-Toe Disappear — Furma.tech",
  description:
    "Three pieces each. Place a fourth and your oldest vanishes. A finished, live tic-tac-toe variant with quick match, private rooms, local play and three AI levels. No account needed.",
  openGraph: {
    title: "Tic-Tac-Toe Disappear",
    description:
      "Three pieces each, the oldest vanishes on your fourth. Quick match, private rooms, local play and three AI levels.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Tic-Tac-Toe",
        subtitle: "Disappear",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tic-Tac-Toe Disappear",
    description:
      "Three pieces each, the oldest vanishes on your fourth. Quick match, private rooms, local play and three AI levels.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Tic-Tac-Toe",
        subtitle: "Disappear",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="tic-tac-toe"
      line="Your fourth move erases your first."
      state="Open to everyone. No account, on any phone or computer."
      openLabel="Play it"
      fontClassName={syneDisplay.variable}
    >
      <VanishScene />
    </PeekPage>
  );
}
