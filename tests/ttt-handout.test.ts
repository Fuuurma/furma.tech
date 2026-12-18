import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import {
  STARTING_BOARD,
  createStartingState,
  tryMove,
} from "../src/lib/vanishing-turn.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { buildTttHandout } = await import("../src/lib/ttt-handout.ts");

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function emptySquares(): number[] {
  return STARTING_BOARD.flatMap((mark, index) =>
    mark === null ? [index + 1] : [],
  );
}

test("the handout renders the starting board as a numbered 3x3 grid", () => {
  const handout = buildTttHandout();
  assert.ok(
    handout.includes("| 1 X | 2 X | 3   |"),
    "first row must show X at squares 1 and 2, empty at 3",
  );
  assert.ok(
    handout.includes("| 4 O | 5 X | 6 O |"),
    "second row must show O at 4, X at 5, O at 6",
  );
  assert.ok(
    handout.includes("| 7   | 8   | 9 O |"),
    "third row must be empty at 7 and 8, O at 9",
  );
});

test("the handout states the vanish rule in one plain sentence", () => {
  const handout = buildTttHandout();
  assert.match(handout, /the oldest X on the board vanishes/);
  assert.match(handout, /before any line is checked/);
});

test("the handout names the computed winning square and line", () => {
  const start = createStartingState();
  const win = emptySquares()
    .map((square) => tryMove(start, square))
    .find((state) => state.outcome === "win");
  assert.ok(win, "the starting position must have a winning move");
  assert.ok(win.winningLine, "a win must carry a winning line");
  const handout = buildTttHandout();
  assert.ok(
    handout.includes(`Square ${win.choice} wins`),
    `handout must name square ${win.choice} as the winner`,
  );
  assert.ok(
    handout.includes(win.winningLine.join(", ")),
    `handout must name the winning line ${win.winningLine.join(", ")}`,
  );
});

test("the handout warns about a real false-win among the other squares", () => {
  const start = createStartingState();
  const win = emptySquares()
    .map((square) => ({ square, state: tryMove(start, square) }))
    .find((trial) => trial.state.outcome === "win");
  assert.ok(win);
  const trap = emptySquares()
    .filter((square) => square !== win.square)
    .map((square) => ({ square, state: tryMove(start, square) }))
    .find((trial) => trial.state.outcome === "false-win");
  assert.ok(trap, "a non-winning empty square must produce a false-win");
  const handout = buildTttHandout();
  assert.match(handout, /completed before the eviction is not a win/i);
  assert.ok(
    handout.includes(`Square ${trap.square}`),
    `handout must name square ${trap.square} as the trap`,
  );
  assert.match(handout, /false win/i);
});

test("the handout carries at least two blank practice grids", () => {
  const handout = buildTttHandout();
  const blankRows = handout.match(/^\|(?:\s*\d+\s*\|){3}$/gm) ?? [];
  assert.ok(
    blankRows.length >= 6,
    `expected at least two blank 3x3 grids, found ${blankRows.length} empty rows`,
  );
  assert.match(handout, /practice/i);
});

test("the case page mounts the handout directly after the worked example", () => {
  const page = read("../src/app/portfolio/tic-tac-toe-disappear/page.tsx");
  assert.match(
    page,
    /import \{ TttHandout \} from "@\/components\/portfolio\/TttHandout";/,
  );
  assert.equal(page.match(/<TttHandout \/>/g)?.length, 1);
  assert.ok(
    page.indexOf("<VanishingTurn />") < page.indexOf("<TttHandout />"),
    "the handout mounts directly after VanishingTurn",
  );
  assert.ok(
    page.indexOf("<TttHandout />") <
      page.indexOf("<PortfolioExampleContinuation"),
    "the handout stays inside the example block, before the continuation",
  );
});

test("the handout component downloads markdown and reports the event", () => {
  const component = read("../src/components/portfolio/TttHandout.tsx");
  assert.match(component, /"use client"/);
  assert.match(component, /buildTttHandout\(\)/);
  assert.match(component, /new Blob\(/);
  assert.match(component, /createObjectURL/);
  assert.match(component, /tic-tac-toe-vanishing-handout\.md/);
  assert.match(component, /trackEvent\("ttt_handout_download", \{ product: "tic-tac-toe" \}\)/);
});
