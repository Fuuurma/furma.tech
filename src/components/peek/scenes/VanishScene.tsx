"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRun } from "@/components/peek/use-run";
import { trackEvent } from "@/lib/track-event";
import { useStableReducedMotion } from "@/lib/use-reduced-motion";
import {
  createVanishingGame,
  placeMark,
  type VanishingGameState,
} from "@/lib/vanishing-game";
import { cn } from "@/lib/utils";

const SQUARES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const OPENING = [1, 5, 9, 3, 7, 8, 4] as const;

function reply(state: VanishingGameState): number {
  const free = SQUARES.filter((square) => state.board[square - 1] === null);
  const wins = free.find((square) => placeMark(state, square).outcome === "o-win");
  if (wins) return wins;
  const safe = free.filter((square) => {
    const after = placeMark(state, square);
    return !SQUARES.some((next) => placeMark(after, next).outcome === "x-win");
  });
  const pool = safe.length > 0 ? safe : free;
  return pool[state.moveCount % pool.length];
}

function status(state: VanishingGameState, opening: boolean): string {
  if (state.outcome === "x-win") return "You win.";
  if (state.outcome === "o-win") return "It got you.";
  if (state.outcome === "draw") return "Draw.";
  if (state.lastEvicted.X !== null && opening) return "There goes the first X.";
  return state.turn === "X" ? "Your move." : "Thinking…";
}

export function VanishScene() {
  const still = useStableReducedMotion();
  const [state, setState] = useState(createVanishingGame);
  const [opening, setOpening] = useState(true);
  const finishedRef = useRef(false);
  const visitorRef = useRef(false);
  const stop = useRun(
    OPENING.map((square, index) => [
      700 + index * 480 + (index === OPENING.length - 1 ? 500 : 0),
      () => {
        setState((current) => placeMark(current, square));
        if (index === OPENING.length - 1) {
          window.setTimeout(() => setOpening(false), 900);
        }
      },
    ]),
    !still,
  );

  if (still && !opening && state.outcome === null && state.turn === "O") {
    setState((current) => placeMark(current, reply(current)));
  }

  useEffect(() => {
    if (still || opening || state.outcome !== null || state.turn !== "O") return;
    const id = window.setTimeout(
      () => setState((current) => placeMark(current, reply(current))),
      620,
    );
    return () => window.clearTimeout(id);
  }, [opening, state, still]);

  useEffect(() => {
    if (state.outcome === null || finishedRef.current || !visitorRef.current) {
      return;
    }
    finishedRef.current = true;
    trackEvent("vanishing_game_finish", {
      product: "tic-tac-toe",
      outcome: state.outcome,
    });
  }, [state.outcome]);

  const over = state.outcome !== null;
  const queue = state.turn === "X" ? state.xOrder : state.oOrder;
  const leaving = !over && queue.length === 3 ? queue[0] : null;

  const play = (square: number) => {
    visitorRef.current = true;
    if (opening) {
      stop();
      setOpening(false);
      if (state.turn !== "X") return;
    }
    if (state.turn === "X") setState((current) => placeMark(current, square));
  };

  return (
    <div className="vanish">
      <div className="vanish__board" role="group" aria-label="Board">
        {SQUARES.map((square) => {
          const mark = state.board[square - 1];
          return (
            <button
              key={square}
              type="button"
              className={cn(
                "vanish__square",
                mark && `vanish__square--${mark.toLowerCase()}`,
                state.winningLine?.includes(square) && "vanish__square--won",
              )}
              aria-label={`Square ${square}, ${mark ?? "empty"}${square === leaving ? ", next to vanish" : ""}`}
              aria-disabled={mark !== null || over}
              onClick={() => play(square)}
            >
              <AnimatePresence>
                {mark ? (
                  <motion.svg
                    key={mark}
                    viewBox="0 0 100 100"
                    aria-hidden
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: square === leaving ? 0.32 : 1 }}
                    exit={{ scale: 0.6, opacity: 0, filter: "blur(6px)" }}
                    transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {mark === "X" ? (
                      <path d="M30 30 70 70M70 30 30 70" />
                    ) : (
                      <circle cx="50" cy="50" r="23" />
                    )}
                  </motion.svg>
                ) : null}
              </AnimatePresence>
            </button>
          );
        })}
      </div>
      <div className="peek-say">
        <p aria-live="polite">{status(state, opening)}</p>
        {over ? (
          <button
            type="button"
            className="peek-quiet"
            onClick={() => {
              finishedRef.current = false;
              visitorRef.current = false;
              setState(createVanishingGame());
            }}
          >
            Again
          </button>
        ) : null}
      </div>
    </div>
  );
}
