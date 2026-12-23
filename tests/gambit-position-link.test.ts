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
  legalDestinations,
  type BoardSquare,
} from "../src/lib/gambit-own-position.ts";
import {
  GAMBIT_POSITION_HASH_PREFIX,
  decodeGambitPosition,
  encodeGambitPosition,
  type GambitPositionSnapshot,
} from "../src/lib/gambit-position-link.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

test("the hash prefix is the gambit-position fragment", () => {
  assert.equal(GAMBIT_POSITION_HASH_PREFIX, "#gambit-position=");
});

test("placed-only snapshots round-trip for every card", () => {
  for (const card of GAMBIT_CARDS) {
    for (const placed of ["a1", "d4", "e4", "h8"] as BoardSquare[]) {
      const snapshot: GambitPositionSnapshot = {
        cardId: card.id,
        placed,
        playedTo: null,
      };
      const encoded = encodeGambitPosition(snapshot);
      assert.equal(
        encoded,
        `#gambit-position=${card.id},${placed}`,
        `${card.id} on ${placed}`,
      );
      assert.deepEqual(decodeGambitPosition(encoded as string), snapshot);
      assert.deepEqual(
        decodeGambitPosition(
          `https://furma.tech/portfolio/gambit-deck${encoded}`,
        ),
        snapshot,
      );
    }
  }
});

test("played-move snapshots round-trip for every card", () => {
  for (const card of GAMBIT_CARDS) {
    const [destination] = legalDestinations(card.pieceType, "d4");
    assert.ok(destination, card.id);
    const snapshot: GambitPositionSnapshot = {
      cardId: card.id,
      placed: "d4",
      playedTo: destination,
    };
    const encoded = encodeGambitPosition(snapshot);
    assert.equal(encoded, `#gambit-position=${card.id},d4,${destination}`);
    assert.deepEqual(decodeGambitPosition(encoded as string), snapshot);
  }
  assert.deepEqual(
    decodeGambitPosition("#gambit-position=knight-move,d4,f5"),
    { cardId: "knight-move", placed: "d4", playedTo: "f5" },
  );
  assert.equal(
    encodeGambitPosition({
      cardId: "knight-move",
      placed: "d4",
      playedTo: "f5",
    }),
    "#gambit-position=knight-move,d4,f5",
  );
});

test("encode rejects unknown cards, off-board squares and illegal moves", () => {
  assert.equal(
    encodeGambitPosition({ cardId: "queen-move", placed: "d4", playedTo: null }),
    null,
  );
  assert.equal(
    encodeGambitPosition({ cardId: "", placed: "d4", playedTo: null }),
    null,
  );
  for (const placed of ["i9", "a9", "a0", "A1", "a10", "", " d4"]) {
    assert.equal(
      encodeGambitPosition({
        cardId: "knight-move",
        placed: placed as BoardSquare,
        playedTo: null,
      }),
      null,
      JSON.stringify(placed),
    );
  }
  assert.equal(
    encodeGambitPosition({
      cardId: "knight-move",
      placed: "d4",
      playedTo: "d5",
    }),
    null,
  );
  assert.equal(
    encodeGambitPosition({
      cardId: "rook-move",
      placed: "d4",
      playedTo: "e5",
    }),
    null,
  );
  assert.equal(
    encodeGambitPosition({
      cardId: "bishop-move",
      placed: "d4",
      playedTo: "d5",
    }),
    null,
  );
  assert.equal(
    encodeGambitPosition({
      cardId: "knight-move",
      placed: "d4",
      playedTo: "d4",
    }),
    null,
  );
  assert.equal(
    encodeGambitPosition({
      cardId: "knight-move",
      placed: "d4",
      playedTo: "z9" as BoardSquare,
    }),
    null,
  );
});

test("decode rejects unknown cards, off-board squares and illegal moves", () => {
  for (const bad of [
    "#gambit-position=queen-move,d4",
    "#gambit-position=,d4",
    "#gambit-position=knight-move,i9",
    "#gambit-position=knight-move,a9",
    "#gambit-position=knight-move,A1",
    "#gambit-position=knight-move,a10",
    "#gambit-position=knight-move,d4,d5",
    "#gambit-position=rook-move,d4,e5",
    "#gambit-position=bishop-move,d4,d5",
    "#gambit-position=knight-move,d4,d4",
    "#gambit-position=knight-move,d4,z9",
  ]) {
    assert.equal(decodeGambitPosition(bad), null, bad);
  }
});

