import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  STARTING_BOARD,
  createStartingState,
  tryMove,
} from "../src/lib/vanishing-turn.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

test("the starting position holds X at 1, 2, 5 and O at 4, 6, 9", () => {
  const state = createStartingState();
  assert.deepEqual(STARTING_BOARD, ["X", "X", null, "O", "X", "O", null, null, "O"]);
  assert.deepEqual(state.board, ["X", "X", null, "O", "X", "O", null, null, "O"]);
  assert.deepEqual(state.xOrder, [1, 2, 5]);
  assert.deepEqual(state.oOrder, [4, 6, 9]);
  assert.equal(state.choice, null);
  assert.equal(state.evicted, null);
  assert.equal(state.outcome, null);
  assert.equal(state.winningLine, null);
});

test("playing 3 evicts square 1 and the apparent top-row win breaks", () => {
  const state = tryMove(createStartingState(), 3);
  assert.deepEqual(state.board, [null, "X", "X", "O", "X", "O", null, null, "O"]);
  assert.deepEqual(state.xOrder, [2, 5, 3]);
  assert.deepEqual(state.oOrder, [4, 6, 9]);
  assert.equal(state.choice, 3);
  assert.equal(state.evicted, 1);
  assert.equal(state.outcome, "false-win");
  assert.equal(state.winningLine, null);
});

test("playing 8 evicts square 1 and completes the middle column", () => {
  const state = tryMove(createStartingState(), 8);
  assert.deepEqual(state.board, [null, "X", null, "O", "X", "O", null, "X", "O"]);
  assert.deepEqual(state.xOrder, [2, 5, 8]);
  assert.deepEqual(state.oOrder, [4, 6, 9]);
  assert.equal(state.choice, 8);
  assert.equal(state.evicted, 1);
  assert.equal(state.outcome, "win");
  assert.deepEqual(state.winningLine, [2, 5, 8]);
});

test("playing 7 evicts square 1 and completes no line", () => {
  const state = tryMove(createStartingState(), 7);
  assert.deepEqual(state.board, [null, "X", null, "O", "X", "O", "X", null, "O"]);
  assert.deepEqual(state.xOrder, [2, 5, 7]);
  assert.deepEqual(state.oOrder, [4, 6, 9]);
  assert.equal(state.choice, 7);
  assert.equal(state.evicted, 1);
  assert.equal(state.outcome, "no-line");
  assert.equal(state.winningLine, null);
});

test("occupied squares are refused and leave the position untouched", () => {
  const start = createStartingState();
  for (const square of [1, 2, 4, 5, 6, 9]) {
    assert.equal(tryMove(start, square), start, `square ${square}`);
  }
});

test("invalid squares are refused and leave the position untouched", () => {
  const start = createStartingState();
  for (const square of [0, 10, -1, 2.5, Number.NaN]) {
    assert.equal(tryMove(start, square), start, `square ${square}`);
  }
});

test("a second move after the first is ignored", () => {
  const won = tryMove(createStartingState(), 8);
  assert.equal(tryMove(won, 3), won);
  assert.equal(tryMove(won, 7), won);
  assert.equal(tryMove(won, 3).choice, 8);
});

test("reset restores the exact starting position and playability", () => {
  const start = createStartingState();
  const reset = createStartingState();
  assert.deepEqual(reset, start);
  assert.notEqual(reset.board, start.board);
  const replayed = tryMove(reset, 8);
  assert.equal(replayed.outcome, "win");
  assert.deepEqual(replayed.xOrder, [2, 5, 8]);
});

test("tryMove is pure and never mutates the starting position", () => {
  const start = createStartingState();
  tryMove(start, 3);
  tryMove(start, 8);
  assert.deepEqual(start.board, ["X", "X", null, "O", "X", "O", null, null, "O"]);
  assert.deepEqual(start.xOrder, [1, 2, 5]);
  assert.equal(start.choice, null);
});

test("the case page mounts the worked example in place of the three blocks", () => {
  const page = read("../src/app/portfolio/tic-tac-toe-disappear/page.tsx");
  assert.match(page, /import \{ VanishingTurn \} from "@\/components\/portfolio\/VanishingTurn";/);
  assert.match(page, /<VanishingTurn \/>/);
  assert.doesNotMatch(page, /The fourth evicts/);
  assert.doesNotMatch(page, /The line reopens/);
  assert.match(page, /label="The rule"/);
  assert.match(page, /title="Hold three\. Lose one to place another\."/);
  assert.match(page, /Play a game/);
  assert.match(page, /primaryLabel="Play Tic-Tac-Toe Disappear"/);
  assert.match(page, /secondaryLabel="Write about Tic-Tac-Toe"/);
});

test("the example wires the production transition into accessible controls", () => {
  const component = read("../src/components/portfolio/VanishingTurn.tsx");
  assert.match(component, /from "@\/lib\/vanishing-turn"/);
  assert.match(component, /tryMove\(/);
  assert.match(component, /createStartingState\(/);
  assert.match(component, /<button/);
  assert.match(component, /role="status"/);
  assert.match(component, /Which move wins for X/);
  assert.match(component, /oldest/);
  assert.match(component, /Try again/);
});

test("the production transition is exported from the lib module", () => {
  const lib = read("../src/lib/vanishing-turn.ts");
  assert.match(lib, /export function tryMove\(/);
  assert.match(lib, /export function createStartingState\(/);
});
