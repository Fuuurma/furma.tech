import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { placeMark } from "../src/lib/vanishing-game.ts";
import {
  buildPuzzleState,
  checkPuzzleMove,
  VANISHING_PUZZLES,
  type VanishingPuzzle,
} from "../src/lib/vanishing-puzzles.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function occupiedSquares(puzzle: VanishingPuzzle): Set<number> {
  return new Set([...puzzle.xOrder, ...puzzle.oOrder]);
}

function emptySquares(puzzle: VanishingPuzzle): number[] {
  const occupied = occupiedSquares(puzzle);
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((s) => !occupied.has(s));
}

test("the catalogue holds three distinct puzzles with unique ids", () => {
  assert.equal(VANISHING_PUZZLES.length, 3);
  const ids = VANISHING_PUZZLES.map((p) => p.id);
  assert.equal(new Set(ids).size, 3);
  const signatures = VANISHING_PUZZLES.map(
    (p) => `${p.xOrder.join(",")}|${p.oOrder.join(",")}|${p.turn}`,
  );
  assert.equal(new Set(signatures).size, 3);
});

test("every puzzle carries valid metadata and length-3 queues", () => {
  for (const puzzle of VANISHING_PUZZLES) {
    assert.ok(puzzle.id.length > 0);
    assert.ok(puzzle.title.length > 0);
    assert.ok(puzzle.prompt.length > 0);
    assert.ok(puzzle.explanation.length > 0);
    assert.ok(puzzle.turn === "X" || puzzle.turn === "O");
    for (const queue of [puzzle.xOrder, puzzle.oOrder]) {
      assert.equal(queue.length, 3, `${puzzle.id} queue length`);
      assert.equal(new Set(queue).size, 3, `${puzzle.id} queue uniqueness`);
      for (const square of queue) {
        assert.ok(
          Number.isInteger(square) && square >= 1 && square <= 9,
          `${puzzle.id} square ${square} in range`,
        );
      }
    }
  }
});

test("every puzzle's occupied squares are disjoint between X and O", () => {
  for (const puzzle of VANISHING_PUZZLES) {
    const overlap = puzzle.xOrder.filter((s) => puzzle.oOrder.includes(s));
    assert.deepEqual(overlap, [], `${puzzle.id} overlap`);
    assert.equal(occupiedSquares(puzzle).size, 6, `${puzzle.id} occupancy`);
    assert.equal(emptySquares(puzzle).length, 3, `${puzzle.id} empties`);
  }
});

test("buildPuzzleState reconstructs the position with the puzzle's turn", () => {
  for (const puzzle of VANISHING_PUZZLES) {
    const state = buildPuzzleState(puzzle);
    assert.equal(state.turn, puzzle.turn);
    assert.equal(state.outcome, null);
    assert.equal(state.winningLine, null);
    assert.deepEqual(state.xOrder, [...puzzle.xOrder]);
    assert.deepEqual(state.oOrder, [...puzzle.oOrder]);
    for (const square of puzzle.xOrder) {
      assert.equal(state.board[square - 1], "X", `${puzzle.id} X at ${square}`);
    }
    for (const square of puzzle.oOrder) {
      assert.equal(state.board[square - 1], "O", `${puzzle.id} O at ${square}`);
    }
    for (const square of emptySquares(puzzle)) {
      assert.equal(state.board[square - 1], null, `${puzzle.id} empty ${square}`);
    }
  }
});

test("every winningSquare wins immediately for puzzle.turn via placeMark", () => {
  for (const puzzle of VANISHING_PUZZLES) {
    assert.ok(puzzle.winningSquares.length > 0, `${puzzle.id} has a solution`);
    for (const square of puzzle.winningSquares) {
      const next = placeMark(buildPuzzleState(puzzle), square);
      const expected = puzzle.turn === "X" ? "x-win" : "o-win";
      assert.equal(next.outcome, expected, `${puzzle.id} square ${square}`);
      assert.ok(next.winningLine !== null, `${puzzle.id} line recorded`);
    }
  }
});

