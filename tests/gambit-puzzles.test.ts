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
  GAMBIT_CARDS,
  currentCard,
  isValidSquare,
  legalMoves,
  playMove,
} from "../src/lib/gambit-turn.ts";
import {
  GAMBIT_PUZZLES,
  checkPuzzleMove,
  createPuzzleState,
} from "../src/lib/gambit-puzzles.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function moveTexts(puzzleId: string): string[] {
  const puzzle = GAMBIT_PUZZLES.find((entry) => entry.id === puzzleId);
  assert.ok(puzzle, puzzleId);
  return legalMoves(createPuzzleState(puzzle)).map(
    (move) => `${move.from}-${move.to}`,
  );
}

test("there are exactly three puzzles, one per card type in the deck", () => {
  assert.equal(GAMBIT_PUZZLES.length, 3);
  assert.equal(new Set(GAMBIT_PUZZLES.map((puzzle) => puzzle.id)).size, 3);
  const cardById = new Map(GAMBIT_CARDS.map((card) => [card.id, card]));
  const covered = GAMBIT_PUZZLES.map((puzzle) => {
    const card = cardById.get(puzzle.cardId);
    assert.ok(card, `${puzzle.id}: unknown card ${puzzle.cardId}`);
    return card.pieceType;
  });
  assert.deepEqual([...covered].sort(), ["bishop", "knight", "rook"]);
  assert.deepEqual(
    GAMBIT_PUZZLES.map((puzzle) => puzzle.cardId),
    ["knight-move", "rook-move", "bishop-move"],
  );
});

test("every puzzle carries valid squares, a black target and a winning square pair", () => {
  for (const puzzle of GAMBIT_PUZZLES) {
    assert.ok(puzzle.title.length > 0, puzzle.id);
    assert.ok(puzzle.prompt.length > 0, puzzle.id);
    assert.ok(puzzle.goalLabel.length > 0, puzzle.id);
    assert.ok(puzzle.hint.length > 0, puzzle.id);
    assert.equal(isValidSquare(puzzle.targetSquare), true, puzzle.id);
    assert.equal(isValidSquare(puzzle.solution.from), true, puzzle.id);
    assert.equal(isValidSquare(puzzle.solution.to), true, puzzle.id);
    assert.equal(puzzle.solution.to, puzzle.targetSquare, puzzle.id);
    const squares = puzzle.pieces.map((piece) => piece.square);
    assert.equal(new Set(squares).size, squares.length, `${puzzle.id}: duplicate squares`);
    for (const piece of puzzle.pieces) {
      assert.equal(isValidSquare(piece.square), true, `${puzzle.id}: ${piece.square}`);
    }
    const target = puzzle.pieces.find((piece) => piece.square === puzzle.targetSquare);
    assert.ok(target, `${puzzle.id}: target square holds a piece`);
    assert.equal(target.color, "black", `${puzzle.id}: target is black`);
    const mover = puzzle.pieces.find((piece) => piece.square === puzzle.solution.from);
    assert.ok(mover, `${puzzle.id}: solution origin holds a piece`);
    assert.equal(mover.color, "white", `${puzzle.id}: mover is white`);
    const card = GAMBIT_CARDS.find((entry) => entry.id === puzzle.cardId);
    assert.ok(card, puzzle.id);
    assert.equal(mover.type, card.pieceType, `${puzzle.id}: mover matches the card`);
  }
});

test("createPuzzleState awaits a move on the puzzle card with copied pieces", () => {
  for (const puzzle of GAMBIT_PUZZLES) {
    const state = createPuzzleState(puzzle);
    assert.equal(state.phase, "awaiting-move", puzzle.id);
    assert.equal(currentCard(state).id, puzzle.cardId, puzzle.id);
    assert.equal(state.playedMove, null, puzzle.id);
    assert.deepEqual(state.moveHistory, [], puzzle.id);
    assert.deepEqual(state.pieces, puzzle.pieces, puzzle.id);
    assert.notEqual(state.pieces, puzzle.pieces, `${puzzle.id}: pieces array is copied`);
    for (let index = 0; index < state.pieces.length; index += 1) {
      assert.notEqual(state.pieces[index], puzzle.pieces[index], `${puzzle.id}: piece ${index} is copied`);
    }
  }
});

