"use client";

import {
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import {
  GAMBIT_CARDS,
  legalMoves,
  playMove,
  type GambitCard,
  type Move,
  type Piece,
  type PieceType,
} from "@/lib/gambit-turn";
import {
  GAMBIT_PUZZLES,
  checkPuzzleMove,
  createPuzzleState,
  type GambitPuzzle,
} from "@/lib/gambit-puzzles";

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "motion-safe:transition-colors motion-safe:duration-150",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const GLYPHS: Record<PieceType, { white: string; black: string }> = {
  king: { white: "♔", black: "♚" },
  queen: { white: "♕", black: "♛" },
  rook: { white: "♖", black: "♜" },
  bishop: { white: "♗", black: "♝" },
  knight: { white: "♘", black: "♞" },
  pawn: { white: "♙", black: "♟" },
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const;

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function cardForPuzzle(puzzle: GambitPuzzle): GambitCard {
  const card = GAMBIT_CARDS.find((entry) => entry.id === puzzle.cardId);
  if (card === undefined) {
    throw new Error(`gambit-puzzles: unknown card ${puzzle.cardId}`);
  }
  return card;
}

function statusText(args: {
  puzzle: GambitPuzzle;
  card: GambitCard;
  selectedFrom: string | null;
  feedback: string | null;
  solvedMove: Move | null;
}): string {
  if (args.feedback !== null) return args.feedback;
  if (args.solvedMove !== null) {
    return `Solved. ${args.card.title}: ${args.solvedMove.piece} ${args.solvedMove.from} \u2192 ${args.solvedMove.to} captures the ${args.solvedMove.captured} on ${args.solvedMove.to}. ${args.puzzle.goalLabel} \u2014 done.`;
  }
  if (args.selectedFrom !== null) {
    return `${args.card.title}. ${args.card.pieceType} on ${args.selectedFrom}: choose a highlighted square to play.`;
  }
  return `${args.card.title}. Select the ${args.card.pieceType} to see the squares this card allows. Goal: ${args.puzzle.goalLabel}.`;
}

interface GambitPuzzlesViewProps {
  readonly puzzle: GambitPuzzle;
  readonly pieces: readonly Piece[];
  readonly selectedFrom: string | null;
  readonly feedback: string | null;
  readonly solvedMove: Move | null;
  readonly hintOpen: boolean;
  readonly hydrated: boolean;
  readonly onSelectPuzzle: (puzzleId: string) => void;
  readonly onSquare: (square: string) => void;
  readonly onToggleHint: () => void;
  readonly onReset: () => void;
  readonly firstDestinationRef?: RefObject<HTMLButtonElement | null>;
  readonly resetButtonRef?: RefObject<HTMLButtonElement | null>;
}

export function GambitPuzzlesView({
  puzzle,
  pieces,
  selectedFrom,
  feedback,
  solvedMove,
  hintOpen,
  hydrated,
  onSelectPuzzle,
  onSquare,
  onToggleHint,
  onReset,
  firstDestinationRef,
  resetButtonRef,
}: GambitPuzzlesViewProps) {
  const card = cardForPuzzle(puzzle);
  const state = createPuzzleState(puzzle);
  const moves = legalMoves(state);
  const destinations =
    selectedFrom === null
      ? []
      : moves
          .filter((move) => move.from === selectedFrom)
          .map((move) => move.to);
  const solved = solvedMove !== null;
  const pieceAt = (square: string) =>
    pieces.find((piece) => piece.square === square) ?? null;
  const isMovableSquare = (square: string) => {
    const piece = pieceAt(square);
    return (
      piece !== null &&
      piece.color === "white" &&
      piece.type === card.pieceType &&
      !solved
    );
  };

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Card-constraint trainer</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Three one-move puzzles, one per card. The drawn card decides which
          piece may move at all — feel how that restriction narrows the
          tactics before you open the live beta. Nothing here is saved.
        </p>
      </div>
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
        <div className="min-w-0 p-5 md:p-6">
          <div
            role="group"
            aria-label={
              solved
                ? `Trainer board after the solve, puzzle ${puzzle.title}`
                : `Trainer board, files a to h, ranks 1 to 8, puzzle ${puzzle.title}`
            }
            className="grid w-full max-w-[480px] grid-cols-8 border border-foreground/25"
          >
            {RANKS.flatMap((rank) =>
              FILES.map((file) => {
                const square = `${file}${rank}`;
                const piece = pieceAt(square);
                const fileIndex = FILES.indexOf(file);
                const shaded = (fileIndex + rank) % 2 === 0;
                const isDestination = destinations.includes(square);
                const isSelected = square === selectedFrom;
                const isTarget = square === puzzle.targetSquare && !solved;
                const interactive =
                  hydrated && !solved && (isMovableSquare(square) || isDestination || selectedFrom !== null);
                const label = isMovableSquare(square)
                  ? `Select ${piece?.type} on ${square}`
                  : isDestination && selectedFrom !== null
                    ? `Play ${card.pieceType} from ${selectedFrom} to ${square}${
                        piece !== null ? `, capturing the ${piece.type}` : ""
                      }`
                    : `${square}: ${piece === null ? "empty" : `${piece.color} ${piece.type}`}`;
                const cellClass = [
                  "relative flex aspect-square items-center justify-center border-foreground/10 motion-safe:transition-colors motion-safe:duration-150",
                  shaded ? "bg-foreground/5" : "",
                  isDestination ? "ring-1 ring-inset ring-foreground/50" : "",
                  isSelected ? "bg-foreground/15" : "",
                  isTarget ? "ring-1 ring-inset ring-foreground/70" : "",
                ].join(" ");
                const content = (
                  <>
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
                    {isDestination ? (
                      <span
                        aria-hidden
                        className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-foreground/70"
                      />
                    ) : null}
                  </>
                );
                return interactive ? (
                  <button
                    key={square}
                    ref={
                      isDestination && destinations[0] === square
                        ? firstDestinationRef
                        : undefined
                    }
                    type="button"
                    onClick={() => onSquare(square)}
                    aria-label={label}
                    aria-pressed={isMovableSquare(square) ? isSelected : undefined}
                    className={`${cellClass} cursor-pointer hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground`}
                  >
                    {content}
                  </button>
                ) : (
                  <div key={square} className={cellClass}>
                    {content}
                  </div>
                );
              }),
            )}
          </div>
          <p className="plastic-label m-0 mt-3 text-foreground/60">
            White to move. Goal: {puzzle.goalLabel}. The ringed square is the
            target.
          </p>
        </div>
        <div className="min-w-0 border-t border-foreground/10 p-5 md:p-6 lg:border-l lg:border-t-0">
          <p className="plastic-label m-0 text-foreground/55">Puzzle</p>
          {hydrated ? (
            <div
              role="group"
              aria-label="Choose a trainer puzzle"
              className="mt-3 flex flex-col gap-2"
            >
              {GAMBIT_PUZZLES.map((entry) => {
                const chosen = entry.id === puzzle.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => onSelectPuzzle(entry.id)}
                    className={`${BUTTON_CLASS} ${chosen ? "border-foreground/60 bg-foreground/5" : ""}`}
                  >
                    {entry.title}
                  </button>
                );
              })}
            </div>
          ) : null}
          <p className="font-sans text-body leading-relaxed m-0 mt-4 text-foreground/75">
            {puzzle.prompt}
          </p>
          <p className="plastic-label m-0 mt-4 text-foreground/55">
            Your card
          </p>
          <h3 className="font-sans text-body font-semibold tracking-tight m-0 mt-2">
            {card.title}
          </h3>
          <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
            {card.description}
          </p>
          {hydrated ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                aria-expanded={hintOpen}
                onClick={onToggleHint}
                className={BUTTON_CLASS}
              >
                {hintOpen ? "Hide the hint" : "Show a hint"}
              </button>
              <button
                ref={resetButtonRef}
                type="button"
                onClick={onReset}
                className={BUTTON_CLASS}
              >
                Reset puzzle
              </button>
            </div>
          ) : null}
          {hintOpen ? (
            <p className="font-sans text-body leading-relaxed m-0 mt-3 text-foreground/75">
              {puzzle.hint}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 p-5 md:p-6">
        <p
          role="status"
          aria-live="polite"
          className="font-sans text-small leading-relaxed m-0 min-h-[1.6em] flex-1 text-foreground/75"
        >
          {statusText({ puzzle, card, selectedFrom, feedback, solvedMove })}
        </p>
      </div>
    </div>
  );
}

