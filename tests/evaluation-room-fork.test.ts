import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return {
        url: new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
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

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function exists(relative: string): boolean {
  return existsSync(fileURLToPath(new URL(relative, import.meta.url)));
}

const { composeBloxsVerdictParagraph, encodeBloxsVerdict, bloxsVerdictParagraphFromEncoded } = await import(
  "../src/lib/bloxs-verdict-travel.ts"
);
const { composeQArtVerdictParagraph } = await import(
  "../src/lib/qart-verdict-travel.ts"
);
const { composePondVerdictParagraph } = await import(
  "../src/lib/pond-own-note.ts"
);

test("EvaluationRoomFork component file is deleted", () => {
  assert.equal(exists("../src/components/portfolio/EvaluationRoomFork.tsx"), false);
});

test("evaluation-room-fork lib is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room-fork.ts"), false);
});

test("EvaluationRoom component file is deleted", () => {
  assert.equal(exists("../src/components/portfolio/EvaluationRoom.tsx"), false);
});

test("evaluation-room lib is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room.ts"), false);
});

test("showcase-room-bridge lib is deleted", () => {
  assert.equal(exists("../src/lib/showcase-room-bridge.ts"), false);
});

test("no source file imports evaluation-room-fork", () => {
  const page = read("../src/app/portfolio/page.tsx");
  assert.doesNotMatch(page, /evaluation-room-fork/);
  assert.doesNotMatch(page, /EvaluationRoomFork/);
});

test("no evaluation room event names remain in track-event catalogue", () => {
  const track = read("../src/lib/track-event.ts");
  assert.doesNotMatch(track, /evaluation_room_open/);
  assert.doesNotMatch(track, /evaluation_room_copy/);
  assert.doesNotMatch(track, /evaluation_room_letter_seed/);
});

test("bloxs verdict paragraph composes a ready letter path", () => {
  const paragraph = composeBloxsVerdictParagraph(
    { piece: "Popover", source: "Radix Primitives", licence: "MIT", mechanics: "panel", notTaken: "engine" },
    { verdict: "ready", gaps: [] },
  );
  assert.ok(paragraph !== null);
  assert.match(paragraph, /Popover/);
  assert.match(paragraph, /Radix Primitives/);
  assert.match(paragraph, /ready/);
});

test("bloxs verdict paragraph composes a gaps letter path", () => {
  const paragraph = composeBloxsVerdictParagraph(
    { piece: "Popover", source: "", licence: "unknown", mechanics: "", notTaken: "" },
    { verdict: "gaps", gaps: ["Named source is missing"] },
  );
  assert.ok(paragraph !== null);
  assert.match(paragraph, /gaps/i);
  assert.match(paragraph, /Named source is missing/);
});

test("bloxs verdict encodes and decodes back to the same paragraph for the letter", () => {
  const input = { piece: "Popover", source: "Radix Primitives", licence: "MIT", mechanics: "panel", notTaken: "engine" };
  const check = { verdict: "ready" as const, gaps: [] as string[] };
  const encoded = encodeBloxsVerdict(input, check);
  assert.ok(encoded !== null);
  assert.equal(bloxsVerdictParagraphFromEncoded(encoded), composeBloxsVerdictParagraph(input, check));
});

test("qart verdict paragraph composes for the letter path", () => {
  const paragraph = composeQArtVerdictParagraph("furma.tech", {
    kind: "version", version: 1, versionModules: 21, bytes: 10, capacity: 14,
  } as never, { verdict: "comfortable", verdictLabel: "Comfortable", moduleMm: 1.2, statement: "This should scan.", printWidthMm: 25 } as never);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /furma\.tech/);
});

test("pond verdict paragraph composes for today and tomorrow letter paths", () => {
  assert.match(composePondVerdictParagraph("Call the printer", "today"), /Today/);
  assert.match(composePondVerdictParagraph("Call the printer", "tomorrow"), /Tomorrow/);
});

test("pond verdict paragraph handles no day for the letter path", () => {
  const paragraph = composePondVerdictParagraph("Call the printer", null);
  assert.match(paragraph, /no day yet/);
  assert.match(paragraph, /\/portfolio\/pond/);
});
