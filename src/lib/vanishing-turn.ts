export type Mark = "X" | "O";

export type VanishingOutcome = "win" | "false-win" | "no-line";

export interface VanishingState {
  readonly board: readonly (Mark | null)[];
  readonly xOrder: readonly number[];
  readonly oOrder: readonly number[];
  readonly choice: number | null;
  readonly evicted: number | null;
  readonly outcome: VanishingOutcome | null;
  readonly winningLine: readonly number[] | null;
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

export const STARTING_BOARD: readonly (Mark | null)[] = [
  "X", "X", null,
  "O", "X", "O",
  null, null, "O",
];

export function createStartingState(): VanishingState {
  return {
    board: [...STARTING_BOARD],
    xOrder: [1, 2, 5],
    oOrder: [4, 6, 9],
    choice: null,
    evicted: null,
    outcome: null,
    winningLine: null,
  };
}

function completedLine(
  board: readonly (Mark | null)[],
  mark: Mark,
): readonly number[] | null {
  for (const line of LINES) {
    if (line.every((square) => board[square - 1] === mark)) return line;
  }
  return null;
}

export function tryMove(state: VanishingState, square: number): VanishingState {
  if (state.choice !== null) return state;
  if (!Number.isInteger(square) || square < 1 || square > 9) return state;
  if (state.board[square - 1] !== null) return state;
  const evicted = state.xOrder[0];
  if (evicted === undefined) return state;
  const preEviction = [...state.board];
  preEviction[square - 1] = "X";
  const board = [...preEviction];
  board[evicted - 1] = null;
  const winningLine = completedLine(board, "X");
  const outcome: VanishingOutcome =
    winningLine !== null
      ? "win"
      : completedLine(preEviction, "X") !== null
        ? "false-win"
        : "no-line";
  return {
    board,
    xOrder: [...state.xOrder.slice(1), square],
    oOrder: [...state.oOrder],
    choice: square,
    evicted,
    outcome,
    winningLine,
  };
}
