import type { Metadata } from "next";
import { Layers, Swords, UserCheck } from "lucide-react";
import { GambitDeckHero } from "@/components/heroes/GambitDeckHero";
import { BetaChallengeNote } from "@/components/portfolio/BetaChallengeNote";
import { GambitOwnPosition } from "@/components/portfolio/GambitOwnPosition";
import { GambitPuzzles } from "@/components/portfolio/GambitPuzzles";
import { GambitRuleSheet } from "@/components/portfolio/GambitRuleSheet";
import { GambitTurn } from "@/components/portfolio/GambitTurn";
import { PortfolioExampleContinuation, TryWriteLink } from "@/components/portfolio/PortfolioExamples";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectSectionHeader,
  ProjectFeatures,
  ProjectCTA,
} from "@/components/ui/ProjectLayout";
import { GambitChallengeNote } from "@/components/portfolio/GambitChallengeNote";
import { liveUrlFor } from "@/lib/home-projects";
import { getOgImageUrl } from "@/lib/metadata";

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
      getOgImageUrl({
        title: "Gambit Deck",
        subtitle: "Chess, with cards",
        variant: "product",
      }),
    ],
  },
};

const features = [
  {
    icon: Layers,
    title: "A card for every turn",
    desc: "Each turn draws a card and plays it; the card decides what the board allows. The deck is the rules.",
  },
  {
    icon: Swords,
    title: "Chess underneath",
    desc: "The board is a chessboard and the pieces move like chess pieces — the cards change what a move is worth.",
  },
  {
    icon: UserCheck,
    title: "Guest first",
    desc: "Open the deck and take a turn without signing up. An account is for keeping your history, not for starting.",
  },
];

const LIVE = liveUrlFor("gambit-deck");

export default function GambitDeckPage() {
  return (
    <ProjectLayout live={{ href: LIVE, label: "Play" }}>
      <ProjectHero
        label="Games"
        title="Gambit Deck"
        description="Chess meets cards: each turn draws a card, plays it, and makes chess moves based on the card's effect. Live in public beta and free to try as a guest — no account, no download."
        status={{ label: "Beta", variant: "beta" }}
        visual={
          <figure className="m-0">
            <GambitDeckHero className="w-full h-full max-h-[min(100%,420px)] object-contain" />
            <figcaption className="plastic-label mt-2 opacity-80">
              Concept visual — illustrative mock, not a product screenshot
            </figcaption>
          </figure>
        }
      >
        <p className="mt-6">
          <a
            href={LIVE}
            target="_blank"
            rel="noreferrer"
            aria-label="Play it — beta (opens in a new tab)"
            className="plastic-open"
          >
            <span>Play it — beta</span>
            <span aria-hidden className="plastic-open__arrow">
              ↗
            </span>
          </a>
        </p>
      </ProjectHero>

      <ProjectSection>
        <ProjectFeatures label="Rules" title="How a turn works" features={features} />
      </ProjectSection>

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="Try the rule"
          title="Draw a card. Play the move it allows."
          description="A local example on this page, not the live game: draw a card and play the one chess move it allows, in place."
        />
        <GambitTurn />
        <GambitRuleSheet />
        <GambitOwnPosition />
        <GambitPuzzles />
        <PortfolioExampleContinuation exampleId="gambit-deck" />
        <TryWriteLink exampleId="gambit-deck" />
        <BetaChallengeNote productId="gambit-deck" />
      </ProjectSection>

      <div className="border-b border-foreground/10 bg-background px-6 py-10 md:px-12 md:py-14">
        <div className="mx-auto max-w-[1280px]">
          <GambitChallengeNote />
        </div>
      </div>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="State"
          title="Public beta"
          description="The game is live and playable. Balance, the deck and the matchmaking relay are still moving; the rules are the part that is settled."
        />
        <p className="plastic-paragraph max-w-[62ch]">
          Being a beta means exactly this: the game works and is open, and it can
          change between sessions. If a hand behaves differently than it did last
          week, that is the deck being tuned, not your browser.
        </p>
      </ProjectSection>

      <ProjectCTA
        title="Take a hand"
        description="Open the deck in the browser and play a turn — no account needed."
        primaryHref={LIVE}
        primaryLabel="Play Gambit Deck"
        secondaryHref="/#contact?interest=gambit-deck"
        secondaryLabel="Write about Gambit Deck"
      />
    </ProjectLayout>
  );
}
