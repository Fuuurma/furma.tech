import {
  STARTING_BOARD,
  createStartingState,
  tryMove,
  type Mark,
} from "./vanishing-turn";

function boardGrid(board: readonly (Mark | null)[]): string {
  const rows: string[] = [];
  for (let row = 0; row < 3; row += 1) {
    const cells: string[] = [];
    for (let col = 0; col < 3; col += 1) {
      const square = row * 3 + col + 1;
      const mark = board[row * 3 + col];
      cells.push((mark === null ? `${square}` : `${square} ${mark}`).padEnd(3));
    }
    rows.push(`| ${cells.join(" | ")} |`);
  }
  return rows.join("\n");
}

export function buildTttHandout(): string {
  const start = createStartingState();
  const trials = start.board.flatMap((mark, index) =>
    mark === null ? [{ square: index + 1, state: tryMove(start, index + 1) }] : [],
  );
  const win = trials.find((trial) => trial.state.outcome === "win");
  const trap = trials.find((trial) => trial.state.outcome === "false-win");
  if (
    !win ||
    win.state.winningLine === null ||
    win.state.evicted === null ||
    !trap ||
    trap.state.evicted === null
  ) {
    throw new Error("ttt-handout: starting position has no win or false-win");
  }
  const winLine = win.state.winningLine;
  const winBoard = win.state.board;
  const blank = new Array<Mark | null>(9).fill(null);
  return [
    "# Tic-Tac-Toe — the vanishing-move puzzle",
    "",
    "Three pieces each. When X places a new mark, the oldest X on the board vanishes the moment the new mark lands, before any line is checked.",
    "",
    "## The starting position",
    "",
    `X holds squares ${start.xOrder.join(", ")}; O holds squares ${start.oOrder.join(", ")}. It is X to move — which square wins?`,
    "",
    boardGrid(STARTING_BOARD),
    "",
    "## The trap",
    "",
    `A line completed before the eviction is not a win: the vanish happens first. Square ${trap.square} looks like it finishes a line, but the oldest X at square ${trap.state.evicted} vanishes as the new mark lands and the line breaks — a false win.`,
    "",
    "## The winning move",
    "",
    `Square ${win.square} wins for X: the oldest X at square ${win.state.evicted} vanishes, and the line through squares ${winLine.join(", ")} is complete.`,
    "",
    boardGrid(winBoard),
    "",
    "## Practice",
    "",
    "Two blank boards. Play the vanish rule by hand — three pieces each, and the oldest vanishes on every new placement.",
    "",
    boardGrid(blank),
    "",
    boardGrid(blank),
    "",
  ].join("\n");
}
