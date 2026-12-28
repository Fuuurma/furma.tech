"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownUp, Ban } from "lucide-react";
import { useRun } from "@/components/peek/use-run";
import { cn } from "@/lib/utils";

type Side = "white" | "black";
interface Piece {
  id: string;
  glyph: string;
  side: Side;
  x: number;
  y: number;
}

const BACK = ["♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜"];
const MOVES = [
  [4, 6, 4, 4],
  [6, 7, 5, 5],
  [5, 7, 2, 4],
  [3, 6, 3, 5],
  [1, 7, 2, 5],
  [2, 7, 4, 5],
  [7, 6, 7, 5],
] as const;

const CARDS = [
  { id: "three", ink: "blue", face: "3", moves: 3, say: "3. Make up to three moves." },
  { id: "reverse", ink: "green", face: "reverse", moves: 1, say: "Reverse. The armies swap sides." },
  { id: "skip", ink: "red", face: "skip", moves: 1, say: "Skip. Move, then Black loses a turn." },
  { id: "one", ink: "yellow", face: "1", moves: 1, say: "1. One move. Make it count." },
] as const;

type CardId = (typeof CARDS)[number]["id"];

function opening(): Piece[] {
  return (["black", "white"] as const).flatMap((side) =>
    BACK.flatMap((glyph, x) => [
      { id: `${side}-back-${x}`, glyph, side, x, y: side === "white" ? 7 : 0 },
      { id: `${side}-pawn-${x}`, glyph: "♟", side, x, y: side === "white" ? 6 : 1 },
    ]),
  );
}

function step(pieces: Piece[]): Piece[] {
  const at = (x: number, y: number) =>
    pieces.find((piece) => piece.x === x && piece.y === y);
  const move = MOVES.find(
    ([fx, fy, tx, ty]) => at(fx, fy)?.side === "white" && !at(tx, ty),
  );
  if (!move) return pieces;
  const [fx, fy, tx, ty] = move;
  return pieces.map((piece) =>
    piece.x === fx && piece.y === fy ? { ...piece, x: tx, y: ty } : piece,
  );
}

function reversed(pieces: Piece[]): Piece[] {
  return pieces.map((piece) => ({
    ...piece,
    side: piece.side === "white" ? "black" : "white",
    y: 7 - piece.y,
  }));
}

function CardFace({ face }: { face: string }) {
  const Icon = face === "skip" ? Ban : face === "reverse" ? ArrowDownUp : null;
  return (
    <svg viewBox="0 0 100 140" aria-hidden fill="currentColor" textAnchor="middle" fontWeight="800">
      <rect x="6" y="6" width="88" height="128" rx="6" fill="none" stroke="currentColor" strokeOpacity="0.28" />
      {Icon ? (
        <>
          <Icon x="10" y="12" width="12" height="12" strokeWidth="2.5" fill="none" />
          <Icon x="27" y="44" width="46" height="46" strokeWidth="2.5" fill="none" />
        </>
      ) : (
        <>
          <text x="16" y="24" fontSize="14">{face}</text>
          <text x="50" y="89" fontSize="58">{face}</text>
        </>
      )}
    </svg>
  );
}

export function GambitScene() {
  const [pieces, setPieces] = useState(opening);
  const [played, setPlayed] = useState<readonly CardId[]>([]);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState("Play a card.");
  const hand = CARDS.filter((card) => !played.includes(card.id));

  const play = (card: (typeof CARDS)[number]) => {
    if (busy || played.includes(card.id)) return;
    setBusy(true);
    setPlayed((current) => [...current, card.id]);
    setSay(card.say);
    const lead = card.id === "reverse" ? 1000 : 260;
    if (card.id === "reverse") window.setTimeout(() => setPieces(reversed), 240);
    for (let i = 0; i < card.moves; i += 1) {
      window.setTimeout(() => setPieces(step), lead + i * 460);
    }
    window.setTimeout(() => setBusy(false), lead + card.moves * 460);
  };

  const stop = useRun([[1100, () => play(CARDS[0])]], true);

  const deal = () => {
    setPieces(opening());
    setPlayed([]);
    setSay("Play a card.");
  };

  return (
    <div className="gambit">
      <div className="gambit__table">
        <div className="gambit__board" role="img" aria-label="Chess board">
          {pieces.map((piece) => (
            <span
              key={piece.id}
              className={cn("gambit__piece", `gambit__piece--${piece.side}`)}
              style={{ transform: `translate(${piece.x * 100}%, ${piece.y * 100}%)` }}
            >
              {`${piece.glyph}\uFE0E`}
            </span>
          ))}
        </div>
      </div>
      <div className="gambit__hand" role="group" aria-label="Your hand">
        <AnimatePresence mode="popLayout">
          {hand.map((card, index) => {
            const turn = (index - (hand.length - 1) / 2) * 7;
            return (
              <motion.button
                key={card.id}
                type="button"
                layout
                className={cn("gambit__card", `gambit__card--${card.ink}`)}
                aria-label={`Play ${card.say}`}
                aria-disabled={busy}
                initial={{ y: 160, opacity: 0, rotate: 0 }}
                animate={{ y: Math.abs(turn) * 1.6, opacity: 1, rotate: turn }}
                whileHover={{ y: -26, rotate: 0, scale: 1.06 }}
                whileFocus={{ y: -26, rotate: 0, scale: 1.06 }}
                exit={{ y: -240, opacity: 0, scale: 0.7, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 24, delay: played.length === 0 ? index * 0.06 : 0 }}
                onClick={() => {
                  stop();
                  play(card);
                }}
              >
                <CardFace face={card.face} />
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="peek-say">
        <p aria-live="polite">{say}</p>
        {hand.length === 0 && !busy ? (
          <button type="button" className="peek-quiet" onClick={deal}>
            Deal again
          </button>
        ) : null}
      </div>
    </div>
  );
}