test("non-winning empty squares never solve the puzzle", () => {
  for (const puzzle of VANISHING_PUZZLES) {
    for (const square of emptySquares(puzzle)) {
      if (puzzle.winningSquares.includes(square)) continue;
      const result = checkPuzzleMove(puzzle, square);
      assert.equal(result.accepted, true, `${puzzle.id} square ${square}`);
      assert.equal(result.solved, false, `${puzzle.id} square ${square}`);
      assert.equal(result.state.outcome, null, `${puzzle.id} square ${square}`);
    }
  }
});

test("occupied and invalid squares are refused without solving", () => {
  for (const puzzle of VANISHING_PUZZLES) {
    for (const square of occupiedSquares(puzzle)) {
      const result = checkPuzzleMove(puzzle, square);
      assert.equal(result.accepted, false, `${puzzle.id} occupied ${square}`);
      assert.equal(result.solved, false, `${puzzle.id} occupied ${square}`);
    }
    for (const square of [0, 10, -1, 2.5, Number.NaN]) {
      const result = checkPuzzleMove(puzzle, square);
      assert.equal(result.accepted, false, `${puzzle.id} invalid ${square}`);
      assert.equal(result.solved, false, `${puzzle.id} invalid ${square}`);
    }
  }
});

test("every puzzle punishes classic intuition: a mirage line breaks on eviction", () => {
  for (const puzzle of VANISHING_PUZZLES) {
    const mirages = emptySquares(puzzle).filter(
      (square) => checkPuzzleMove(puzzle, square).falseWin,
    );
    assert.ok(
      mirages.length > 0,
      `${puzzle.id} must have a square that looks like a win until the oldest mark vanishes`,
    );
    for (const square of puzzle.winningSquares) {
      const result = checkPuzzleMove(puzzle, square);
      assert.equal(result.solved, true, `${puzzle.id} square ${square}`);
      assert.equal(result.falseWin, false, `${puzzle.id} square ${square}`);
      assert.ok(result.evicted !== null, `${puzzle.id} eviction recorded`);
      assert.equal(
        result.evicted,
        puzzle.turn === "X" ? puzzle.xOrder[0] : puzzle.oOrder[0],
        `${puzzle.id} evicts the queue front`,
      );
    }
  }
});

test("the case page mounts the trainer inside the example section", () => {
  const page = read("../src/app/portfolio/tic-tac-toe-disappear/page.tsx");
  assert.match(
    page,
    /import \{ VanishingPuzzles \} from "@\/components\/portfolio\/VanishingPuzzles";/,
  );
  assert.match(page, /<VanishingPuzzles \/>/);
  const turnIdx = page.indexOf("<VanishingTurn />");
  const puzzlesIdx = page.indexOf("<VanishingPuzzles />");
  const gameIdx = page.indexOf("<VanishingGame />");
  assert.ok(turnIdx >= 0, "VanishingTurn must stay mounted");
  assert.ok(puzzlesIdx > turnIdx, "VanishingPuzzles mounts below VanishingTurn");
  assert.ok(gameIdx > puzzlesIdx, "VanishingPuzzles mounts above VanishingGame");
  const exampleIdx = page.indexOf('id="example"');
  assert.ok(exampleIdx >= 0 && exampleIdx < puzzlesIdx);
});

test("the trainer component is a client module wired to the puzzle engine", () => {
  const component = read("../src/components/portfolio/VanishingPuzzles.tsx");
  assert.match(component, /"use client";/);
  assert.match(component, /from "@\/lib\/vanishing-puzzles"/);
  assert.match(component, /checkPuzzleMove\(/);
  assert.match(component, /buildPuzzleState\(/);
  assert.match(component, /VANISHING_PUZZLES/);
  assert.match(component, /<button/);
  assert.match(component, /aria-label/);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /Retry/);
  assert.match(component, /Next puzzle/);
  assert.doesNotMatch(component, /trackEvent/);
  assert.doesNotMatch(component, /console\.log/);
  assert.doesNotMatch(component, /style=\{/);
  assert.doesNotMatch(component, /#[0-9a-fA-F]{3,8}\b/);
});
