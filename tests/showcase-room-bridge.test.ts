import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";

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

const bridge = await import("../src/lib/showcase-room-bridge.ts");
const circuit = await import("../src/lib/showcase-circuit.ts");
const room = await import("../src/lib/evaluation-room.ts");
const { HOME_PROJECTS } = await import("../src/lib/home-projects.ts");

const STEPS = circuit.SHOWCASE_CIRCUIT_STEPS;
const STEP_IDS = STEPS.map((step: { id: string }) => step.id);
const STEP_NAMES = STEPS.map((step: { name: string }) => step.name);
const CATALOGUE_IDS = HOME_PROJECTS.map((project) => project.id);

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const circuitSource = read("src/components/showcase/ShowcaseCircuit.tsx");
const doorSource = read("src/components/showcase/ShowcaseRoomDoor.tsx");
const libSource = read("src/lib/showcase-room-bridge.ts");

test("an incomplete circuit returns null", () => {
  assert.equal(bridge.buildShowcaseRoomLink([], ""), null);
  for (let count = 1; count < STEP_IDS.length; count++) {
    assert.equal(
      bridge.buildShowcaseRoomLink(STEP_IDS.slice(0, count), ""),
      null,
      `${count} opened steps must not produce a room link`,
    );
  }
  assert.equal(bridge.buildShowcaseRoomLink(["bogus", "aitlas"], "need"), null);
  assert.equal(
    bridge.buildShowcaseRoomLink([...STEP_IDS.slice(1), "bogus"], "need"),
    null,
  );
});

test("a complete circuit encodes a room fragment holding all six catalogue ids in order", () => {
  const fragment = bridge.buildShowcaseRoomLink(STEP_IDS, "");
  assert.ok(fragment, "a complete circuit must produce a fragment");
  assert.ok(fragment.startsWith(room.EVALUATION_ROOM_HASH_PREFIX));
  const decoded = room.decodeEvaluationRoom(fragment);
  assert.ok(decoded, "the fragment must decode back into a room");
  assert.deepEqual(decoded.productIds, STEP_IDS);
  assert.deepEqual(decoded.productIds, CATALOGUE_IDS);
  assert.equal(decoded.need, "");
});

test("unknown and duplicate ids are normalized away before the completeness check", () => {
  const messy = [
    ...[...STEP_IDS].reverse(),
    "bogus",
    "aitlas",
    STEP_IDS[0],
    STEP_IDS[0],
  ];
  const fragment = bridge.buildShowcaseRoomLink(messy, "");
  assert.ok(fragment);
  assert.deepEqual(room.decodeEvaluationRoom(fragment)?.productIds, STEP_IDS);
});

test("need passes through to the codec, which clamps it", () => {
  const empty = bridge.buildShowcaseRoomLink(STEP_IDS, "");
  assert.ok(empty);
  assert.equal(room.decodeEvaluationRoom(empty)?.need, "");
  const kept = bridge.buildShowcaseRoomLink(STEP_IDS, "  keep my spaces  ");
  assert.ok(kept);
  assert.equal(room.decodeEvaluationRoom(kept)?.need, "  keep my spaces  ");
  const long = bridge.buildShowcaseRoomLink(
    STEP_IDS,
    "x".repeat(room.EVALUATION_ROOM_TEXT_LIMIT + 50),
  );
  assert.ok(long);
  assert.equal(
    room.decodeEvaluationRoom(long)?.need,
    "x".repeat(room.EVALUATION_ROOM_TEXT_LIMIT),
  );
});

test("the bridge lib stays pure and delegates encoding to the room codec", () => {
  assert.match(libSource, /isCircuitComplete/);
  assert.match(libSource, /normalizeCircuitProgress/);
  assert.match(libSource, /encodeEvaluationRoom/);
  assert.match(libSource, /MIN_DELAY_BUDGET_MINUTES/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|navigator|fetch\(|console\.|trackEvent/,
  );
});

interface DoorComponents {
  ShowcaseRoomDoor: (props: { opened: readonly string[] }) => React.ReactNode;
}

let renderedDoor: Promise<DoorComponents> | undefined;

function loadDoor(): Promise<DoorComponents> {
  renderedDoor ??= (async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const source = read("src/components/showcase/ShowcaseRoomDoor.tsx").replace(
      /from\s+"@\/lib\/([a-z0-9-]+)"/g,
      (_match, name: string) => `from "../src/lib/${name}.ts"`,
    );
    const out = transpileModule(source, {
      compilerOptions: {
        jsx: JsxEmit.ReactJSX,
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName: "src/components/showcase/ShowcaseRoomDoor.tsx",
    }).outputText;
    const file = fileURLToPath(new URL(`./.showcase-room-door-${suffix}.mjs`, import.meta.url));
    writeFileSync(file, out);
    try {
      return (await import(pathToFileURL(file).href)) as DoorComponents;
    } finally {
      rmSync(file, { force: true });
    }
  })();
  return renderedDoor;
}

test("the door renders nothing until the circuit is complete", async () => {
  const { ShowcaseRoomDoor } = await loadDoor();
  assert.equal(renderToStaticMarkup(createElement(ShowcaseRoomDoor, { opened: [] })), "");
  assert.equal(
    renderToStaticMarkup(
      createElement(ShowcaseRoomDoor, { opened: STEP_IDS.slice(0, 5) }),
    ),
    "",
  );
  assert.equal(
    renderToStaticMarkup(
      createElement(ShowcaseRoomDoor, { opened: ["bogus", "aitlas"] }),
    ),
    "",
  );
});

test("a complete circuit shows the six product names and a copy control", async () => {
  const { ShowcaseRoomDoor } = await loadDoor();
  const markup = renderToStaticMarkup(
    createElement(ShowcaseRoomDoor, { opened: STEP_IDS }),
  );
  assert.ok(markup.includes("Copy room link"));
  for (const name of STEP_NAMES) {
    assert.ok(markup.includes(name), `missing product name ${name}`);
  }
  assert.match(markup, /role="status"/);
  assert.doesNotMatch(markup, /sent|share|score|badge/i);
});

test("the door copy path uses the clipboard handoff and never claims delivery", () => {
  assert.match(doorSource, /^"use client";/);
  assert.match(doorSource, /createTryLinkCopyHandoff\(browserClipboard\)/);
  assert.match(doorSource, /navigator\.clipboard/);
  assert.match(doorSource, /\/portfolio\$\{fragment\}/);
  assert.match(doorSource, /Select the link below/);
  assert.doesNotMatch(
    doorSource,
    /trackEvent|showcase_room|evaluation_room_copy/,
  );
});

test("the circuit mounts the door on the same opened-ids state", () => {
  assert.match(circuitSource, /import \{ ShowcaseRoomDoor \} from "@\/components\/showcase\/ShowcaseRoomDoor";/);
  assert.match(circuitSource, /<ShowcaseRoomDoor opened=\{opened\} \/>/);
});