test("each puzzle offers exactly its pinned legal moves under its card", () => {
  assert.deepEqual(moveTexts("knight-jumps-the-pawn"), [
    "c3-a2", "c3-a4", "c3-b1", "c3-b5", "c3-d1", "c3-d5", "c3-e2", "c3-e4",
  ]);
  assert.deepEqual(moveTexts("rook-takes-the-file"), [
    "h1-f1", "h1-g1", "h1-h2", "h1-h3", "h1-h4", "h1-h5", "h1-h6",
  ]);
  assert.deepEqual(moveTexts("bishop-crosses-the-board"), [
    "b2-a3", "b2-c1", "b2-c3", "b2-d4", "b2-e5",
  ]);
});

test("every solution is legal, captures the black target and is the sole capture of it", () => {
  for (const puzzle of GAMBIT_PUZZLES) {
    const moves = legalMoves(createPuzzleState(puzzle));
    const solution = moves.find(
      (move) => move.from === puzzle.solution.from && move.to === puzzle.solution.to,
    );
    assert.ok(solution, `${puzzle.id}: solution is legal`);
    assert.equal(solution.to, puzzle.targetSquare, puzzle.id);
    assert.equal(solution.captured, "pawn", `${puzzle.id}: captures the pawn`);
    const toTarget = moves.filter((move) => move.to === puzzle.targetSquare);
    assert.deepEqual(toTarget, [solution], `${puzzle.id}: sole move onto the target`);
    const played = playMove(createPuzzleState(puzzle), puzzle.solution.from, puzzle.solution.to);
    assert.equal(played.phase, "turn-ended", puzzle.id);
    assert.deepEqual(played.playedMove, solution, puzzle.id);
    assert.equal(
      played.pieces.some((piece) => piece.square === puzzle.targetSquare && piece.color === "black"),
      false,
      `${puzzle.id}: black target removed`,
    );
  }
});

test("checkPuzzleMove accepts only the winning move and returns its played move", () => {
  for (const puzzle of GAMBIT_PUZZLES) {
    const result = checkPuzzleMove(puzzle, puzzle.solution.from, puzzle.solution.to);
    assert.equal(result.ok, true, puzzle.id);
    if (result.ok) {
      assert.deepEqual(
        { from: result.move.from, to: result.move.to },
        puzzle.solution,
        puzzle.id,
      );
      assert.equal(result.move.captured, "pawn", puzzle.id);
      assert.equal(result.move.to, puzzle.targetSquare, puzzle.id);
    }
  }
});

test("checkPuzzleMove distinguishes illegal moves from legal non-winning moves", () => {
  for (const puzzle of GAMBIT_PUZZLES) {
    const moves = legalMoves(createPuzzleState(puzzle));
    const other = moves.find(
      (move) => !(move.from === puzzle.solution.from && move.to === puzzle.solution.to),
    );
    assert.ok(other, `${puzzle.id}: a legal non-winning move exists`);
    assert.deepEqual(checkPuzzleMove(puzzle, other.from, other.to), {
      ok: false,
      reason: "legal-non-winning-move",
    });

    const illegal = checkPuzzleMove(puzzle, puzzle.solution.from, puzzle.solution.from);
    assert.deepEqual(illegal, { ok: false, reason: "illegal-move" }, puzzle.id);
    assert.deepEqual(checkPuzzleMove(puzzle, "z9", puzzle.targetSquare), {
      ok: false,
      reason: "illegal-move",
    });
    assert.deepEqual(checkPuzzleMove(puzzle, puzzle.solution.from, "i9"), {
      ok: false,
      reason: "illegal-move",
    });
    assert.deepEqual(checkPuzzleMove(puzzle, "a1", "a2"), {
      ok: false,
      reason: "illegal-move",
    }, `${puzzle.id}: a decoy piece cannot move under the card`);
    assert.notEqual(
      illegal.ok ? "" : illegal.reason,
      "legal-non-winning-move",
      `${puzzle.id}: reasons differ`,
    );
  }
});

