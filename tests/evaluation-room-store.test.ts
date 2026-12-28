import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";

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

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

function collectSources(): [string, string][] {
  const sources: [string, string][] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        sources.push([relative(SRC_DIR, path), readFileSync(path, "utf8")]);
      }
    }
  };
  walk(SRC_DIR);
  return sources;
}

let sources: [string, string][] | undefined;
function srcFiles(): [string, string][] {
  sources ??= collectSources();
  return sources;
}

function offenders(matching: (source: string) => boolean): string[] {
  return srcFiles().filter(([, source]) => matching(source)).map(([path]) => path);
}

const { composeBloxsVerdictParagraph, encodeBloxsVerdict, bloxsVerdictParagraphFromEncoded } = await import(
  "../src/lib/bloxs-verdict-travel.ts"
);
const { composeQArtVerdictParagraph } = await import("../src/lib/qart-verdict-travel.ts");
const { composePondVerdictParagraph } = await import("../src/lib/pond-own-note.ts");
const { verdictCodeFromContactHash, verdictLetterHref, insertVerdictIntoMessage } = await import("../src/lib/try-verdict-letter.ts");
const { insertBriefIntoMessage } = await import("../src/lib/try-letter-brief.ts");

test("the evaluation-room store module is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/lib/evaluation-room-store.ts", import.meta.url))), false);
});

test("the EvaluationRoomResume door component is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/components/portfolio/EvaluationRoomResume.tsx", import.meta.url))), false);
});

test("the evaluation-room codec module is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/lib/evaluation-room.ts", import.meta.url))), false);
});

test("the evaluation-room-fork module is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/lib/evaluation-room-fork.ts", import.meta.url))), false);
});

test("the showcase-room-bridge module is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/lib/showcase-room-bridge.ts", import.meta.url))), false);
});

test("EvaluationRoom component is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/components/portfolio/EvaluationRoom.tsx", import.meta.url))), false);
});

test("EvaluationRoomFork component is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/components/portfolio/EvaluationRoomFork.tsx", import.meta.url))), false);
});

test("no source file imports the deleted store or resume door", () => {
  assert.deepEqual(offenders((source) => source.includes("evaluation-room-store") || source.includes("EvaluationRoomResume")), []);
});

test("the furma-evaluation-room storage key is gone from source", () => {
  assert.deepEqual(offenders((source) => source.includes("furma-evaluation-room")), []);
});

test("the evaluation-room change event name is gone from source", () => {
  assert.deepEqual(offenders((source) => source.includes("furma:evaluation-room-change")), []);
});

test("no source file imports the deleted evaluation-room modules", () => {
  assert.deepEqual(offenders((source) => /from\s+["'][^"']*evaluation-room/.test(source) || /from\s+["'][^"']*showcase-room-bridge/.test(source)), []);
});

test("no evaluation room event names remain in the track-event catalogue", () => {
  const track = read("src/lib/track-event.ts");
  assert.doesNotMatch(track, /evaluation_room_open/);
  assert.doesNotMatch(track, /evaluation_room_copy/);
  assert.doesNotMatch(track, /evaluation_room_letter_seed/);
});

test("no EvaluationRoom symbol remains in source", () => {
  assert.deepEqual(offenders((source) => source.includes("EvaluationRoom")), []);
});

test("no evaluation_room token remains in source", () => {
  assert.deepEqual(offenders((source) => source.includes("evaluation_room")), []);
});

test("the store export names are gone from source", () => {
  const storeExports = [
    "EVALUATION_ROOM_STORAGE_KEY",
    "EVALUATION_ROOM_CHANGE_EVENT",
    "parseEvaluationRoomPayload",
    "persistEvaluationRoom",
    "readStoredEvaluationRoom",
    "clearStoredEvaluationRoom",
    "evaluationRoomResumeHref",
  ];
  for (const name of storeExports) {
    assert.deepEqual(offenders((source) => source.includes(name)), [], name);
  }
});

test("bloxs travel lib keeps the letter-path verdict composer", () => {
  const lib = read("src/lib/bloxs-verdict-travel.ts");
  assert.match(lib, /export function composeBloxsVerdictParagraph/);
  assert.doesNotMatch(lib, /buildBloxsEvaluationRoomHref/);
  assert.doesNotMatch(lib, /evaluation-room/);
});

test("qart travel lib keeps the letter-path verdict composer", () => {
  const lib = read("src/lib/qart-verdict-travel.ts");
  assert.match(lib, /export function composeQArtVerdictParagraph/);
  assert.doesNotMatch(lib, /buildQArtEvaluationRoomHref/);
  assert.doesNotMatch(lib, /evaluation-room/);
});

test("pond own-note lib keeps the letter-path verdict composer", () => {
  const lib = read("src/lib/pond-own-note.ts");
  assert.match(lib, /export function composePondVerdictParagraph/);
  assert.doesNotMatch(lib, /buildPondEvaluationRoomHref/);
  assert.doesNotMatch(lib, /evaluation-room/);
});

test("renfe route brief keeps the brief builder and drops the room href", () => {
  const lib = read("src/lib/renfe-route-brief.ts");
  assert.match(lib, /export function buildRenfeRouteBrief/);
  assert.doesNotMatch(lib, /buildRenfeEvaluationRoomHref/);
  assert.doesNotMatch(lib, /evaluation-room/);
});

test("bloxs letter verdict encodes, composes and seeds the draft through the contact hash", () => {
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

test("qart and pond letter paragraphs insert into the draft without the room builders", () => {
  const qart = composeQArtVerdictParagraph("furma.tech", { kind: "version", version: 1, versionModules: 21, bytes: 10, capacity: 14 } as never, { verdict: "comfortable", verdictLabel: "Comfortable", moduleMm: 1.2, statement: "This should scan.", printWidthMm: 25 } as never);
  assert.ok(qart !== null);
  assert.match(qart, /\/portfolio\/qart/);
  const pond = composePondVerdictParagraph("Call the printer", "today");
  assert.match(pond, /\/portfolio\/pond/);
  assert.doesNotMatch(read("src/lib/qart-verdict-travel.ts"), /buildQArtEvaluationRoomHref/);
  assert.doesNotMatch(read("src/lib/pond-own-note.ts"), /evaluationBytesToBase64Url/);
  const draft = "Existing letter text.";
  const seededQart = insertBriefIntoMessage(draft, qart);
  assert.equal(seededQart.overflow, false);
  assert.equal(seededQart.message, `${draft}\n\n${qart}`);
  const seededPond = insertBriefIntoMessage(draft, pond);
  assert.equal(seededPond.overflow, false);
  assert.equal(seededPond.message, `${draft}\n\n${pond}`);
});

test("StudioChrome does not import or render the evaluation-room resume door", () => {
  const chromeSource = read("src/components/studio/StudioChrome.tsx");
  assert.doesNotMatch(chromeSource, /EvaluationRoomResume/);
  assert.doesNotMatch(chromeSource, /evaluation-room/);
});
