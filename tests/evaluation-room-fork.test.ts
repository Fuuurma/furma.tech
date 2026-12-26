import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = specifier.slice("@/".length);
      const path = /\.[a-zA-Z]+$/.test(target) ? target : `${target}.ts`;
      return {
        url: new URL(`../src/${path}`, import.meta.url).href,
        shortCircuit: true,
      };
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL !== undefined &&
      !/\.[a-zA-Z]+$/.test(specifier)
    ) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { decodeEvaluationRoom, encodeEvaluationRoom } =
  await import("../src/lib/evaluation-room.ts");
const { forkEvaluationRoom } = await import(
  "../src/lib/evaluation-room-fork.ts"
);
const { MAX_DELAY_BUDGET_MINUTES, MIN_DELAY_BUDGET_MINUTES } = await import(
  "../src/lib/renfe-delay-budget.ts"
);
const { HOME_PROJECTS } = await import("../src/lib/home-projects.ts");

function assertNotNull<T>(value: T | null, message?: string): asserts value is T {
  if (value === null) throw new Error(message ?? "expected non-null");
}

const baseInput = {
  need: "A planner that keeps a captured note readable",
  productIds: ["tic-tac-toe", "pond", "putarenfe"],
  renfe: { from: "stop-1", to: "stop-3", budgetMinutes: 15 },
  pond: { title: "Call the printer", day: "tomorrow" as const },
  qart: { label: "furma.tech", version: 3 },
  gambitNote: "Knight from d4 to f5 after the card draw",
  bloxs: { piece: "Menu", verdict: "ready" as const },
  ttt: { outcome: "x-win" as const, moveCount: 7 },
};

function sampleRoom() {
  const payload = encodeEvaluationRoom(baseInput);
  assertNotNull(payload);
  const room = decodeEvaluationRoom(payload);
  assertNotNull(room);
  return room;
}

function forkedRoom(edits: Parameters<typeof forkEvaluationRoom>[1]) {
  const room = sampleRoom();
  const payload = forkEvaluationRoom(room, edits);
  assertNotNull(payload);
  const forked = decodeEvaluationRoom(payload);
  assertNotNull(forked);
  return { room, payload, forked };
}

test("fork with only the need edited round-trips every other field unchanged", () => {
  const { room, forked } = forkedRoom({ need: "Edited need line" });
  assert.equal(forked.need, "Edited need line");
  assert.deepEqual(forked, { ...room, need: "Edited need line" });
});

test("fork with no edits reproduces the received room link byte-for-byte", () => {
  const room = sampleRoom();
  const payload = forkEvaluationRoom(room, {});
  assert.equal(payload, encodeEvaluationRoom(room));
  assert.deepEqual(decodeEvaluationRoom(payload as string), room);
});

test("renfe from and to edits change only those fields", () => {
  const { room, forked } = forkedRoom({
    renfeFrom: "stop-2",
    renfeTo: "stop-5",
  });
  assert.deepEqual(forked, {
    ...room,
    renfe: { from: "stop-2", to: "stop-5", budgetMinutes: 15 },
  });
});

test("budget edits clamp through the codec into the shared range", () => {
  assert.equal(MIN_DELAY_BUDGET_MINUTES, 0);
  assert.equal(MAX_DELAY_BUDGET_MINUTES, 60);
  assert.equal(
    forkedRoom({ budgetMinutes: 999 }).forked.renfe.budgetMinutes,
    MAX_DELAY_BUDGET_MINUTES,
  );
  assert.equal(
    forkedRoom({ budgetMinutes: -5 }).forked.renfe.budgetMinutes,
    MIN_DELAY_BUDGET_MINUTES,
  );
  assert.equal(
    forkedRoom({ budgetMinutes: 42 }).forked.renfe.budgetMinutes,
    42,
  );
});

