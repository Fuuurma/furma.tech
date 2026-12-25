"use client";

import { useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/track-event";
import {
  createVanishingGame,
  MAX_MOVES,
  placeMark,
  type Mark,
  type VanishingGameState,
} from "@/lib/vanishing-game";
import {
  decodeVanishingTranscript,
  encodeVanishingTranscript,
  replayVanishingTranscript,
  VANISHING_GAME_HASH_PREFIX,
} from "@/lib/vanishing-game-transcript";

const SQUARES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function lastMover(state: VanishingGameState): Mark | null {
  if (state.moveCount === 0) return null;
  return state.turn === "X" ? "O" : "X";
}

function justEvictedSquare(state: VanishingGameState): number | null {
  const mover = lastMover(state);
  if (mover === null) return null;
  return state.lastEvicted[mover];
}

function statusText(state: VanishingGameState): string {
  const evicted = justEvictedSquare(state);
  const vanishPrefix = evicted !== null ? `Square ${evicted} vanished. ` : "";

  if (state.outcome === "x-win" || state.outcome === "o-win") {
    const winner = state.outcome === "x-win" ? "X" : "O";
    const line = state.winningLine?.join(", ");
    return line
      ? `${vanishPrefix}${winner} wins on ${line}.`
      : `${vanishPrefix}${winner} wins.`;
  }

  if (state.outcome === "draw") {
    return `${vanishPrefix}Draw after ${MAX_MOVES} moves.`;
  }

  const activeQueue = state.turn === "X" ? state.xOrder : state.oOrder;
  const oldest = activeQueue.length === 3 ? activeQueue[0] : null;
  if (oldest !== null) {
    return `${vanishPrefix}${state.turn} to move — oldest mark at square ${oldest} vanishes next.`;
  }
  return `${vanishPrefix}${state.turn} to move.`;
}

type CopyStatus = "idle" | "copying" | "copied" | "failed";

function copyStatusText(status: CopyStatus): string {
  if (status === "copied") return "Game link copied.";
  if (status === "failed") return "Could not copy game link.";
  return "";
}

export function VanishingGame() {
  const [state, setState] = useState<VanishingGameState>(createVanishingGame);
  const [moves, setMoves] = useState<number[]>([]);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const finishedRef = useRef(false);
  const playAgainRef = useRef<HTMLButtonElement>(null);
  const firstSquareRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const restoreFromHash = () => {
      const decoded = decodeVanishingTranscript(window.location.hash);
      if (decoded === null) return;
      const replayed = replayVanishingTranscript(decoded);
      if (replayed === null) return;
      setMoves([...decoded]);
      setState(replayed);
      setCopyStatus("idle");
      finishedRef.current = replayed.outcome !== null;
    };

    const timer = setTimeout(restoreFromHash, 0);
    window.addEventListener("hashchange", restoreFromHash);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", restoreFromHash);
    };
  }, []);

  const finished = state.outcome !== null;
  const activeQueue = state.turn === "X" ? state.xOrder : state.oOrder;
  const evicted = justEvictedSquare(state);

  const choose = (square: number) => {
    const next = placeMark(state, square);
    if (next === state) return;
    setMoves((prev) => [...prev, square]);
    setState(next);
    setCopyStatus("idle");
    if (next.outcome !== null && !finishedRef.current) {
      finishedRef.current = true;
      trackEvent("vanishing_game_finish", {
        product: "tic-tac-toe",
        outcome: next.outcome,
      });
      requestAnimationFrame(() => playAgainRef.current?.focus());
    }
  };

  const reset = () => {
    finishedRef.current = false;
    setMoves([]);
    setState(createVanishingGame());
    setCopyStatus("idle");
    requestAnimationFrame(() => firstSquareRef.current?.focus());
  };

  const copyGameLink = async () => {
    if (copyStatus === "copying" || state.moveCount === 0) return;
    const hash = encodeVanishingTranscript(moves);
    if (hash === null || !hash.startsWith(VANISHING_GAME_HASH_PREFIX)) return;
    setCopyStatus("copying");
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  };

  return (
    <div className="mt-10">
      <p className="plastic-paragraph m-0 max-w-[560px] text-foreground/80">
        Two players, one device. X moves first. Once you hold three marks, your
        fourth move removes your oldest mark before the line is checked.
      </p>
      <div
        role="group"
        aria-label={
          finished
            ? "Tic-tac-toe game finished"
            : `Tic-tac-toe board, ${state.turn} to move`
        }
        className="mt-6 grid w-full max-w-[340px] grid-cols-3 gap-2"
      >
        {SQUARES.map((square) => {
          const mark = state.board[square - 1] ?? null;
          const isOldest =
            !finished &&
            mark === state.turn &&
            activeQueue.length === 3 &&
            square === activeQueue[0];
          const isReopened = mark === null && square === evicted;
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

          if (!finished && mark === null) {
            return (
              <button
                key={square}
                type="button"
                ref={square === 1 ? firstSquareRef : undefined}
                onClick={() => choose(square)}
                aria-label={`Square ${square}: empty, place ${state.turn}`}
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
        {statusText(state)}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <button
          ref={playAgainRef}
          type="button"
          onClick={reset}
          className="plastic-label inline-flex min-h-[44px] cursor-pointer items-center px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground"
        >
          Play again
        </button>
        {state.moveCount > 0 ? (
          <button
            type="button"
            onClick={() => void copyGameLink()}
            className="plastic-label inline-flex min-h-[44px] cursor-pointer items-center px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground"
          >
            Copy game link
          </button>
        ) : null}
      </div>
      <p
        role="status"
        aria-live="polite"
        className="plastic-label mt-2 min-h-[1.2em] text-foreground/80"
      >
        {copyStatusText(copyStatus)}
      </p>
    </div>
  );
}
