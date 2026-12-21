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
import { GAMBIT_CARDS, type GambitCard } from "../src/lib/gambit-turn.ts";
import {
  BOARD_FILES,
  BOARD_RANKS,
  BOARD_SQUARES,
  describeOwnPositionMove,
  isBoardSquare,
  legalDestinations,
  type BoardSquare,
} from "../src/lib/gambit-own-position.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

test("the board helpers cover every a1 to h8 square and reject anything off board", () => {
  assert.deepEqual([...BOARD_FILES], ["a", "b", "c", "d", "e", "f", "g", "h"]);
  assert.deepEqual([...BOARD_RANKS], ["1", "2", "3", "4", "5", "6", "7", "8"]);
  assert.equal(BOARD_SQUARES.length, 64);
  assert.equal(new Set(BOARD_SQUARES).size, 64);
  assert.equal(BOARD_SQUARES[0], "a1");
  assert.equal(BOARD_SQUARES[63], "h8");
  for (const square of BOARD_SQUARES) {
    assert.match(square, /^[a-h][1-8]$/);
    assert.equal(isBoardSquare(square), true, square);
  }
  for (const bad of ["", "i1", "a9", "a0", "A1", "a10", "1a", " d4"]) {
    assert.equal(isBoardSquare(bad), false, JSON.stringify(bad));
  }
});

test("a knight reaches exactly its L-squares, sorted, from the centre and a corner", () => {
  assert.deepEqual(legalDestinations("knight", "d4"), [
    "b3", "b5", "c2", "c6", "e2", "e6", "f3", "f5",
  ]);
  assert.deepEqual(legalDestinations("knight", "a1"), ["b3", "c2"]);
  assert.deepEqual(legalDestinations("knight", "h8"), ["f7", "g6"]);
});

test("a rook reaches every rank and file square, sorted, from the centre and a corner", () => {
  assert.deepEqual(legalDestinations("rook", "d4"), [
    "a4", "b4", "c4", "d1", "d2", "d3", "d5", "d6", "d7", "d8",
    "e4", "f4", "g4", "h4",
  ]);
  assert.deepEqual(legalDestinations("rook", "a1"), [
    "a2", "a3", "a4", "a5", "a6", "a7", "a8",
    "b1", "c1", "d1", "e1", "f1", "g1", "h1",
  ]);
});

test("a bishop reaches every diagonal square, sorted, from the centre and a corner", () => {
  assert.deepEqual(legalDestinations("bishop", "d4"), [
    "a1", "a7", "b2", "b6", "c3", "c5", "e3", "e5", "f2", "f6", "g1", "g7", "h8",
  ]);
  assert.deepEqual(legalDestinations("bishop", "a1"), [
    "b2", "c3", "d4", "e5", "f6", "g7", "h8",
  ]);
  assert.deepEqual(legalDestinations("bishop", "h1"), [
    "a8", "b7", "c6", "d5", "e4", "f3", "g2",
  ]);
});

test("every destination stays on the board, is unique and strictly ascending", () => {
  for (const card of GAMBIT_CARDS) {
    for (const square of BOARD_SQUARES) {
      const destinations = legalDestinations(card.pieceType, square);
      assert.equal(
        new Set(destinations).size,
        destinations.length,
        `${card.pieceType} from ${square}: duplicates`,
      );
      for (const destination of destinations) {
        assert.equal(isBoardSquare(destination), true, destination);
        assert.ok(BOARD_SQUARES.includes(destination), destination);
        assert.notEqual(destination, square);
      }
      for (let index = 1; index < destinations.length; index += 1) {
        assert.ok(
          destinations[index - 1] < destinations[index],
          `${card.pieceType} from ${square}: unsorted`,
        );
      }
    }
  }
  for (const square of BOARD_SQUARES) {
    assert.equal(legalDestinations("rook", square).length, 14, square);
  }
});

