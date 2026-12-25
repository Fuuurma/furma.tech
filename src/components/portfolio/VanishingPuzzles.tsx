"use client";

import { useRef, useState } from "react";
import {
  buildPuzzleState,
  checkPuzzleMove,
  VANISHING_PUZZLES,
  type PuzzleMoveResult,
  type VanishingPuzzle,
} from "@/lib/vanishing-puzzles";

const SQUARES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "motion-safe:transition-colors motion-safe:duration-150",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function queueFront(puzzle: VanishingPuzzle, mark: "X" | "O"): number {
  return mark === "X" ? puzzle.xOrder[0] : puzzle.oOrder[0];
}

function feedbackText(
  puzzle: VanishingPuzzle,
  result: PuzzleMoveResult,
): string {
  const mover = puzzle.turn;
  const queue = mover === "X" ? result.state.xOrder : result.state.oOrder;
  const held = queue.join(", ");
  const vanish =
    result.evicted === null ? "" : `Square ${result.evicted} vanished. `;
  if (result.solved) {
    const line = result.state.winningLine?.join(", ");
    return line
      ? `${vanish}${mover} wins on ${line}.`
      : `${vanish}${mover} wins.`;
  }
  if (result.falseWin) {
    return `${vanish}${mover} holds squares ${held} — the line you saw ran through square ${result.evicted}, which was leaving. No line survives. Try again.`;
  }
  return `${vanish}${mover} holds squares ${held} — no line completed. Try again.`;
}

export function VanishingPuzzles() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [attempt, setAttempt] = useState<PuzzleMoveResult | null>(null);
  const [solvedIds, setSolvedIds] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );
  const gridRef = useRef<HTMLDivElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const puzzle = VANISHING_PUZZLES[activeIndex];
  const position = attempt?.state ?? buildPuzzleState(puzzle);
  const resolved = attempt !== null;
  const turnFront = queueFront(puzzle, puzzle.turn);

  const focusFirstSquare = () => {
    requestAnimationFrame(() => {
      gridRef.current
        ?.querySelector<HTMLButtonElement>("button")
        ?.focus();
    });
  };

  const choose = (square: number) => {
    if (attempt !== null) return;
    const result = checkPuzzleMove(puzzle, square);
    if (!result.accepted) return;
    setAttempt(result);
    if (result.solved) {
      setSolvedIds((prev) => {
        if (prev.has(puzzle.id)) return prev;
        const next = new Set(prev);
        next.add(puzzle.id);
        return next;
      });
      requestAnimationFrame(() => nextRef.current?.focus());
    } else {
      requestAnimationFrame(() => retryRef.current?.focus());
    }
  };

  const retry = () => {
    setAttempt(null);
    focusFirstSquare();
  };

  const next = () => {
    setActiveIndex((index) => (index + 1) % VANISHING_PUZZLES.length);
    setAttempt(null);
    focusFirstSquare();
  };

  const selectPuzzle = (index: number) => {
    setActiveIndex(index);
    setAttempt(null);
    focusFirstSquare();
  };

  const statusText =
    attempt === null
      ? `${puzzle.turn} to move — your oldest mark at square ${turnFront} vanishes on this move. Find the winning square.`
      : feedbackText(puzzle, attempt);

  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="plastic-label m-0 text-foreground/55">
          Solved {solvedIds.size} / {VANISHING_PUZZLES.length}
        </p>
        <div
          role="group"
          aria-label="Choose a puzzle"
          className="flex flex-wrap gap-2"
        >
          {VANISHING_PUZZLES.map((entry, index) => {
            const chosen = index === activeIndex;
            const solved = solvedIds.has(entry.id);
            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={chosen}
                aria-label={`Puzzle ${index + 1}: ${entry.title}${solved ? ", solved" : ""}`}
                onClick={() => selectPuzzle(index)}
                className={`${BUTTON_CLASS} ${chosen ? "border-foreground/60 bg-foreground/5" : ""}`}
              >
                <span aria-hidden>{index + 1}</span>
                <span aria-hidden className="mx-1.5 text-foreground/40">
                  ·
                </span>
                <span>{entry.title}</span>
                {solved ? (
                  <span aria-hidden className="ml-1.5 text-foreground/70">
                    ✓
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <p className="plastic-paragraph m-0 mt-4 max-w-[560px] text-foreground/80">
        {puzzle.prompt}
      </p>
      <div
        ref={gridRef}
        role="group"
        aria-label={
          resolved
            ? `Puzzle board after the move, ${puzzle.title}`
            : `Puzzle board, ${puzzle.turn} to move, ${puzzle.title}`
        }
        className="mt-6 grid w-full max-w-[340px] grid-cols-3 gap-2"
      >
        {SQUARES.map((square) => {
          const mark = position.board[square - 1] ?? null;
          const isFront =
            !resolved &&
            mark !== null &&
            ((mark === "X" && square === puzzle.xOrder[0]) ||
              (mark === "O" && square === puzzle.oOrder[0]));
          const evicted = attempt?.evicted ?? null;
          const isReopened = resolved && mark === null && square === evicted;
          const inLine = position.winningLine?.includes(square) ?? false;
          const cellClass = `relative flex aspect-square items-center justify-center border border-foreground/25${
            isFront || isReopened ? " border-dashed" : ""
          }`;
          const frontLabel =
            isFront && mark === puzzle.turn
              ? ", oldest mark — vanishes on this move"
              : isFront
                ? `, oldest mark — vanishes when ${mark} moves`
                : "";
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
              {isFront ? (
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
                onClick={() => choose(square)}
                aria-label={`Square ${square}: empty, place ${puzzle.turn}`}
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
                  ? `Square ${square}: ${mark}${frontLabel}`
                  : `Square ${square}: empty${isReopened ? ", reopened by the vanish" : ""}`
              }
              className={cellClass}
            >
              {content}
            </div>
          );
        })}
      </div>
      <p className="plastic-label m-0 mt-3 max-w-[560px] text-foreground/60">
        Dashed squares are each side&apos;s oldest mark — they vanish when that
        side next moves.
      </p>
      <p
        role="status"
        aria-live="polite"
        className="plastic-paragraph mt-4 min-h-[1.6em] max-w-[560px] text-foreground/80"
      >
        {statusText}
      </p>
      {resolved && attempt?.solved ? (
        <p className="plastic-paragraph m-0 mt-2 max-w-[560px] text-foreground/80">
          {puzzle.explanation}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {resolved ? (
          <button
            ref={retryRef}
            type="button"
            onClick={retry}
            className={BUTTON_CLASS}
          >
            Retry
          </button>
        ) : null}
        <button
          ref={nextRef}
          type="button"
          onClick={next}
          className={BUTTON_CLASS}
        >
          Next puzzle
        </button>
      </div>
    </div>
  );
}
