import type { Metadata } from "next";
import { Bot, Link2, MonitorPlay, Radio, ShieldCheck, Swords } from "lucide-react";
import {
  ProjectLayout,
  ProjectHero,
  ProjectSection,
  ProjectSectionHeader,
  ProjectFeatures,
  ProjectTrustRow,
  ProjectCTA,
} from "@/components/ui/ProjectLayout";
import { BetaChallengeNote } from "@/components/portfolio/BetaChallengeNote";
import { PortfolioExampleContinuation, TryWriteLink } from "@/components/portfolio/PortfolioExamples";
import { TttHandout } from "@/components/portfolio/TttHandout";
import { VanishingGame } from "@/components/portfolio/VanishingGame";
import { VanishingPuzzles } from "@/components/portfolio/VanishingPuzzles";
import { VanishingTurn } from "@/components/portfolio/VanishingTurn";
import { liveUrlFor } from "@/lib/home-projects";
import { getOgImageUrl } from "@/lib/metadata";
import { getProductScreenShareImage } from "@/lib/product-screens";

const shareImage = getProductScreenShareImage("tic-tac-toe");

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

const modes = [
  {
    icon: Radio,
    title: "Quick match",
    desc: "A shared relay pairs you with the next player who asks for a game. No account, no lobby screen, no friend list to build first.",
  },
  {
    icon: Link2,
    title: "Private room",
    desc: "Host-first: one player opens a room, the other joins with the link. The host holds the rules, so a room cannot drift from the game.",
  },
  {
    icon: MonitorPlay,
    title: "Two on one device",
    desc: "Pass the same screen back and forth. The fastest way to learn the vanish rule, and the only mode that needs no network at all.",
  },
  {
    icon: Bot,
    title: "Three opponents",
    desc: "Easy plays a weighted random with a centre-and-corner lean; Normal is a depth-4 eviction-aware minimax; Hard is depth-8 with cycle protection, so it does not lose to a repeat loop.",
  },
];

const underneath = [
  {
    icon: Swords,
    title: "The rule is the strategy",
    desc: "Three pieces, always. Your fourth move deletes your first — so every threat you build is also a piece you are about to lose. Wins come from forks the vanish reopens, not from holding a line.",
  },
  {
    icon: ShieldCheck,
    title: "A guest is a player",
    desc: "Identity is generated on the device and kept there. Nothing asks for an email before the first move, and playing as a guest is the whole product, not a trial of it.",
  },
];

const LIVE = liveUrlFor("tic-tac-toe");

export default function TicTacToePage() {
  return (
    <ProjectLayout live={{ href: LIVE, label: "Play" }}>
      <ProjectHero
        label="Games"
        title="Tic-Tac-Toe Disappear"
        description="Three pieces each. Place a fourth and your oldest one vanishes. The board you build is the board you lose — a finished, live variant of the game you already know, playable in the browser without an account."
        status={{ label: "Beta", variant: "beta" }}
        projectId="tic-tac-toe"
      >
        <p className="pt-5 m-0">
          <a
            href={LIVE}
            target="_blank"
            rel="noreferrer"
            aria-label="Play a game (opens in a new tab)"
            className="plastic-open"
          >
            <span>Play a game</span>
            <span aria-hidden className="plastic-open__arrow">
              ↗
            </span>
          </a>
        </p>
        <ProjectTrustRow items={["React 19", "Vite", "Cloudflare"]} />
      </ProjectHero>

      <ProjectSection id="example" className="scroll-mt-24">
        <ProjectSectionHeader
          label="The rule"
          title="Hold three. Lose one to place another."
          description="Nothing else changes: same board, same lines, same win. What changes is that a threat has a lifetime — and the countdown starts the moment you make it."
        />
        <VanishingTurn />
        <div className="mt-14 border-t border-foreground/15 pt-10">
          <h3 className="plastic-headline m-0 text-[clamp(22px,3.2vw,30px)]">
            Three endgame puzzles
          </h3>
          <VanishingPuzzles />
        </div>
        <div className="mt-14 border-t border-foreground/15 pt-10">
          <h3 className="plastic-headline m-0 text-[clamp(22px,3.2vw,30px)]">
            Play a full game
          </h3>
          <VanishingGame />
        </div>
        <TttHandout />
        <PortfolioExampleContinuation exampleId="tic-tac-toe" />
        <TryWriteLink exampleId="tic-tac-toe" />
        <BetaChallengeNote productId="tic-tac-toe" />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="Modes"
          title="Four ways to play"
          description="Every one of them works in the browser, on a phone, with nothing to install and no account to make first."
        />
        <div className="mt-10">
          <ProjectFeatures features={modes} columns={2} />
        </div>
      </ProjectSection>

      <ProjectSection>
        <ProjectFeatures
          label="Design"
          title="Why it is built this way"
          features={underneath}
          columns={2}
        />
      </ProjectSection>

      <ProjectSection variant="muted">
        <ProjectSectionHeader
          label="Under the hood"
          title="A small game, built properly"
          description="The engine is pure TypeScript with no React in it, so the rules and the AI are tested without a browser; the online room is a Durable Object relay; the whole thing is a static build on Cloudflare Pages."
        />
        <ProjectTrustRow
          items={[
            "React 19 · Vite 8 · TypeScript",
            "Cloudflare Workers + Durable Objects",
            "Self-play tested AI",
            "No account, no tracking",
          ]}
        />
      </ProjectSection>

      <ProjectCTA
        title="Three pieces. Make them count."
        description="It is live and free to play: quick match against a stranger, a private room with a friend, or the Hard AI if you want to be told the truth about your forks."
        primaryHref={LIVE}
        primaryLabel="Play Tic-Tac-Toe Disappear"
        secondaryHref="/#contact?interest=tic-tac-toe"
        secondaryLabel="Write about Tic-Tac-Toe"
      />
    </ProjectLayout>
  );
}