test("removing a pick drops exactly that id and keeps catalogue order", () => {
  const { room, forked } = forkedRoom({
    productIds: ["putarenfe", "tic-tac-toe"],
  });
  assert.deepEqual(forked.productIds, ["tic-tac-toe", "putarenfe"]);
  assert.deepEqual(forked, { ...room, productIds: ["tic-tac-toe", "putarenfe"] });
});

test("adding a pick inserts it in catalogue order", () => {
  const { forked } = forkedRoom({
    productIds: ["qart", "putarenfe", "pond", "tic-tac-toe"],
  });
  assert.deepEqual(forked.productIds, [
    "tic-tac-toe",
    "pond",
    "qart",
    "putarenfe",
  ]);
});

test("unknown or archived product ids return null, never a partial link", () => {
  const room = sampleRoom();
  assert.equal(forkEvaluationRoom(room, { productIds: ["bogus"] }), null);
  assert.equal(
    forkEvaluationRoom(room, { productIds: ["pond", "bogus"] }),
    null,
  );
  assert.equal(forkEvaluationRoom(room, { productIds: ["aitlas"] }), null);
});

test("zero picks after an edit return null", () => {
  const room = sampleRoom();
  assert.equal(forkEvaluationRoom(room, { productIds: [] }), null);
});

async function loadForkComponent() {
  const source = readFileSync(
    fileURLToPath(
      new URL(
        "../src/components/portfolio/EvaluationRoomFork.tsx",
        import.meta.url,
      ),
    ),
    "utf8",
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "EvaluationRoomFork.tsx",
  }).outputText;
  const generated = fileURLToPath(
    new URL(`./.evaluation-room-fork-${process.pid}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      EvaluationRoomFork: (props: { room: ReturnType<typeof sampleRoom> }) => React.ReactNode;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

test("the fork section renders labelled controls seeded from the received room", async () => {
  const { EvaluationRoomFork } = await loadForkComponent();
  const room = sampleRoom();
  const markup = renderToStaticMarkup(
    createElement(EvaluationRoomFork, { room }),
  );
  assert.match(markup, /Fork this room/);
  assert.match(markup, /holds the room in the URL itself/);
  assert.match(markup, /is not sent to Furma/);
  assert.match(markup, new RegExp(room.need));
  for (const project of HOME_PROJECTS) {
    assert.match(markup, new RegExp(project.name));
  }
  assert.equal((markup.match(/type="checkbox"/g) ?? []).length, HOME_PROJECTS.length);
  assert.equal((markup.match(/checked=""/g) ?? []).length, room.productIds.length);
  assert.match(markup, /Renfe from/);
  assert.match(markup, /Renfe to/);
  assert.match(markup, /Delay budget \(minutes\)/);
  assert.match(markup, new RegExp(`min="${MIN_DELAY_BUDGET_MINUTES}"`));
  assert.match(markup, new RegExp(`max="${MAX_DELAY_BUDGET_MINUTES}"`));
  assert.match(markup, /type="number"/);
  assert.match(markup, /Copy my fork link/);
});

test("a room with no picks offers no copy and says the link could not be built", async () => {
  const { EvaluationRoomFork } = await loadForkComponent();
  const room = { ...sampleRoom(), productIds: [] as string[] };
  const markup = renderToStaticMarkup(
    createElement(EvaluationRoomFork, { room }),
  );
  assert.match(markup, /Could not build that link/);
  assert.doesNotMatch(markup, /Copy my fork link/);
});

test("the fork adds no tracking and is mounted once below the verdict cards", () => {
  const forkSource = readFileSync(
    fileURLToPath(
      new URL(
        "../src/components/portfolio/EvaluationRoomFork.tsx",
        import.meta.url,
      ),
    ),
    "utf8",
  );
  assert.doesNotMatch(forkSource, /trackEvent/);
  const roomSource = readFileSync(
    fileURLToPath(
      new URL("../src/components/portfolio/EvaluationRoom.tsx", import.meta.url),
    ),
    "utf8",
  );
  assert.equal((roomSource.match(/<EvaluationRoomFork room=\{room\} \/>/g) ?? []).length, 1);
});
