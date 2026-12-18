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
  INITIAL_PIECES,
  createGambitTurnState,
  currentCard,
  drawCard,
  legalMoves,
  playMove,
  resetGambitTurnState,
  type GambitTurnState,
} from "../src/lib/gambit-turn.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function moveTexts(state: GambitTurnState): string[] {
  return legalMoves(state).map((move) => `${move.from}-${move.to}`);
}

function stateWithCard(cardIndex: number): GambitTurnState {
  return {
    ...createGambitTurnState(),
    cardIndex,
    phase: "awaiting-move",
  };
}

test("the sample position is a few white and black pieces on a1 to h8", () => {
  assert.equal(INITIAL_PIECES.length, 8);
  const squares = INITIAL_PIECES.map((piece) => piece.square);
  assert.equal(new Set(squares).size, squares.length);
  for (const square of squares) {
    assert.match(square, /^[a-h][1-8]$/);
  }
  assert.deepEqual(
    INITIAL_PIECES.filter((piece) => piece.color === "white").map(
      (piece) => `${piece.type}@${piece.square}`,
    ),
    ["rook@a1", "pawn@b2", "bishop@c1", "knight@d4", "king@e1"],
  );
  assert.deepEqual(
    INITIAL_PIECES.filter((piece) => piece.color === "black").map(
      (piece) => `${piece.type}@${piece.square}`,
    ),
    ["pawn@a5", "pawn@e6", "pawn@f4"],
  );
});

test("the deck is a fixed three-card cycle with no randomness", () => {
  assert.deepEqual(
    GAMBIT_CARDS.map((card) => card.pieceType),
    ["knight", "rook", "bishop"],
  );
  assert.deepEqual(
    GAMBIT_CARDS.map((card) => card.title),
    ["Knight moves only", "Rook moves only", "Bishop moves only"],
  );
  const start = createGambitTurnState();
  assert.equal(start.phase, "awaiting-draw");
  assert.equal(start.cardIndex, 0);
  assert.equal(currentCard(start).pieceType, "knight");
  assert.deepEqual(moveTexts(start), []);
});

test("each card offers exactly the real chess moves for its piece", () => {
  assert.deepEqual(moveTexts(stateWithCard(0)), [
    "d4-b3", "d4-b5", "d4-c2", "d4-c6",
    "d4-e2", "d4-e6", "d4-f3", "d4-f5",
  ]);
  assert.deepEqual(moveTexts(stateWithCard(1)), [
    "a1-a2", "a1-a3", "a1-a4", "a1-a5", "a1-b1",
  ]);
  assert.deepEqual(moveTexts(stateWithCard(2)), ["c1-d2", "c1-e3", "c1-f4"]);
});

test("captures are marked and own pieces and blockers stop a slide", () => {
  const knightMoves = legalMoves(stateWithCard(0));
  const capture = knightMoves.find((move) => move.to === "e6");
  assert.equal(capture?.captured, "pawn");
  assert.equal(
    knightMoves.find((move) => move.to === "b3")?.captured,
    null,
  );
  const rookMoves = legalMoves(stateWithCard(1));
  assert.equal(rookMoves.find((move) => move.to === "a5")?.captured, "pawn");
  assert.equal(rookMoves.some((move) => move.to === "a6"), false);
  assert.equal(rookMoves.some((move) => move.to === "c1"), false);
  const bishopMoves = legalMoves(stateWithCard(2));
  assert.equal(bishopMoves.find((move) => move.to === "f4")?.captured, "pawn");
  assert.equal(bishopMoves.some((move) => move.to === "b2"), false);
  assert.equal(bishopMoves.some((move) => move.to === "a3"), false);
});

test("draw and play cycle knight, rook, bishop, then knight again", () => {
  let state = createGambitTurnState();
  state = drawCard(state);
  assert.equal(state.phase, "awaiting-move");
  assert.equal(currentCard(state).pieceType, "knight");
  assert.equal(drawCard(state), state);

  state = playMove(state, "d4", "b3");
  assert.equal(state.phase, "turn-ended");
  assert.equal(state.playedMove?.from, "d4");
  assert.equal(state.playedMove?.to, "b3");

  state = drawCard(state);
  assert.equal(currentCard(state).pieceType, "rook");
  assert.deepEqual(moveTexts(state), [
    "a1-a2", "a1-a3", "a1-a4", "a1-a5", "a1-b1",
  ]);
  state = playMove(state, "a1", "a2");
  assert.equal(state.phase, "turn-ended");

  state = drawCard(state);
  assert.equal(currentCard(state).pieceType, "bishop");
  assert.deepEqual(moveTexts(state), ["c1-d2", "c1-e3", "c1-f4"]);
  state = playMove(state, "c1", "f4");
  assert.equal(state.phase, "turn-ended");
  assert.equal(state.playedMove?.captured, "pawn");

  state = drawCard(state);
  assert.equal(currentCard(state).pieceType, "knight");
  assert.deepEqual(moveTexts(state), [
    "b3-a1", "b3-a5", "b3-c1", "b3-c5", "b3-d2", "b3-d4",
  ]);
  assert.deepEqual(
    state.moveHistory.map((move) => `${move.from}-${move.to}`),
    ["d4-b3", "a1-a2", "c1-f4"],
  );
});

