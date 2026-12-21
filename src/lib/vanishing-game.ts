export type Mark = "X" | "O";

export type VanishingGameOutcome = "x-win" | "o-win" | "draw";

export interface LastEvicted {
  readonly X: number | null;
  readonly O: number | null;
}

export interface VanishingGameState {
  readonly board: readonly (Mark | null)[];
  readonly xOrder: readonly number[];
  readonly oOrder: readonly number[];
  readonly turn: Mark;
  readonly moveCount: number;
  readonly lastEvicted: LastEvicted;
  readonly outcome: VanishingGameOutcome | null;
  readonly winningLine: readonly number[] | null;
}

export const MAX_MOVES = 100;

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

export function createVanishingGame(): VanishingGameState {
  return {
    board: [null, null, null, null, null, null, null, null, null],
    xOrder: [],
    oOrder: [],
    turn: "X",
    moveCount: 0,
    lastEvicted: { X: null, O: null },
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

export function placeMark(
  state: VanishingGameState,
  square: number,
): VanishingGameState {
  if (state.outcome !== null) return state;
  if (!Number.isInteger(square) || square < 1 || square > 9) return state;
  if (state.board[square - 1] !== null) return state;

  const mover = state.turn;
  const queue = mover === "X" ? state.xOrder : state.oOrder;
  const evicted = queue.length >= 3 ? (queue[0] ?? null) : null;
  const nextQueue =
    queue.length >= 3 ? [...queue.slice(1), square] : [...queue, square];

  const board = [...state.board];
  board[square - 1] = mover;
  if (evicted !== null) {
    board[evicted - 1] = null;
  }

  const winningLine = completedLine(board, mover);
  const moveCount = state.moveCount + 1;
  const outcome: VanishingGameOutcome | null =
    winningLine !== null
      ? mover === "X"
        ? "x-win"
        : "o-win"
      : moveCount >= MAX_MOVES
        ? "draw"
        : null;

  return {
    board,
    xOrder: mover === "X" ? nextQueue : [...state.xOrder],
    oOrder: mover === "O" ? nextQueue : [...state.oOrder],
    turn: mover === "X" ? "O" : "X",
    moveCount,
    lastEvicted: {
      X: mover === "X" ? evicted : state.lastEvicted.X,
      O: mover === "O" ? evicted : state.lastEvicted.O,
    },
    outcome,
    winningLine,
  };
}