test("decode rejects malformed strings and extra segments", () => {
  for (const bad of [
    "",
    "#",
    "#other",
    "#example",
    "gambit-position=knight-move,d4",
    "https://furma.tech/portfolio/gambit-deck",
    "https://furma.tech/portfolio/gambit-deck#example",
    "#gambit-position=",
    "#gambit-position=knight-move",
    "#gambit-position=knight-move,",
    "#gambit-position=knight-move,d4,",
    "#gambit-position=knight-move,d4,f5,extra",
    "#gambit-position=knight-move,d4,f5,g6",
    "#gambit-position=knight-move,,f5",
    "#gambit-position=knight-move,d4x",
    "#gambit-position=knight-move, d4",
    "#gambit-position= knight-move,d4",
    "#gambit-position=knight-move,d4 ",
    "#gambit-position=KNIGHT-MOVE,d4",
    "#gambit-position=knight-move,d4&x=1",
  ]) {
    assert.equal(decodeGambitPosition(bad), null, JSON.stringify(bad));
  }
});

const component = read("../src/components/portfolio/GambitOwnPosition.tsx");

test("the component restores and copies through the codec with no storage", () => {
  assert.match(component, /decodeGambitPosition\(window\.location\.hash\)/);
  assert.match(component, /encodeGambitPosition\(/);
  assert.match(component, /navigator\.clipboard/);
  assert.match(component, /clipboard\.writeText\(/);
  assert.match(
    component,
    /window\.location\.origin.*window\.location\.pathname.*window\.location\.search/,
  );
  assert.match(component, /Copy position link/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /min-h-\[44px\]/);
  assert.equal(component.match(/trackEvent\(/g)?.length, 1);
  assert.match(
    component,
    /trackEvent\("gambit_own_position_move", \{ card: cardId \}\)/,
  );
  assert.doesNotMatch(
    component,
    /localStorage|sessionStorage|indexedDB|document\.cookie/,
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
  onCopyPosition?: () => void;
  copyStatus?: string;
  copyPending?: boolean;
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
      `./.gambit-position-link-${process.pid}-${moduleCounter}.mjs`,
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
      onCopyPosition: () => {},
      ...props,
    }),
  );
}

test("the server render offers no inert copy button", async () => {
  const { GambitOwnPosition } = await loadOwnPositionModule();
  const markup = renderToStaticMarkup(createElement(GambitOwnPosition));
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.doesNotMatch(markup, /Copy position link/);
});

test("the copy door needs hydration, a placed piece and a copy handler", async () => {
  const { GambitOwnPositionView } = await loadOwnPositionModule();
  const server = renderView(GambitOwnPositionView, {
    hydrated: false,
    placed: "d4",
  });
  assert.doesNotMatch(server, /Copy position link/);
  const unplaced = renderView(GambitOwnPositionView, { placed: null });
  assert.doesNotMatch(unplaced, /Copy position link/);
  const placedMarkup = renderView(GambitOwnPositionView, { placed: "d4" });
  assert.match(placedMarkup, /Copy position link/);
  assert.equal(placedMarkup.match(/<button/g)?.length ?? 0, 3 + 8 + 1 + 1);
  const playedMarkup = renderView(GambitOwnPositionView, {
    placed: "d4",
    playedTo: "f5",
  });
  assert.match(playedMarkup, /Copy position link/);
  assert.equal(playedMarkup.match(/<button/g)?.length ?? 0, 5);
});

test("callers without a copy handler render no copy door", async () => {
  const { GambitOwnPositionView } = await loadOwnPositionModule();
  const markup = renderView(GambitOwnPositionView, {
    placed: "d4",
    onCopyPosition: undefined,
  });
  assert.doesNotMatch(markup, /Copy position link/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 3 + 8 + 1);
});

test("copy acknowledgement stays silent until the caller reports it", async () => {
  const { GambitOwnPositionView } = await loadOwnPositionModule();
  const idle = renderView(GambitOwnPositionView, { placed: "d4" });
  assert.doesNotMatch(idle, /Position link copied/);
  assert.doesNotMatch(idle, /Copy failed/);
  const copied = renderView(GambitOwnPositionView, {
    placed: "d4",
    copyStatus: "Position link copied.",
  });
  assert.match(copied, /aria-live="polite"/);
  assert.match(copied, /Position link copied\./);
  const failed = renderView(GambitOwnPositionView, {
    placed: "d4",
    copyStatus: "Copy failed. Try again.",
  });
  assert.match(failed, /Copy failed\. Try again\./);
  const pending = renderView(GambitOwnPositionView, {
    placed: "d4",
    copyPending: true,
  });
  assert.match(pending, /disabled/);
});