test("illegal moves are rejected and leave the state untouched", () => {
  const knightTurn = stateWithCard(0);
  for (const [from, to] of [
    ["d4", "d5"], ["d4", "e4"], ["a1", "a2"], ["c1", "d2"],
    ["d4", "d4"], ["z9", "a1"], ["d4", "i9"],
  ] as const) {
    assert.equal(playMove(knightTurn, from, to), knightTurn, `${from}-${to}`);
  }
  const rookTurn = stateWithCard(1);
  for (const [from, to] of [
    ["a1", "a6"], ["a1", "c1"], ["a1", "b2"], ["d4", "b3"],
  ] as const) {
    assert.equal(playMove(rookTurn, from, to), rookTurn, `${from}-${to}`);
  }
  const bishopTurn = stateWithCard(2);
  for (const [from, to] of [
    ["c1", "b2"], ["c1", "a3"], ["c1", "d5"], ["c1", "c2"],
  ] as const) {
    assert.equal(playMove(bishopTurn, from, to), bishopTurn, `${from}-${to}`);
  }
  const undrawn = createGambitTurnState();
  assert.equal(playMove(undrawn, "d4", "b3"), undrawn);
});

test("playing a move ends the turn, moves the piece and removes captures", () => {
  const start = drawCard(createGambitTurnState());
  const ended = playMove(start, "d4", "e6");
  assert.equal(ended.phase, "turn-ended");
  assert.deepEqual(ended.playedMove, {
    from: "d4",
    to: "e6",
    piece: "knight",
    captured: "pawn",
  });
  assert.equal(
    ended.pieces.some((piece) => piece.square === "e6" && piece.type === "knight"),
    true,
  );
  assert.equal(
    ended.pieces.some((piece) => piece.square === "e6" && piece.color === "black"),
    false,
  );
  assert.equal(ended.pieces.some((piece) => piece.square === "d4"), false);
  assert.deepEqual(legalMoves(ended), []);
  assert.equal(playMove(ended, "e6", "d4"), ended);
  assert.equal(playMove(ended, "a1", "a2"), ended);
  assert.deepEqual(start.pieces, INITIAL_PIECES);
  assert.equal(start.phase, "awaiting-move");
  assert.equal(start.playedMove, null);
});

test("reset restores the first card and the initial position", () => {
  let state = drawCard(createGambitTurnState());
  state = playMove(state, "d4", "e6");
  const reset = resetGambitTurnState();
  assert.deepEqual(reset, createGambitTurnState());
  assert.notEqual(reset.pieces, state.pieces);
  assert.deepEqual(reset.pieces, INITIAL_PIECES);
  assert.equal(reset.cardIndex, 0);
  assert.equal(currentCard(reset).pieceType, "knight");
  assert.equal(reset.phase, "awaiting-draw");
  assert.deepEqual(moveTexts(drawCard(reset)), [
    "d4-b3", "d4-b5", "d4-c2", "d4-c6",
    "d4-e2", "d4-e6", "d4-f3", "d4-f5",
  ]);
});

