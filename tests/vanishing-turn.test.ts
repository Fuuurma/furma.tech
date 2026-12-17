import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  STARTING_BOARD,
  createStartingState,
  tryMove,
} from "../src/lib/vanishing-turn.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

async function renderVanishingTurn(): Promise<string> {
  const source = read("../src/components/portfolio/VanishingTurn.tsx").replace(
    /from\s+"@\/lib\/vanishing-turn"/,
    'from "../src/lib/vanishing-turn.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "VanishingTurn.tsx",
  }).outputText;
  const generated = fileURLToPath(
    new URL(`./.vanishing-turn-${process.pid}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    const mod = (await import(pathToFileURL(generated).href)) as {
      VanishingTurn: () => React.ReactNode;
    };
    return renderToStaticMarkup(createElement(mod.VanishingTurn));
  } finally {
    rmSync(generated, { force: true });
  }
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
  assert.equal(page.match(/<VanishingTurn \/>/g)?.length, 1);
  assert.ok(
    page.indexOf('label="The rule"') < page.indexOf("<VanishingTurn />"),
    "the worked example mounts inside The rule section",
  );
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
  assert.match(component, /resolved \? \(\s*<button[\s\S]*?Try again/);
  assert.match(
    component,
    /role="status"[^>]*>\s*\{outcomeText\(state\)\}/,
  );
  assert.match(
    component,
    /const next = tryMove\(state, square\);[\s\S]*?if \(next === state\) return;/,
  );
  assert.match(component, /tryAgainRef\.current\?\.focus\(\)/);
  assert.match(component, /firstChoiceRef\.current\?\.focus\(\)/);
  assert.match(component, /Tic-tac-toe position, X to move/);
  assert.match(component, /Tic-tac-toe position after the move/);
  assert.match(component, /border-dashed/);
  assert.match(component, /reopened/);
  assert.doesNotMatch(component, /tabIndex=\{0\}/);
});

test("the production transition is exported from the lib module", () => {
  const lib = read("../src/lib/vanishing-turn.ts");
  assert.match(lib, /export function tryMove\(/);
  assert.match(lib, /export function createStartingState\(/);
});

test("server render keeps the text fallback and offers only usable squares as buttons", async () => {
  const markup = await renderVanishingTurn();
  assert.match(markup, /Which move wins for X\?/);
  assert.match(markup, /empty squares are 3, 7 and 8/);
  assert.match(markup, /Square 1: X, oldest mark/);
  assert.equal(markup.match(/<button/g)?.length, 3);
  for (const square of [3, 7, 8]) {
    assert.match(
      markup,
      new RegExp(`aria-label="Square ${square}: empty, place X"`),
    );
  }
  assert.doesNotMatch(markup, /aria-label="Square [124569]: empty, place X"/);
  assert.equal(markup.match(/role="img"/g)?.length, 6);
  assert.doesNotMatch(markup, /Try again/);
  assert.match(markup, /role="status"/);
});
