"use client";

import { useRef, useState, useSyncExternalStore, type RefObject } from "react";
import {
  GAMBIT_CARDS,
  createGambitTurnState,
  currentCard,
  drawCard,
  legalMoves,
  playMove,
  resetGambitTurnState,
  type GambitTurnState,
  type Move,
  type PieceType,
} from "@/lib/gambit-turn";

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const GLYPHS: Record<PieceType, { white: string; black: string }> = {
  king: { white: "♔", black: "♚" },
  queen: { white: "♕", black: "♛" },
  rook: { white: "♖", black: "♜" },
  bishop: { white: "♗", black: "♝" },
  knight: { white: "♘", black: "♞" },
  pawn: { white: "♙", black: "♟" },
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

function playedMoveText(move: Move): string {
  const capture =
    move.captured === null ? "" : `, capturing the ${move.captured} on ${move.to}`;
  return `Played ${move.piece} ${move.from} \u2192 ${move.to}${capture}. Turn ended.`;
}

function statusText(state: GambitTurnState): string {
  if (state.phase === "turn-ended" && state.playedMove !== null) {
    return playedMoveText(state.playedMove);
  }
  if (state.phase === "awaiting-move") {
    const card = currentCard(state);
    return `${card.title}. Choose a ${card.pieceType} move.`;
  }
  return "No card drawn yet. Draw a card to see the only move it allows.";
}

interface GambitTurnViewProps {
  state: GambitTurnState;
  hydrated: boolean;
  onDraw: () => void;
  onPlay: (move: Move) => void;
  onReset: () => void;
  drawButtonRef?: RefObject<HTMLButtonElement | null>;
  firstMoveRef?: RefObject<HTMLButtonElement | null>;
  nextCardButtonRef?: RefObject<HTMLButtonElement | null>;
  resetButtonRef?: RefObject<HTMLButtonElement | null>;
}

export function GambitTurnView({
  state,
  hydrated,
  onDraw,
  onPlay,
  onReset,
  drawButtonRef,
  firstMoveRef,
  nextCardButtonRef,
  resetButtonRef,
}: GambitTurnViewProps) {
  const card = currentCard(state);
  const moves = legalMoves(state);
  const pieceAt = (square: string) =>
    state.pieces.find((piece) => piece.square === square) ?? null;

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Local example</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          This is a local example on this page, not the live game. Draw a card
          and play, in place, the one chess move it allows. Nothing here is
          saved and no opponent replies — the live beta below is the full game.
        </p>
      </div>
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
        <div className="min-w-0 p-5 md:p-6">
          <div
            role="group"
            aria-label={
              state.phase === "turn-ended"
                ? "Gambit Deck sample board after the move"
                : "Gambit Deck sample board, files a to h, ranks 1 to 8"
            }
            className="grid w-full max-w-[480px] grid-cols-8 border border-foreground/25"
          >
            {[8, 7, 6, 5, 4, 3, 2, 1].flatMap((rank) =>
              FILES.map((file) => {
                const square = `${file}${rank}`;
                const piece = pieceAt(square);
                const fileIndex = FILES.indexOf(file);
                const shaded = (fileIndex + rank) % 2 === 0;
                return (
                  <div
                    key={square}
                    role="img"
                    aria-label={
                      piece === null
                        ? `${square}: empty`
                        : `${square}: ${piece.color} ${piece.type}`
                    }
                    className={`relative flex aspect-square items-center justify-center border-foreground/10${
                      shaded ? " bg-foreground/5" : ""
                    }`}
                  >
                    <span
                      aria-hidden
                      className="plastic-label absolute left-1 top-1 text-[10px] text-foreground/50"
                    >
                      {square}
                    </span>
                    {piece !== null ? (
                      <span
                        aria-hidden
                        className="text-[clamp(20px,6vw,32px)] leading-none"
                      >
                        {GLYPHS[piece.type][piece.color]}
                      </span>
                    ) : null}
                  </div>
                );
              }),
            )}
          </div>
          <p className="plastic-label m-0 mt-3 text-foreground/60">
            White to move. Cards in this example move white pieces only.
          </p>
        </div>
        <div className="min-w-0 border-t border-foreground/10 p-5 md:p-6 lg:border-l lg:border-t-0">
          {state.phase === "awaiting-draw" ? (
            <div>
              <p className="plastic-label m-0 text-foreground/55">Your card</p>
              <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
                No card drawn yet. The deck runs in a fixed order here, and the
                card you draw names the only piece you may move.
              </p>
              {hydrated ? (
                <button
                  ref={drawButtonRef}
                  type="button"
                  onClick={onDraw}
                  className={`${BUTTON_CLASS} mt-4`}
                >
                  Draw a card
                </button>
              ) : null}
            </div>
          ) : (
            <div>
              <p className="plastic-label m-0 text-foreground/55">Your card</p>
              <h3 className="font-sans text-body font-semibold tracking-tight m-0 mt-2">
                {card.title}
              </h3>
              <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
                {card.description}
              </p>
              <p className="plastic-label m-0 mt-4 text-foreground/55">
                Deck order: {GAMBIT_CARDS.map((entry) => entry.pieceType).join(" \u2192 ")}
              </p>
            </div>
          )}
          {state.phase === "awaiting-move" ? (
            <div className="mt-5">
              <p className="plastic-label m-0 text-foreground/65">
                Moves this card allows
              </p>
              {hydrated ? (
                moves.length === 0 ? (
                  <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
                    This card allows no move in the current position. Reset the
                    example to try the first card again.
                  </p>
                ) : (
                  <div
                    role="group"
                    aria-label={`Legal ${card.pieceType} moves for this card`}
                    className="mt-3 flex flex-wrap gap-2"
                  >
                    {moves.map((move, index) => (
                      <button
                        key={`${move.from}-${move.to}`}
                        ref={index === 0 ? firstMoveRef : undefined}
                        type="button"
                        onClick={() => onPlay(move)}
                        aria-label={`Play ${move.piece} move from ${move.from} to ${move.to}${
                          move.captured === null
                            ? ""
                            : `, capturing the ${move.captured}`
                        }`}
                        className={BUTTON_CLASS}
                      >
                        {move.from} {"\u2192"} {move.to}
                        {move.captured === null ? "" : ` (${move.captured})`}
                      </button>
                    ))}
                  </div>
                )
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 p-5 md:p-6">
        <p
          role="status"
          aria-live="polite"
          className="font-sans text-small leading-relaxed m-0 min-h-[1.6em] flex-1 text-foreground/75"
        >
          {statusText(state)}
        </p>
        {hydrated && state.phase === "turn-ended" ? (
          <button
            ref={nextCardButtonRef}
            type="button"
            onClick={onDraw}
            className={BUTTON_CLASS}
          >
            Draw next card
          </button>
        ) : null}
        {hydrated && state.phase !== "awaiting-draw" ? (
          <button
            ref={resetButtonRef}
            type="button"
            onClick={onReset}
            className={BUTTON_CLASS}
          >
            Reset the Gambit example
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function GambitTurn() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [state, setState] = useState<GambitTurnState>(createGambitTurnState);
  const drawButtonRef = useRef<HTMLButtonElement>(null);
  const firstMoveRef = useRef<HTMLButtonElement>(null);
  const nextCardButtonRef = useRef<HTMLButtonElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);

  const draw = () => {
    const next = drawCard(state);
    if (next === state) return;
    setState(next);
    requestAnimationFrame(() => {
      if (firstMoveRef.current !== null) {
        firstMoveRef.current.focus();
      } else if (resetButtonRef.current !== null) {
        resetButtonRef.current.focus();
      }
    });
  };

  const play = (move: Move) => {
    const next = playMove(state, move.from, move.to);
    if (next === state) return;
    setState(next);
    requestAnimationFrame(() => nextCardButtonRef.current?.focus());
  };

  const reset = () => {
    setState(resetGambitTurnState());
    requestAnimationFrame(() => drawButtonRef.current?.focus());
  };

  return (
    <GambitTurnView
      state={state}
      hydrated={hydrated}
      onDraw={draw}
      onPlay={play}
      onReset={reset}
      drawButtonRef={drawButtonRef}
      firstMoveRef={firstMoveRef}
      nextCardButtonRef={nextCardButtonRef}
      resetButtonRef={resetButtonRef}
    />
  );
}