export function GambitPuzzles() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [puzzleId, setPuzzleId] = useState<string>(GAMBIT_PUZZLES[0].id);
  const [selectedFrom, setSelectedFrom] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [solvedMove, setSolvedMove] = useState<Move | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const firstDestinationRef = useRef<HTMLButtonElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);

  const puzzle =
    GAMBIT_PUZZLES.find((entry) => entry.id === puzzleId) ?? GAMBIT_PUZZLES[0];
  const card = cardForPuzzle(puzzle);
  const pieces =
    solvedMove === null
      ? puzzle.pieces
      : playMove(createPuzzleState(puzzle), solvedMove.from, solvedMove.to).pieces;

  const clearAttempt = () => {
    setSelectedFrom(null);
    setFeedback(null);
    setSolvedMove(null);
    setHintOpen(false);
  };

  const selectPuzzle = (id: string) => {
    setPuzzleId(id);
    clearAttempt();
  };

  const focusFirstDestination = () => {
    requestAnimationFrame(() => firstDestinationRef.current?.focus());
  };

  const onSquare = (square: string) => {
    if (solvedMove !== null) return;
    const piece = puzzle.pieces.find((entry) => entry.square === square) ?? null;
    const isMovable =
      piece !== null && piece.color === "white" && piece.type === card.pieceType;

    if (selectedFrom === null) {
      if (isMovable) {
        setSelectedFrom(square);
        setFeedback(null);
        focusFirstDestination();
      } else {
        setFeedback(
          piece === null
            ? `No piece on ${square}. Select the ${card.pieceType} first \u2014 the ${card.title} card allows only that piece.`
            : `The ${piece.color} ${piece.type} on ${square} cannot move under this card. ${card.title} allows only the ${card.pieceType}.`,
        );
      }
      return;
    }

    if (square === selectedFrom) {
      setSelectedFrom(null);
      setFeedback(null);
      return;
    }
    if (isMovable && square !== selectedFrom) {
      const destinations = legalMoves(createPuzzleState(puzzle))
        .filter((move) => move.from === selectedFrom)
        .map((move) => move.to);
      if (!destinations.includes(square)) {
        setSelectedFrom(square);
        setFeedback(null);
        focusFirstDestination();
        return;
      }
    }

    const result = checkPuzzleMove(puzzle, selectedFrom, square);
    if (result.ok) {
      setSolvedMove(result.move);
      setFeedback(null);
      setSelectedFrom(null);
      requestAnimationFrame(() => resetButtonRef.current?.focus());
      return;
    }
    if (result.reason === "illegal-move") {
      setFeedback(
        `Not legal for a ${card.pieceType}: ${selectedFrom} \u2192 ${square} is not a move this card allows. Choose a highlighted square.`,
      );
    } else {
      setFeedback(
        `Legal ${card.pieceType} move, but not the puzzle move: it does not ${puzzle.goalLabel.toLowerCase()}. Try again.`,
      );
      setSelectedFrom(null);
    }
  };

  const reset = () => {
    clearAttempt();
  };

  return (
    <GambitPuzzlesView
      puzzle={puzzle}
      pieces={pieces}
      selectedFrom={selectedFrom}
      feedback={feedback}
      solvedMove={solvedMove}
      hintOpen={hintOpen}
      hydrated={hydrated}
      onSelectPuzzle={selectPuzzle}
      onSquare={onSquare}
      onToggleHint={() => setHintOpen((open) => !open)}
      onReset={reset}
      firstDestinationRef={firstDestinationRef}
      resetButtonRef={resetButtonRef}
    />
  );
}
