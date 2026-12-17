"use client";

import { useRef, useState } from "react";
import {
  createStartingState,
  tryMove,
  type VanishingState,
} from "@/lib/vanishing-turn";

const SQUARES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function outcomeText(state: VanishingState): string {
  if (state.outcome === null || state.evicted === null || state.winningLine === null && state.outcome === "win") {
    return "";
  }
  const held = state.xOrder.join(", ");
  if (state.outcome === "win") {
    return `Square ${state.evicted} vanished. X now holds squares ${held} — the line through ${state.winningLine?.join(", ")} is complete. X wins.`;
  }
  if (state.outcome === "false-win") {
    return `Square ${state.evicted} vanished, so the line breaks: X holds squares ${held} and no line is complete. The vanishing mark was the one this move needed.`;
  }
  return `Square ${state.evicted} vanished. X holds squares ${held} — no line is complete.`;
}

export function VanishingTurn() {
  const [state, setState] = useState<VanishingState>(createStartingState);
  const tryAgainRef = useRef<HTMLButtonElement>(null);
  const firstChoiceRef = useRef<HTMLButtonElement>(null);
  const resolved = state.choice !== null;

  const choose = (square: number) => {
    const next = tryMove(state, square);
    if (next === state) return;
    setState(next);
    requestAnimationFrame(() => tryAgainRef.current?.focus());
  };

  const reset = () => {
    setState(createStartingState());
    requestAnimationFrame(() => firstChoiceRef.current?.focus());
  };

  return (
    <div className="mt-10">
      <p className="plastic-paragraph m-0 max-w-[560px] text-foreground/80">
        X holds squares 1, 2 and 5; O holds 4, 6 and 9. It is X to move — the
        fourth X. Which move wins for X? Placing it makes the oldest X, at
        square 1, vanish before the line is checked. The empty squares are 3,
        7 and 8.
      </p>
      <div
        role="group"
        aria-label={
          resolved
            ? "Tic-tac-toe position after the move"
            : "Tic-tac-toe position, X to move"
        }
        className="mt-6 grid w-full max-w-[340px] grid-cols-3 gap-2"
      >
        {SQUARES.map((square) => {
          const mark = state.board[square - 1] ?? null;
          const isOldest =
            !resolved && mark === "X" && square === state.xOrder[0];
          const isReopened = resolved && square === state.evicted;
          const inLine = state.winningLine?.includes(square) ?? false;
          const cellClass = `relative flex aspect-square items-center justify-center border border-foreground/25${
            isOldest || isReopened ? " border-dashed" : ""
          }`;
          const content = (
            <>
              <span
                aria-hidden
                className="plastic-label absolute left-2 top-1.5"
              >
                {square}
              </span>
              {mark !== null ? (
                <span
                  aria-hidden
                  className={`plastic-headline text-[clamp(28px,9vw,40px)] leading-none${
                    inLine ? " underline decoration-2 underline-offset-8" : ""
                  }`}
                >
                  {mark}
                </span>
              ) : null}
              {isOldest ? (
                <span
                  aria-hidden
                  className="plastic-label absolute bottom-1.5 left-2"
                >
                  oldest
                </span>
              ) : null}
              {isReopened ? (
                <span
                  aria-hidden
                  className="plastic-label absolute bottom-1.5 left-2"
                >
                  reopened
                </span>
              ) : null}
            </>
          );
          if (!resolved && mark === null) {
            return (
              <button
                key={square}
                type="button"
                ref={square === 3 ? firstChoiceRef : undefined}
                onClick={() => choose(square)}
                aria-label={`Square ${square}: empty, place X`}
                className={`${cellClass} w-full cursor-pointer hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset`}
              >
                {content}
              </button>
            );
          }
          return (
            <div
              key={square}
              role="img"
              aria-label={
                mark !== null
                  ? `Square ${square}: ${mark}${isOldest ? ", oldest mark" : ""}`
                  : `Square ${square}: empty${isReopened ? ", reopened by the vanish" : ""}`
              }
              className={cellClass}
            >
              {content}
            </div>
          );
        })}
      </div>
      <p
        role="status"
        aria-live="polite"
        className="plastic-paragraph mt-6 min-h-[1.6em] max-w-[560px] text-foreground/80"
      >
        {outcomeText(state)}
      </p>
      {resolved ? (
        <button
          ref={tryAgainRef}
          type="button"
          onClick={reset}
          className="plastic-label mt-2 inline-flex min-h-[44px] cursor-pointer items-center px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
