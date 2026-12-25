import {
  placeMark,
  type Mark,
  type VanishingGameOutcome,
  type VanishingGameState,
} from "./vanishing-game.ts";

export interface VanishingPuzzle {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  readonly explanation: string;
  readonly xOrder: readonly number[];
  readonly oOrder: readonly number[];
  readonly turn: Mark;
  readonly winningSquares: readonly number[];
}

export interface PuzzleMoveResult {
  readonly accepted: boolean;
  readonly solved: boolean;
  readonly falseWin: boolean;
  readonly evicted: number | null;
  readonly state: VanishingGameState;
}

const LINES: readonly (readonly number[])[] = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
  [1, 4, 7],
  [2, 5, 8],
  [3, 6, 9],
  [1, 5, 9],
  [3, 5, 7],
];

function completedLine(
  board: readonly (Mark | null)[],
  mark: Mark,
): readonly number[] | null {
  for (const line of LINES) {
    if (line.every((square) => board[square - 1] === mark)) return line;
  }
  return null;
}

export const VANISHING_PUZZLES: readonly VanishingPuzzle[] = [
  {
    id: "two-diagonals-one-survives",
    title: "Two diagonals, one survives",
    prompt:
      "X to move. X holds squares 1, 3 and 5 while O holds 2, 6 and 8; the empty squares are 4, 7 and 9. Square 7 looks like a win and square 9 looks like a win — the vanish decides which is real. Find it.",
    explanation:
      "Square 3 is X's oldest mark, so it vanishes on this move. Playing 7 would complete 3-5-7, but 3 is gone before the line is checked and the line breaks. Playing 9 completes 1-5-9 with three marks that all survive. The win was there all along; you just had to count what remains. Play 9.",
    xOrder: [3, 1, 5],
    oOrder: [2, 6, 8],
    turn: "X",
    winningSquares: [9],
  },
  {
    id: "bottom-row-not-column-three",
    title: "Bottom row, not column three",
    prompt:
      "O to move. O holds squares 3, 8 and 9 while X holds 1, 2 and 4; the empty squares are 5, 6 and 7. Column 3-6-9 tempts at a glance — but O's oldest mark sits on square 3. Where is the real finish?",
    explanation:
      "O's oldest mark sits on square 3, exactly the square column 3-6-9 needs. Playing 6 looks like a win and is not: 3 vanishes first and the column breaks. The bottom row 7-8-9 is built only from marks that stay. Count what survives, not what looks complete. Play 7.",
    xOrder: [1, 2, 4],
    oOrder: [3, 8, 9],
    turn: "O",
    winningSquares: [7],
  },
  {
    id: "bottom-row-mirage",
    title: "The bottom-row mirage",
    prompt:
      "X to move. X holds squares 2, 8 and 9 while O holds 1, 3 and 4; the empty squares are 5, 6 and 7. The bottom row 7-8-9 looks one move away — except square 9 is leaving. Find the win that stays.",
    explanation:
      "X's oldest mark is on square 9, part of the bottom row 7-8-9. Playing 7 looks like the win, but 9 vanishes and the row breaks. The column 2-5-8 is made of marks that remain. Play 5.",
    xOrder: [9, 2, 8],
    oOrder: [1, 3, 4],
    turn: "X",
    winningSquares: [5],
  },
];

export function buildPuzzleState(puzzle: VanishingPuzzle): VanishingGameState {
  const board: (Mark | null)[] = [
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ];
  for (const square of puzzle.xOrder) board[square - 1] = "X";
  for (const square of puzzle.oOrder) board[square - 1] = "O";
  const placed = puzzle.xOrder.length + puzzle.oOrder.length;
  return {
    board,
    xOrder: [...puzzle.xOrder],
    oOrder: [...puzzle.oOrder],
    turn: puzzle.turn,
    moveCount: puzzle.turn === "X" ? placed : placed + 1,
    lastEvicted: { X: null, O: null },
    outcome: null,
    winningLine: null,
  };
}

export function checkPuzzleMove(
  puzzle: VanishingPuzzle,
  square: number,
): PuzzleMoveResult {
  const state = buildPuzzleState(puzzle);
  const next = placeMark(state, square);
  const accepted = next !== state;
  const mover = puzzle.turn;
  const expected: VanishingGameOutcome =
    mover === "X" ? "x-win" : "o-win";
  const solved = accepted && next.outcome === expected;
  const evicted = accepted ? next.lastEvicted[mover] : null;
  let falseWin = false;
  if (accepted && !solved && evicted !== null) {
    const preEviction = [...next.board];
    preEviction[evicted - 1] = mover;
    falseWin = completedLine(preEviction, mover) !== null;
  }
  return { accepted, solved, falseWin, evicted, state: next };
}
