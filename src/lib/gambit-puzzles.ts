import {
  GAMBIT_CARDS,
  isValidSquare,
  legalMoves,
  playMove,
  type GambitTurnState,
  type Move,
  type Piece,
} from "#gambit-turn";

export interface GambitPuzzle {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  readonly cardId: string;
  readonly pieces: readonly Piece[];
  readonly targetSquare: string;
  readonly goalLabel: string;
  readonly solution: { readonly from: string; readonly to: string };
  readonly hint: string;
}

export type PuzzleMoveRejection = "illegal-move" | "legal-non-winning-move";

export type PuzzleMoveResult =
  | { readonly ok: true; readonly move: Move }
  | { readonly ok: false; readonly reason: PuzzleMoveRejection };

export const GAMBIT_PUZZLES: readonly GambitPuzzle[] = [
  {
    id: "knight-jumps-the-pawn",
    title: "Jump to the pawn",
    prompt:
      "White to move with the knight card. Capture the black pawn the knight can jump to.",
    cardId: "knight-move",
    pieces: [
      { square: "a1", type: "rook", color: "white" },
      { square: "b2", type: "pawn", color: "white" },
      { square: "c1", type: "bishop", color: "white" },
      { square: "c3", type: "knight", color: "white" },
      { square: "e1", type: "king", color: "white" },
      { square: "a5", type: "pawn", color: "black" },
      { square: "d5", type: "pawn", color: "black" },
      { square: "e6", type: "pawn", color: "black" },
      { square: "e8", type: "king", color: "black" },
    ],
    targetSquare: "d5",
    goalLabel: "Capture the pawn on d5",
    solution: { from: "c3", to: "d5" },
    hint: "The knight on c3 jumps in an L: two squares up and one sideways lands on d5.",
  },
  {
    id: "rook-takes-the-file",
    title: "Ride the open file",
    prompt:
      "White to move with the rook card. Take the pawn at the end of the open file.",
    cardId: "rook-move",
    pieces: [
      { square: "b2", type: "pawn", color: "white" },
      { square: "c1", type: "bishop", color: "white" },
      { square: "d4", type: "knight", color: "white" },
      { square: "e1", type: "king", color: "white" },
      { square: "h1", type: "rook", color: "white" },
      { square: "a5", type: "pawn", color: "black" },
      { square: "e6", type: "pawn", color: "black" },
      { square: "h6", type: "pawn", color: "black" },
      { square: "e8", type: "king", color: "black" },
    ],
    targetSquare: "h6",
    goalLabel: "Capture the pawn on h6",
    solution: { from: "h1", to: "h6" },
    hint: "The rook on h1 slides up the h-file through h2, h3, h4 and h5 to the pawn on h6.",
  },
  {
    id: "bishop-crosses-the-board",
    title: "Cross on the diagonal",
    prompt:
      "White to move with the bishop card. Capture the pawn sitting on the long diagonal.",
    cardId: "bishop-move",
    pieces: [
      { square: "a1", type: "rook", color: "white" },
      { square: "b2", type: "bishop", color: "white" },
      { square: "f3", type: "knight", color: "white" },
      { square: "g2", type: "pawn", color: "white" },
      { square: "e1", type: "king", color: "white" },
      { square: "a5", type: "pawn", color: "black" },
      { square: "e5", type: "pawn", color: "black" },
      { square: "e8", type: "king", color: "black" },
    ],
    targetSquare: "e5",
    goalLabel: "Capture the pawn on e5",
    solution: { from: "b2", to: "e5" },
    hint: "The bishop on b2 runs through c3 and d4 to e5, where the pawn is standing.",
  },
];

export function createPuzzleState(puzzle: GambitPuzzle): GambitTurnState {
  const cardIndex = GAMBIT_CARDS.findIndex((card) => card.id === puzzle.cardId);
  if (cardIndex === -1) {
    throw new Error(`gambit-puzzles: unknown card ${puzzle.cardId}`);
  }
  return {
    pieces: puzzle.pieces.map((piece) => ({ ...piece })),
    cardIndex,
    phase: "awaiting-move",
    playedMove: null,
    moveHistory: [],
  };
}

export function checkPuzzleMove(
  puzzle: GambitPuzzle,
  from: string,
  to: string,
): PuzzleMoveResult {
  if (!isValidSquare(from) || !isValidSquare(to)) {
    return { ok: false, reason: "illegal-move" };
  }
  const state = createPuzzleState(puzzle);
  const move = legalMoves(state).find(
    (candidate) => candidate.from === from && candidate.to === to,
  );
  if (move === undefined) {
    return { ok: false, reason: "illegal-move" };
  }
  if (move.from !== puzzle.solution.from || move.to !== puzzle.solution.to) {
    return { ok: false, reason: "legal-non-winning-move" };
  }
  const played = playMove(state, from, to);
  if (played.playedMove === null) {
    return { ok: false, reason: "illegal-move" };
  }
  return { ok: true, move: played.playedMove };
}
