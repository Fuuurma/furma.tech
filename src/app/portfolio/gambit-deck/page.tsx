import type { Metadata } from "next";
import localFont from "next/font/local";
import { PeekPage } from "@/components/peek/PeekPage";
import { GambitScene } from "@/components/peek/scenes/GambitScene";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("gambit-deck");

const syneDisplay = localFont({
  src: "../../fonts/peek/syne.woff2",
  variable: "--peek-display",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  alternates: { canonical: "/portfolio/gambit-deck" },
  title: "Gambit Deck — Furma.tech",
  description:
    "Chess meets cards: each turn draws a card, plays it, and makes chess moves from the card's effect. Guest-first — no account to take a turn.",
  openGraph: {
    title: "Gambit Deck",
    description:
      "Chess meets cards. Draw a card, play it, move by its effect. Play a hand without an account.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Gambit Deck",
        subtitle: "Chess, with cards",
        variant: "product",
      }),
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Gambit Deck",
    description:
      "Chess meets cards. Draw a card, play it, move by its effect. Play a hand without an account.",
    images: [
      shareImage,
      getOgImageUrl({
        title: "Gambit Deck",
        subtitle: "Chess, with cards",
        variant: "product",
      }),
    ],
  },
};

export default function Page() {
  return (
    <PeekPage
      projectId="gambit-deck"
      line="Chess, but the cards decide how you move."
      state="Open to everyone. The rules are settled; the deck is still being tuned."
      openLabel="Play it"
      fontClassName={syneDisplay.variable}
    >
      <GambitScene />
    </PeekPage>
  );
}
