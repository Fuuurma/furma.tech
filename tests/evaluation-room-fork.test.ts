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
const { verdictCodeFromContactHash, verdictLetterHref, insertVerdictIntoMessage } = await import(
  "../src/lib/try-verdict-letter.ts"
);
const { insertBriefIntoMessage } = await import(
  "../src/lib/try-letter-brief.ts"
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

test("bloxs ready verdict paragraph seeds the letter draft through the contact hash", () => {
  const input = { piece: "Popover", source: "Radix Primitives", licence: "MIT", mechanics: "panel", notTaken: "engine" };
  const check = { verdict: "ready" as const, gaps: [] as string[] };
  const paragraph = composeBloxsVerdictParagraph(input, check);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /Popover/);
  assert.match(paragraph, /Radix Primitives/);
  assert.match(paragraph, /ready/);
  const encoded = encodeBloxsVerdict(input, check);
  assert.ok(encoded !== null);
  const href = verdictLetterHref("/#contact", "bloxs", encoded);
  assert.ok(href !== null);
  const code = verdictCodeFromContactHash(href.slice(href.indexOf("#")));
  assert.equal(code, `bloxs:${encoded}`);
  const draft = "Existing letter text about my component.";
  const seeded = insertVerdictIntoMessage(draft, code);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("bloxs gaps verdict paragraph seeds the letter draft through the contact hash", () => {
  const input = { piece: "Popover", source: "", licence: "unknown", mechanics: "", notTaken: "" };
  const check = { verdict: "gaps" as const, gaps: ["Named source is missing"] };
  const paragraph = composeBloxsVerdictParagraph(input, check);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /gaps/i);
  assert.match(paragraph, /Named source is missing/);
  const encoded = encodeBloxsVerdict(input, check);
  assert.ok(encoded !== null);
  const href = verdictLetterHref("/#contact", "bloxs", encoded);
  assert.ok(href !== null);
  const code = verdictCodeFromContactHash(href.slice(href.indexOf("#")));
  assert.equal(code, `bloxs:${encoded}`);
  const draft = "Existing letter text about my component.";
  const seeded = insertVerdictIntoMessage(draft, code);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("bloxs verdict encodes, decodes and seeds the letter end to end", () => {
  const input = { piece: "Popover", source: "Radix Primitives", licence: "MIT", mechanics: "panel", notTaken: "engine" };
  const check = { verdict: "ready" as const, gaps: [] as string[] };
  const encoded = encodeBloxsVerdict(input, check);
  assert.ok(encoded !== null);
  const paragraph = composeBloxsVerdictParagraph(input, check);
  assert.ok(paragraph !== null);
  assert.equal(bloxsVerdictParagraphFromEncoded(encoded), paragraph);
  const href = verdictLetterHref("/#contact", "bloxs", encoded);
  assert.ok(href !== null);
  const code = verdictCodeFromContactHash(href.slice(href.indexOf("#")));
  assert.equal(code, `bloxs:${encoded}`);
  const draft = "Existing letter text about my component.";
  const seeded = insertVerdictIntoMessage(draft, code);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("qart verdict paragraph inserts into the letter draft without the room href builder", () => {
  const paragraph = composeQArtVerdictParagraph("furma.tech", {
    kind: "version", version: 1, versionModules: 21, bytes: 10, capacity: 14,
  } as never, { verdict: "comfortable", verdictLabel: "Comfortable", moduleMm: 1.2, statement: "This should scan.", printWidthMm: 25 } as never);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /furma\.tech/);
  assert.doesNotMatch(read("../src/lib/qart-verdict-travel.ts"), /buildQArtEvaluationRoomHref/);
  const draft = "Existing letter text about my QR code.";
  const seeded = insertBriefIntoMessage(draft, paragraph);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("pond today and tomorrow paragraphs insert into the letter draft without the room encoder", () => {
  const today = composePondVerdictParagraph("Call the printer", "today");
  assert.match(today, /Today/);
  assert.match(composePondVerdictParagraph("Call the printer", "tomorrow"), /Tomorrow/);
  const lib = read("../src/lib/pond-own-note.ts");
  assert.doesNotMatch(lib, /evaluationBytesToBase64Url/);
  assert.doesNotMatch(lib, /buildPondEvaluationRoomHref/);
  const draft = "Existing letter text about my note.";
  const seeded = insertBriefIntoMessage(draft, today);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${today}`);
});

test("pond no-day paragraph inserts into the letter draft without the room byte-limit helper", () => {
  const paragraph = composePondVerdictParagraph("Call the printer", null);
  assert.match(paragraph, /no day yet/);
  assert.match(paragraph, /\/portfolio\/pond/);
  const lib = read("../src/lib/pond-own-note.ts");
  assert.doesNotMatch(lib, /evaluationTextBytes/);
  assert.doesNotMatch(lib, /EVALUATION_ROOM_TEXT_LIMIT/);
  const draft = "Existing letter text about my note.";
  const seeded = insertBriefIntoMessage(draft, paragraph);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});