test("the case page mounts the trainer once inside the example section, in order", () => {
  const page = read("../src/app/portfolio/gambit-deck/page.tsx");
  assert.match(
    page,
    /import \{ GambitPuzzles \} from "@\/components\/portfolio\/GambitPuzzles";/,
  );
  assert.equal(page.match(/<GambitPuzzles \/>/g)?.length, 1);
  const sectionStart = page.indexOf('<ProjectSection id="example"');
  const sectionEnd = page.indexOf("</ProjectSection>", sectionStart);
  assert.ok(sectionStart !== -1 && sectionEnd !== -1, "example section exists");
  const order = [
    "<GambitTurn />",
    "<GambitRuleSheet />",
    "<GambitOwnPosition />",
    "<GambitPuzzles />",
    "<PortfolioExampleContinuation",
    "<TryWriteLink",
    "<BetaChallengeNote",
  ];
  let previous = sectionStart;
  for (const marker of order) {
    const at = page.indexOf(marker, previous);
    assert.ok(at !== -1 && at < sectionEnd, `${marker} inside the example section, in order`);
    previous = at;
  }
});

const componentSource = read("../src/components/portfolio/GambitPuzzles.tsx");

test("the component is a client trainer wired to the pure puzzle module only", () => {
  assert.match(componentSource, /^"use client";/);
  assert.match(componentSource, /from "@\/lib\/gambit-puzzles"/);
  assert.match(componentSource, /from "@\/lib\/gambit-turn"/);
  assert.match(componentSource, /GAMBIT_PUZZLES/);
  assert.match(componentSource, /createPuzzleState\(/);
  assert.match(componentSource, /checkPuzzleMove\(/);
  assert.match(componentSource, /legalMoves\(/);
  assert.match(componentSource, /playMove\(/);
  assert.match(componentSource, /rule="status"|role="status"/);
  assert.match(componentSource, /aria-live="polite"/);
  assert.match(componentSource, /aria-expanded=/);
  assert.match(componentSource, /aria-pressed=/);
  assert.match(componentSource, /min-h-\[44px\]/);
  assert.match(componentSource, /focus-visible/);
  assert.match(componentSource, /grid-cols-8/);
  assert.match(componentSource, /motion-safe:/);
  assert.match(componentSource, /Show a hint/);
  assert.match(componentSource, /Reset puzzle/);
  assert.match(componentSource, /Solved/);
});

test("the component carries no tracking, storage, inline style, any or raw colour", () => {
  assert.doesNotMatch(componentSource, /trackEvent/);
  assert.doesNotMatch(componentSource, /track-event/);
  assert.doesNotMatch(componentSource, /localStorage|sessionStorage|indexedDB/);
  assert.doesNotMatch(componentSource, /fetch\(|XMLHttpRequest|Math\.random|console\./);
  assert.doesNotMatch(componentSource, /style=\{/);
  assert.doesNotMatch(componentSource, /:\s*any\b/);
  assert.doesNotMatch(componentSource, /#[0-9a-fA-F]{3,8}\b/);
  const lib = read("../src/lib/gambit-puzzles.ts");
  assert.match(lib, /from "#gambit-turn"/);
  assert.match(lib, /legalMoves/);
  assert.match(lib, /playMove/);
  assert.doesNotMatch(lib, /Math\.random|localStorage|fetch\(/);
});

let moduleCounter = 0;

async function loadPuzzlesModule() {
  const source = componentSource
    .replace(/from\s+"@\/lib\/gambit-turn"/g, 'from "../src/lib/gambit-turn.ts"')
    .replace(/from\s+"@\/lib\/gambit-puzzles"/g, 'from "../src/lib/gambit-puzzles.ts"');
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "GambitPuzzles.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.gambit-puzzles-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      GambitPuzzles: () => React.ReactNode;
      GambitPuzzlesView: (props: Record<string, unknown>) => React.ReactNode;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

function baseViewProps(overrides: Record<string, unknown> = {}) {
  const puzzle = GAMBIT_PUZZLES[0];
  return {
    puzzle,
    pieces: puzzle.pieces,
    selectedFrom: null,
    feedback: null,
    solvedMove: null,
    hintOpen: false,
    hydrated: true,
    onSelectPuzzle: () => {},
    onSquare: () => {},
    onToggleHint: () => {},
    onReset: () => {},
    ...overrides,
  };
}

test("the server render explains the trainer and offers no inert controls", async () => {
  const { GambitPuzzles } = await loadPuzzlesModule();
  const markup = renderToStaticMarkup(createElement(GambitPuzzles));
  assert.match(markup, /Card-constraint trainer/);
  assert.match(markup, /Three one-move puzzles, one per card/);
  assert.match(markup, /Jump to the pawn|c3|d5/);
  assert.match(markup, /Knight moves only/);
  assert.match(markup, /role="status"[^>]*aria-live="polite"/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
});

test("the hydrated view offers the selector, the movable square and the hint door", async () => {
  const { GambitPuzzlesView } = await loadPuzzlesModule();
  const markup = renderToStaticMarkup(
    createElement(GambitPuzzlesView, baseViewProps()),
  );
  for (const puzzle of GAMBIT_PUZZLES) {
    assert.match(markup, new RegExp(`>${puzzle.title}<`), puzzle.title);
  }
  assert.equal(markup.match(/aria-pressed="true"/g)?.length, 1);
  assert.match(markup, /aria-label="Select knight on c3"/);
  assert.match(markup, /Capture the pawn on d5/);
  assert.match(markup, /Show a hint/);
  assert.match(markup, /aria-expanded="false"/);
  assert.match(markup, /Reset puzzle/);
  assert.doesNotMatch(markup, new RegExp(GAMBIT_PUZZLES[0].hint.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.equal(markup.match(/<button/g)?.length ?? 0, 6);
});

test("a selected piece turns its legal destinations into labelled play buttons", async () => {
  const { GambitPuzzlesView } = await loadPuzzlesModule();
  const markup = renderToStaticMarkup(
    createElement(GambitPuzzlesView, baseViewProps({ selectedFrom: "c3" })),
  );
  assert.match(markup, /aria-label="Play knight from c3 to d5, capturing the pawn"/);
  assert.match(markup, /aria-label="Play knight from c3 to a2"/);
  assert.match(markup, /knight on c3: choose a highlighted square/);
});

test("the hint toggle reveals the puzzle hint", async () => {
  const { GambitPuzzlesView } = await loadPuzzlesModule();
  const markup = renderToStaticMarkup(
    createElement(GambitPuzzlesView, baseViewProps({ hintOpen: true })),
  );
  assert.match(markup, /aria-expanded="true"/);
  assert.match(markup, /Hide the hint/);
  assert.match(markup, /two squares up and one sideways lands on d5/);
});

test("wrong-move feedback is announced and the solved view closes the puzzle", async () => {
  const { GambitPuzzlesView } = await loadPuzzlesModule();
  const feedbackMarkup = renderToStaticMarkup(
    createElement(
      GambitPuzzlesView,
      baseViewProps({ feedback: "Legal knight move, but not the puzzle move: it does not capture the pawn on d5. Try again." }),
    ),
  );
  assert.match(feedbackMarkup, /but not the puzzle move/);

  const puzzle = GAMBIT_PUZZLES[0];
  const solvedMove = { from: "c3", to: "d5", piece: "knight" as const, captured: "pawn" as const };
  const solvedPieces = playMove(createPuzzleState(puzzle), "c3", "d5").pieces;
  const solvedMarkup = renderToStaticMarkup(
    createElement(
      GambitPuzzlesView,
      baseViewProps({ pieces: solvedPieces, solvedMove }),
    ),
  );
  assert.match(solvedMarkup, /Solved\. Knight moves only: knight c3 \u2192 d5 captures the pawn on d5\./);
  assert.match(solvedMarkup, /Reset puzzle/);
  assert.doesNotMatch(solvedMarkup, /Play knight from/);
});