test("only the three card piece types compute; other pieces and bad squares are empty", () => {
  assert.deepEqual(
    GAMBIT_CARDS.map((card) => card.pieceType),
    ["knight", "rook", "bishop"],
  );
  for (const card of GAMBIT_CARDS) {
    assert.ok(legalDestinations(card.pieceType, "e4").length > 0, card.id);
  }
  for (const unsupported of ["king", "queen", "pawn"] as const) {
    assert.deepEqual(legalDestinations(unsupported, "e4"), [], unsupported);
  }
  assert.deepEqual(legalDestinations("knight", "i9"), []);
  assert.deepEqual(legalDestinations("knight", ""), []);
});

test("the verdict line names the card, the piece and both squares without a chess claim", () => {
  const knight = GAMBIT_CARDS.find((card) => card.pieceType === "knight");
  const rook = GAMBIT_CARDS.find((card) => card.pieceType === "rook");
  assert.ok(knight);
  assert.ok(rook);
  assert.equal(
    describeOwnPositionMove(knight, "d4", "f5"),
    "Knight moves only: knight d4 \u2192 f5. The card allows 8 squares from d4 on an empty board.",
  );
  assert.match(describeOwnPositionMove(rook, "a1", "a8"), /Rook moves only: rook a1 \u2192 a8/);
  for (const card of GAMBIT_CARDS) {
    const [destination] = legalDestinations(card.pieceType, "d4");
    const verdict = describeOwnPositionMove(card, "d4", destination);
    assert.ok(verdict.includes(card.title), card.id);
    assert.ok(verdict.includes(card.pieceType), card.id);
    assert.ok(verdict.includes("d4"), card.id);
    assert.ok(verdict.includes(destination), card.id);
    assert.doesNotMatch(verdict, /captur|check|engine|opponent|mate/i, card.id);
  }
});

const component = read("../src/components/portfolio/GambitOwnPosition.tsx");
const page = read("../src/app/portfolio/gambit-deck/page.tsx");

test("the case page mounts the studio below the fixed turn example", () => {
  assert.match(
    page,
    /import \{ GambitOwnPosition \} from "@\/components\/portfolio\/GambitOwnPosition";/,
  );
  assert.equal(page.match(/<GambitOwnPosition \/>/g)?.length, 1);
  const turnAt = page.indexOf("<GambitTurn />");
  const ownAt = page.indexOf("<GambitOwnPosition />");
  assert.notEqual(turnAt, -1);
  assert.notEqual(ownAt, -1);
  assert.ok(turnAt < ownAt, "the studio must render below the turn example");
  assert.match(page, /<GambitTurn \/>\s*<GambitRuleSheet \/>/);
});

