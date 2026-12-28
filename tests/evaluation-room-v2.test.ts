import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerTestHooks, readSource } from "./harness.ts";

registerTestHooks({ alias: "ts", relative: "ts" });

function exists(relative: string): boolean {
  return existsSync(fileURLToPath(new URL(relative, import.meta.url)));
}

const { composeBloxsVerdictParagraph } = await import(
  "../src/lib/bloxs-verdict-travel.ts"
);
const { composeQArtVerdictParagraph } = await import(
  "../src/lib/qart-verdict-travel.ts"
);
const { composePondVerdictParagraph } = await import(
  "../src/lib/pond-own-note.ts"
);
const { encodeBloxsVerdict } = await import(
  "../src/lib/bloxs-verdict-travel.ts"
);
const { verdictCodeFromContactHash, verdictLetterHref, insertVerdictIntoMessage } = await import(
  "../src/lib/try-verdict-letter.ts"
);
const { insertBriefIntoMessage } = await import(
  "../src/lib/try-letter-brief.ts"
);

test("evaluation-room codec module is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room.ts"), false);
});

test("evaluation-room-fork module is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room-fork.ts"), false);
});

test("no source file references the evaluation room hash prefix", () => {
  const bloxs = readSource("src/lib/bloxs-verdict-travel.ts");
  const qart = readSource("src/lib/qart-verdict-travel.ts");
  const pond = readSource("src/lib/pond-own-note.ts");
  const renfe = readSource("src/lib/renfe-route-brief.ts");
  for (const source of [bloxs, qart, pond, renfe]) {
    assert.doesNotMatch(source, /evaluation-room/);
    assert.doesNotMatch(source, /EVALUATION_ROOM/);
  }
});

test("bloxs verdict paragraph seeds the letter draft through the contact hash", () => {
  const input = { piece: "Menu", source: "Radix Primitives", licence: "MIT", mechanics: "panel", notTaken: "engine" };
  const check = { verdict: "ready" as const, gaps: [] as string[] };
  const paragraph = composeBloxsVerdictParagraph(input, check);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /Menu/);
  assert.match(paragraph, /ready/);
  assert.match(paragraph, /\/portfolio\/bloxs/);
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

test("qart verdict paragraph inserts into the letter draft without the room href builder", () => {
  const paragraph = composeQArtVerdictParagraph("furma.tech", {
    kind: "version",
    version: 1,
    versionModules: 21,
    bytes: 10,
    capacity: 14,
  } as never, {
    verdict: "comfortable",
    verdictLabel: "Comfortable",
    moduleMm: 1.2,
    statement: "This should scan.",
    printWidthMm: 25,
  } as never);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /furma\.tech/);
  assert.match(paragraph, /version 1/);
  assert.match(paragraph, /\/portfolio\/qart/);
  assert.doesNotMatch(readSource("src/lib/qart-verdict-travel.ts"), /buildQArtEvaluationRoomHref/);
  const draft = "Existing letter text about my QR code.";
  const seeded = insertBriefIntoMessage(draft, paragraph);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("pond verdict paragraph inserts into the letter draft without the room encoder", () => {
  const paragraph = composePondVerdictParagraph("Call the printer", "today");
  assert.match(paragraph, /Call the printer/);
  assert.match(paragraph, /Today/);
  assert.match(paragraph, /\/portfolio\/pond/);
  assert.doesNotMatch(readSource("src/lib/pond-own-note.ts"), /evaluationBytesToBase64Url/);
  const draft = "Existing letter text about my note.";
  const seeded = insertBriefIntoMessage(draft, paragraph);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});
