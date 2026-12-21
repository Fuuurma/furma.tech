import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  createVanishingGame,
  MAX_MOVES,
  placeMark,
  type VanishingGameState,
} from "../src/lib/vanishing-game.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function playSequence(moves: readonly number[]): VanishingGameState {
  let state = createVanishingGame();
  for (const square of moves) {
    state = placeMark(state, square);
  }
  return state;
}

test("createVanishingGame starts empty with X to move", () => {
  const state = createVanishingGame();
  assert.equal(state.board.length, 9);
  assert.ok(state.board.every((cell) => cell === null));
  assert.deepEqual(state.xOrder, []);
  assert.deepEqual(state.oOrder, []);
  assert.equal(state.turn, "X");
  assert.equal(state.moveCount, 0);
  assert.deepEqual(state.lastEvicted, { X: null, O: null });
  assert.equal(state.outcome, null);
  assert.equal(state.winningLine, null);
});

test("placeMark alternates X and O and tracks moveCount and queues", () => {
  const s1 = placeMark(createVanishingGame(), 1);
  assert.equal(s1.board[0], "X");
  assert.equal(s1.turn, "O");
  assert.equal(s1.moveCount, 1);
  assert.deepEqual(s1.xOrder, [1]);
  assert.deepEqual(s1.oOrder, []);

  const s2 = placeMark(s1, 4);
  assert.equal(s2.board[3], "O");
  assert.equal(s2.turn, "X");
  assert.equal(s2.moveCount, 2);
  assert.deepEqual(s2.xOrder, [1]);
  assert.deepEqual(s2.oOrder, [4]);
});

test("placing a fourth mark evicts the oldest mark before the win check", () => {
  const beforeFourthX = playSequence([1, 4, 2, 6, 5, 9]);
  assert.equal(beforeFourthX.turn, "X");
  assert.deepEqual(beforeFourthX.xOrder, [1, 2, 5]);
  assert.deepEqual(beforeFourthX.oOrder, [4, 6, 9]);
  assert.equal(beforeFourthX.outcome, null);

  const falseWin = placeMark(beforeFourthX, 3);
  assert.equal(falseWin.outcome, null);
  assert.equal(falseWin.winningLine, null);
  assert.equal(falseWin.board[0], null);
  assert.equal(falseWin.board[2], "X");
  assert.deepEqual(falseWin.xOrder, [2, 5, 3]);
  assert.deepEqual(falseWin.lastEvicted, { X: 1, O: null });
  assert.equal(falseWin.turn, "O");

  const realWin = placeMark(beforeFourthX, 8);
  assert.equal(realWin.outcome, "x-win");
  assert.deepEqual(realWin.winningLine, [2, 5, 8]);
  assert.equal(realWin.board[0], null);
  assert.deepEqual(realWin.xOrder, [2, 5, 8]);
  assert.deepEqual(realWin.lastEvicted, { X: 1, O: null });
});

test("win detection works for both X and O", () => {
  const xWin = playSequence([1, 4, 2, 5, 3]);
  assert.equal(xWin.outcome, "x-win");
  assert.deepEqual(xWin.winningLine, [1, 2, 3]);
  assert.equal(xWin.moveCount, 5);

  const oWin = playSequence([1, 4, 2, 5, 7, 6]);
  assert.equal(oWin.outcome, "o-win");
  assert.deepEqual(oWin.winningLine, [4, 5, 6]);
  assert.equal(oWin.moveCount, 6);
});

test("refusal cases return the identical state reference", () => {
  const start = createVanishingGame();
  assert.equal(placeMark(start, 0), start);
  assert.equal(placeMark(start, 10), start);
  assert.equal(placeMark(start, -1), start);
  assert.equal(placeMark(start, 1.5), start);
  assert.equal(placeMark(start, Number.NaN), start);

  const afterX = placeMark(start, 5);
  assert.equal(placeMark(afterX, 5), afterX);

  const finished = playSequence([1, 4, 2, 5, 3]);
  assert.equal(finished.outcome, "x-win");
  assert.equal(placeMark(finished, 9), finished);
});

test("100 half-moves without a win ends in a draw", () => {
  let state = createVanishingGame();
  const xCycle = [1, 2, 6, 8];
  const oCycle = [3, 4, 7, 9];
  let xi = 0;
  let oi = 0;

  for (let move = 0; move < MAX_MOVES; move += 1) {
    const square =
      state.turn === "X"
        ? xCycle[xi++ % xCycle.length]!
        : oCycle[oi++ % oCycle.length]!;
    const next = placeMark(state, square);
    assert.notEqual(next, state, `move ${move + 1} on square ${square} should succeed`);
    state = next;
    if (move < MAX_MOVES - 1) {
      assert.equal(state.outcome, null, `unexpected finish at move ${move + 1}`);
    }
  }

  assert.equal(state.moveCount, MAX_MOVES);
  assert.equal(state.outcome, "draw");
  assert.equal(state.winningLine, null);
  assert.equal(placeMark(state, 5), state);
});

test("VanishingGame component mirrors VanishingTurn patterns and fires vanishing_game_finish once", () => {
  const source = read("../src/components/portfolio/VanishingGame.tsx");
  assert.match(source, /"use client";/);
  assert.match(source, /from "@\/lib\/vanishing-game"/);
  assert.match(source, /from "@\/lib\/track-event"/);
  assert.match(source, /role="group"/);
  assert.match(source, /role="status"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /border-dashed/);
  assert.match(source, /Play again/);
  assert.match(
    source,
    /trackEvent\("vanishing_game_finish",\s*\{\s*product:\s*"tic-tac-toe",\s*outcome:\s*next\.outcome,\s*\}\)/,
  );
  assert.equal(
    source.match(/vanishing_game_finish/g)?.length,
    1,
    "finish event must be emitted from a single guarded call site",
  );
  assert.match(source, /finishedRef\.current/);
});

test("Tic-Tac-Toe case page mounts VanishingGame below VanishingTurn under its own heading", () => {
  const page = read("../src/app/portfolio/tic-tac-toe-disappear/page.tsx");
  assert.match(
    page,
    /import \{ VanishingGame \} from "@\/components\/portfolio\/VanishingGame";/,
  );
  const turnIdx = page.indexOf("<VanishingTurn />");
  const gameIdx = page.indexOf("<VanishingGame />");
  assert.ok(turnIdx >= 0, "VanishingTurn must stay mounted");
  assert.ok(gameIdx > turnIdx, "VanishingGame must mount below VanishingTurn");
  const between = page.slice(turnIdx, gameIdx);
  assert.match(between, /<h3\b[^>]*>\s*Play a full game\s*<\/h3>/);
});