test("the component wires the pure board, one tracked move and no storage", () => {
  assert.match(component, /from "@\/lib\/gambit-own-position"/);
  assert.match(component, /legalDestinations\(/);
  assert.match(component, /describeOwnPositionMove\(/);
  assert.match(component, /useSyncExternalStore\(/);
  assert.match(component, /BOARD_FILES/);
  assert.match(component, /BOARD_RANKS/);
  assert.equal(component.match(/trackEvent\(/g)?.length, 1);
  assert.match(
    component,
    /trackEvent\("gambit_own_position_move", \{ card: cardId \}\)/,
  );
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /focus-visible/);
  assert.match(component, /aria-pressed/);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /Set another position/);
  assert.doesNotMatch(
    component,
    /localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|Math\.random|console\./,
  );
});

let moduleCounter = 0;

interface OwnPositionViewProps {
  card: GambitCard;
  placed: BoardSquare | null;
  playedTo: BoardSquare | null;
  hydrated: boolean;
  onChooseCard: (cardId: string) => void;
  onPlace: (square: BoardSquare) => void;
  onPlay: (square: BoardSquare) => void;
  onReset: () => void;
}

type OwnPositionModule = {
  GambitOwnPosition: () => React.ReactNode;
  GambitOwnPositionView: (props: OwnPositionViewProps) => React.ReactNode;
};

async function loadOwnPositionModule(): Promise<OwnPositionModule> {
  const source = component
    .replace(/from\s+"@\/lib\/gambit-turn"/g, 'from "../src/lib/gambit-turn.ts"')
    .replace(
      /from\s+"@\/lib\/gambit-own-position"/g,
      'from "../src/lib/gambit-own-position.ts"',
    )
    .replace(/from\s+"@\/lib\/track-event"/g, 'from "../src/lib/track-event.ts"');
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "GambitOwnPosition.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(
      `./.gambit-own-position-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as OwnPositionModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: OwnPositionModule["GambitOwnPositionView"],
  props: Partial<OwnPositionViewProps> = {},
): string {
  return renderToStaticMarkup(
    createElement(view, {
      card: GAMBIT_CARDS[0],
      placed: null,
      playedTo: null,
      hydrated: true,
      onChooseCard: () => {},
      onPlace: () => {},
      onPlay: () => {},
      onReset: () => {},
      ...props,
    }),
  );
}

test("the server render explains the studio and offers no inert controls", async () => {
  const { GambitOwnPosition } = await loadOwnPositionModule();
  const markup = renderToStaticMarkup(createElement(GambitOwnPosition));
  assert.match(markup, /Your own position/);
  assert.match(markup, /arithmetic on an empty board/);
  assert.match(markup, /no opponent, no capture, no check/);
  assert.match(markup, /a1/);
  assert.match(markup, /h8/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
});

test("the hydrated board places the piece from any of its 64 square buttons", async () => {
  const { GambitOwnPositionView } = await loadOwnPositionModule();
  const markup = renderView(GambitOwnPositionView);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 3 + 64);
  for (const card of GAMBIT_CARDS) {
    assert.match(markup, new RegExp(`>${card.title}<`));
  }
  assert.equal(markup.match(/aria-pressed="true"/g)?.length, 1);
  assert.match(markup, /Knight moves only/);
  assert.match(markup, /Choose a square for the knight\./);
  assert.match(markup, /aria-label="Place knight on a1"/);
  assert.match(markup, /aria-label="Place knight on d4"/);
  assert.match(markup, /aria-label="Place knight on h8"/);
  assert.doesNotMatch(markup, /Play knight from/);
});

test("placing the piece highlights only the card destinations as play buttons", async () => {
  const { GambitOwnPositionView } = await loadOwnPositionModule();
  const markup = renderView(GambitOwnPositionView, { placed: "d4" });
  assert.equal(markup.match(/<button/g)?.length ?? 0, 3 + 8 + 1);
  assert.match(markup, /8 squares this card allows\. Choose one\./);
  assert.match(markup, /aria-label="Play knight from d4 to b3"/);
  assert.match(markup, /aria-label="Play knight from d4 to f5"/);
  assert.doesNotMatch(markup, /aria-label="Place knight/);
  assert.match(markup, /♘/);
});

test("a chosen destination completes the move and shows the verdict with a reset door", async () => {
  const { GambitOwnPositionView } = await loadOwnPositionModule();
  const markup = renderView(GambitOwnPositionView, {
    placed: "d4",
    playedTo: "f5",
  });
  assert.equal(markup.match(/<button/g)?.length ?? 0, 4);
  assert.match(
    markup,
    /Knight moves only: knight d4 \u2192 f5\. The card allows 8 squares from d4 on an empty board\./,
  );
  assert.match(markup, /Set another position/);
  assert.doesNotMatch(markup, /aria-label="Play knight/);
});

test("the bishop card plays its own piece from its own square", async () => {
  const { GambitOwnPositionView } = await loadOwnPositionModule();
  const bishop = GAMBIT_CARDS.find((card) => card.pieceType === "bishop");
  assert.ok(bishop);
  const markup = renderView(GambitOwnPositionView, { card: bishop, placed: "a1" });
  assert.equal(markup.match(/<button/g)?.length ?? 0, 3 + 7 + 1);
  assert.match(markup, /aria-label="Play bishop from a1 to b2"/);
  assert.doesNotMatch(markup, /Play knight/);
});