test("the lib and component use no randomness, storage or network", () => {
  const lib = read("../src/lib/gambit-turn.ts");
  const component = read("../src/components/portfolio/GambitTurn.tsx");
  for (const source of [lib, component]) {
    assert.doesNotMatch(source, /Math\.random/);
    assert.doesNotMatch(source, /localStorage|sessionStorage/);
    assert.doesNotMatch(source, /fetch\(/);
  }
  assert.match(lib, /export function legalMoves\(/);
  assert.match(lib, /export function playMove\(/);
  assert.match(lib, /export function drawCard\(/);
});

test("the case page mounts the exercise without changing the live door or CTA", () => {
  const page = read("../src/app/portfolio/gambit-deck/page.tsx");
  assert.match(
    page,
    /import \{ GambitTurn \} from "@\/components\/portfolio\/GambitTurn";/,
  );
  assert.equal(page.match(/<GambitTurn \/>/g)?.length, 1);
  assert.match(page, /<ProjectSection id="example" className="scroll-mt-24">/);
  assert.match(page, /not the live game/);
  assert.match(page, /liveUrlFor\("gambit-deck"\)/);
  assert.match(page, /Play it — beta/);
  assert.match(page, /primaryLabel="Play Gambit Deck"/);
  assert.match(page, /title="Take a hand"/);
});

test("the component wires the pure transitions behind hydration-gated buttons", () => {
  const component = read("../src/components/portfolio/GambitTurn.tsx");
  assert.match(component, /from "@\/lib\/gambit-turn"/);
  assert.match(component, /useSyncExternalStore\(/);
  assert.match(component, /drawCard\(/);
  assert.match(component, /playMove\(/);
  assert.match(component, /resetGambitTurnState\(/);
  assert.match(component, /legalMoves\(/);
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /focus-visible/);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /Local example/);
  assert.match(component, /not the live game/);
  assert.match(component, /Draw a card/);
  assert.match(component, /Draw next card/);
  assert.match(component, /Reset the Gambit example/);
  assert.doesNotMatch(component, /tabIndex=\{0\}/);
});

let moduleCounter = 0;

type GambitTurnModule = {
  GambitTurn: () => React.ReactNode;
  GambitTurnView: (props: {
    state: GambitTurnState;
    hydrated: boolean;
    onDraw: () => void;
    onPlay: (move: { from: string; to: string }) => void;
    onReset: () => void;
  }) => React.ReactNode;
};

async function loadGambitTurnModule(): Promise<GambitTurnModule> {
  const source = read("../src/components/portfolio/GambitTurn.tsx").replace(
    /from\s+"@\/lib\/gambit-turn"/,
    'from "../src/lib/gambit-turn.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "GambitTurn.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.gambit-turn-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as GambitTurnModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

test("the server render is readable and offers no inert controls", async () => {
  const { GambitTurn } = await loadGambitTurnModule();
  const markup = renderToStaticMarkup(createElement(GambitTurn));
  assert.match(markup, /Local example/);
  assert.match(markup, /not the live game/);
  assert.match(markup, /d4: white knight/);
  assert.match(markup, /a1: white rook/);
  assert.match(markup, /c1: white bishop/);
  assert.match(markup, /a5: black pawn/);
  assert.match(markup, /h8: empty/);
  assert.match(markup, /No card drawn yet/);
  assert.match(markup, /role="status"[^>]*aria-live="polite"/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
});

test("the hydrated view offers only the drawn card's moves as real buttons", async () => {
  const { GambitTurnView } = await loadGambitTurnModule();
  const state = drawCard(createGambitTurnState());
  const markup = renderToStaticMarkup(createElement(GambitTurnView, {
    state,
    hydrated: true,
    onDraw: () => {},
    onPlay: () => {},
    onReset: () => {},
  }));
  assert.match(markup, /Knight moves only/);
  assert.match(markup, /jumps in an L/);
  assert.match(markup, /Choose a knight move\./);
  assert.match(markup, /min-h-\[44px\]/);
  assert.match(markup, /focus-visible/);
  assert.match(
    markup,
    /aria-label="Play knight move from d4 to e6, capturing the pawn"/,
  );
  assert.match(markup, /d4 \u2192 b3/);
  assert.match(markup, /d4 \u2192 e6/);
  assert.doesNotMatch(markup, /Play rook move/);
  assert.doesNotMatch(markup, /Play bishop move/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 9);
});

test("the hydrated ended view announces the played from-to move in the status line", async () => {
  const { GambitTurnView } = await loadGambitTurnModule();
  const ended = playMove(drawCard(createGambitTurnState()), "d4", "e6");
  const markup = renderToStaticMarkup(createElement(GambitTurnView, {
    state: ended,
    hydrated: true,
    onDraw: () => {},
    onPlay: () => {},
    onReset: () => {},
  }));
  assert.match(
    markup,
    /Played knight d4 \u2192 e6, capturing the pawn on e6\. Turn ended\./,
  );
  assert.match(markup, /e6: white knight/);
  assert.match(markup, /d4: empty/);
  assert.doesNotMatch(markup, /Play knight move/);
  assert.match(markup, /Draw next card/);
  assert.match(markup, /Reset the Gambit example/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 2);
});

