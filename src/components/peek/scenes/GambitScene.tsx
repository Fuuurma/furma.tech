"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDownUp } from "lucide-react";
import { useRun } from "@/components/peek/use-run";
import { trackEvent } from "@/lib/track-event";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

type Square = readonly [x: number, y: number];
interface Table {
  king: Square;
  left: Square;
  right: Square;
  flipped?: boolean;
  mate?: boolean;
}

const START: Table = { king: [4, 0], left: [0, 3], right: [7, 2] };

const CARDS = [
  {
    id: "one",
    ink: "yellow",
    face: "1",
    name: "1: one move",
    steps: [
      { ...START, right: [7, 0] },
      { ...START, right: [7, 0], king: [3, 1] },
    ],
    say: "Check. But one move lets the king run.",
  },
  {
    id: "two",
    ink: "blue",
    face: "2",
    name: "2: two moves",
    steps: [
      { ...START, left: [0, 1] },
      { ...START, left: [0, 1], right: [7, 0] },
      { ...START, left: [0, 1], right: [7, 0], mate: true },
    ],
    say: "Two moves. Checkmate.",
  },
  {
    id: "flip",
    ink: "green",
    face: "flip",
    name: "Flip: swap colours",
    steps: [
      { ...START, flipped: true },
      { ...START, flipped: true, king: [3, 1] },
    ],
    say: "Colours swap. Now you are the king. Run.",
  },
] as const satisfies readonly {
  id: string;
  ink: string;
  face: string;
  name: string;
  steps: readonly Table[];
  say: string;
}[];

type Card = (typeof CARDS)[number];

const ROOK = (
  <>
    <rect x="16" y="104" width="68" height="16" rx="6" />
    <rect x="25" y="91" width="50" height="14" rx="6" />
    <path d="M36 48 31 92H69L64 48Z" />
    <path d="M24 14H38V24H43V14H57V24H62V14H76V42L66 50H34L24 42Z" />
  </>
);

const KING = (
  <>
    <rect x="16" y="104" width="68" height="16" rx="6" />
    <rect x="25" y="91" width="50" height="14" rx="6" />
    <path d="M39 60C39 74 33 84 29 92H71C67 84 61 74 61 60Z" />
    <path d="M27 32C36 24 44 27 50 33C56 27 64 24 73 32C79 40 72 52 65 61H35C28 52 21 40 27 32Z" />
    <path d="M46 4H54V11H61V19H54V29H46V19H39V11H46Z" />
  </>
);

function Man({ at, light, fallen, children }: { at: Square; light: boolean; fallen?: boolean; children: React.ReactNode }) {
  return (
    <motion.span
      className="gambit__man"
      initial={false}
      animate={{ x: `${at[0] * 100}%`, y: `${at[1] * 100}%` }}
      transition={{ type: "spring", stiffness: 210, damping: 25 }}
    >
      <motion.svg
        viewBox="0 0 100 124"
        aria-hidden
        className={cn("gambit__shape", light && "gambit__shape--light")}
        initial={false}
        animate={{ rotate: fallen ? 84 : 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 11 }}
      >
        {children}
      </motion.svg>
    </motion.span>
  );
}

function CardFace({ face }: { face: string }) {
  const corner =
    face === "flip" ? (
      <ArrowDownUp x="10" y="12" width="13" height="13" strokeWidth="2.5" fill="none" />
    ) : (
      <text x="17" y="25" fontSize="15">{face}</text>
    );
  return (
    <svg viewBox="0 0 100 140" aria-hidden fill="currentColor" textAnchor="middle" fontWeight="800">
      <rect x="6" y="6" width="88" height="128" rx="6" fill="none" stroke="currentColor" strokeOpacity="0.28" />
      {corner}
      <g transform="rotate(180 50 70)">{corner}</g>
      {face === "flip" ? (
        <ArrowDownUp x="25" y="45" width="50" height="50" strokeWidth="2.5" fill="none" />
      ) : (
        <text x="50" y="91" fontSize="60">{face}</text>
      )}
    </svg>
  );
}

export function GambitScene() {
  const still = useStableReducedMotion();
  const [table, setTable] = useState<Table>(START);
  const [held, setHeld] = useState<Card["id"] | null>(null);
  const [say, setSay] = useState("White to move. Which card wins?");
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const later = (delay: number, run: () => void) => {
    if (still) {
      run();
      return;
    }
    timers.current.push(window.setTimeout(run, delay));
  };

  const play = (card: Card) => {
    clear();
    setTable(START);
    setHeld(card.id);
    setSay(card.name);
    card.steps.forEach((step, index) => later(480 + index * 720, () => setTable(step)));
    later(480 + (card.steps.length - 1) * 720, () => setSay(card.say));
  };

  const stop = useRun(
    [
      [1300, () => play(CARDS[0])],
      [
        5200,
        () => {
          setTable(START);
          setHeld(null);
          setSay("Your turn. Which card wins?");
        },
      ],
    ],
    !still,
  );

  const light = Boolean(table.flipped);
  return (
    <div className="gambit">
      <div
        className={cn("gambit__board", table.mate && "gambit__board--mate")}
        role="img"
        aria-label="The top of a chess board: two rooks hunt a lone king"
      >
        <Man at={table.left} light={!light}>{ROOK}</Man>
        <Man at={table.right} light={!light}>{ROOK}</Man>
        <Man at={table.king} light={light} fallen={table.mate}>{KING}</Man>
      </div>
      <p className="gambit__say" aria-live="polite">{say}</p>
      <div className="gambit__hand" role="group" aria-label="Your hand">
        {CARDS.map((card, index) => (
          <motion.button
            key={card.id}
            type="button"
            className={cn("gambit__card", `gambit__card--${card.ink}`)}
            aria-label={`Play ${card.name}`}
            aria-pressed={held === card.id}
            initial={{ y: 120, opacity: 0 }}
            animate={{
              y: held === card.id ? -16 : 0,
              opacity: held && held !== card.id ? 0.82 : 1,
              rotate: held === card.id ? 0 : (index - 1) * 4,
            }}
            whileHover={{ y: -16, opacity: 1, rotate: 0 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 280, damping: 24 }}
            onClick={() => {
              stop();
              trackEvent("gambit_own_position_move", { card: card.id });
              play(card);
            }}
          >
            <CardFace face={card.face} />
          </motion.button>
        ))}
      </div>
    </div>
  );
}
