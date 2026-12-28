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

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

function collectSources(): [string, string][] {
  const sources: [string, string][] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(entry.name)) sources.push([relative(SRC_DIR, path), readFileSync(path, "utf8")]);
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

const { composeBloxsVerdictParagraph, encodeBloxsVerdict, bloxsVerdictParagraphFromEncoded } = await import("../src/lib/bloxs-verdict-travel.ts");
const { composeQArtVerdictParagraph } = await import("../src/lib/qart-verdict-travel.ts");
const { composePondVerdictParagraph } = await import("../src/lib/pond-own-note.ts");
const { buildRenfeRouteBrief } = await import("../src/lib/renfe-route-brief.ts");
const { verdictCodeFromContactHash, verdictLetterHref, insertVerdictIntoMessage } = await import("../src/lib/try-verdict-letter.ts");
const { insertBriefIntoMessage } = await import("../src/lib/try-letter-brief.ts");

test("EvaluationRoom component is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/components/portfolio/EvaluationRoom.tsx", import.meta.url))), false);
});

test("EvaluationRoomFork component is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/components/portfolio/EvaluationRoomFork.tsx", import.meta.url))), false);
});

test("evaluation-room lib is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/lib/evaluation-room.ts", import.meta.url))), false);
});

test("evaluation-room-fork lib is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/lib/evaluation-room-fork.ts", import.meta.url))), false);
});

test("showcase-room-bridge lib is deleted", () => {
  assert.equal(existsSync(fileURLToPath(new URL("../src/lib/showcase-room-bridge.ts", import.meta.url))), false);
});

test("no source file imports evaluation-room or showcase-room-bridge", () => {
  assert.deepEqual(offenders((s) => /from\s+["'][^"']*evaluation-room/.test(s) || /from\s+["'][^"']*showcase-room-bridge/.test(s)), []);
});

test("no EvaluationRoom symbol remains in source", () => {
  assert.deepEqual(offenders((s) => s.includes("EvaluationRoom")), []);
});

test("no evaluation_room token remains in source", () => {
  assert.deepEqual(offenders((s) => s.includes("evaluation_room")), []);
});

test("track-event catalogue no longer declares evaluation room events", () => {
  const track = read("src/lib/track-event.ts");
  for (const name of ["evaluation_room_open", "evaluation_room_copy", "evaluation_room_letter_seed"]) {
    assert.doesNotMatch(track, new RegExp(name));
  }
});

test("bloxs ready verdict paragraph seeds the letter draft through the contact hash", () => {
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

test("bloxs gaps verdict paragraph seeds the letter draft through the contact hash", () => {
  const input = { piece: "Popover", source: "", licence: "unknown", mechanics: "", notTaken: "" };
  const check = { verdict: "gaps" as const, gaps: ["Named source is missing", "Mechanics studied are missing"] };
  const paragraph = composeBloxsVerdictParagraph(input, check);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /gaps/i);
  assert.match(paragraph, /Named source is missing/);
  assert.match(paragraph, /Mechanics studied are missing/);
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

  const draft = "I run a small studio and want to talk component work.";
  const seeded = insertVerdictIntoMessage(draft, code);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("qart verdict paragraph inserts into the letter draft without the room href builder", () => {
  const paragraph = composeQArtVerdictParagraph("furma.tech", { kind: "version", version: 1, versionModules: 21, bytes: 10, capacity: 14 } as never, { verdict: "comfortable", verdictLabel: "Comfortable", moduleMm: 1.2, statement: "This should scan.", printWidthMm: 25 } as never);
  assert.ok(paragraph !== null);
  assert.match(paragraph, /furma\.tech/);
  assert.match(paragraph, /version 1/);
  assert.match(paragraph, /\/portfolio\/qart/);
  assert.doesNotMatch(read("src/lib/qart-verdict-travel.ts"), /buildQArtEvaluationRoomHref/);
  const draft = "Existing letter text about my QR code.";
  const seeded = insertBriefIntoMessage(draft, paragraph);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("pond verdict paragraph inserts into the letter draft without the room encoder", () => {
  assert.match(composePondVerdictParagraph("Call the printer", "today"), /Today/);
  assert.match(composePondVerdictParagraph("Call the printer", "tomorrow"), /Tomorrow/);
  assert.match(composePondVerdictParagraph("Call the printer", null), /no day yet/);
  assert.doesNotMatch(read("src/lib/pond-own-note.ts"), /evaluationBytesToBase64Url/);
  const paragraph = composePondVerdictParagraph("Call the printer", "today");
  const draft = "Existing letter text about my note.";
  const seeded = insertBriefIntoMessage(draft, paragraph);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${paragraph}`);
});

test("renfe route brief builder remains the live path", () => {
  const brief = buildRenfeRouteBrief(
    [{ stopId: "s1", name: "A", scheduledTime: "08:00", observedTime: "08:05", nextDay: false, source: "available" }] as never,
    [{ stopId: "s1", name: "A", basis: "observed", statement: "ok", arrival: { kind: "recorded", observedTime: "08:05" }, propagatedDelayMinutes: 5 }] as never,
  );
  assert.match(brief, /Renfe route brief/);
  assert.match(brief, /no live feed/);
  assert.doesNotMatch(read("src/lib/renfe-route-brief.ts"), /buildRenfeEvaluationRoomHref/);
  const draft = "Existing letter text about my journey.";
  const seeded = insertBriefIntoMessage(draft, brief);
  assert.equal(seeded.overflow, false);
  assert.equal(seeded.message, `${draft}\n\n${brief}`);
});

test("dead href builders are absent from travel libs", () => {
  for (const path of ["src/lib/bloxs-verdict-travel.ts", "src/lib/qart-verdict-travel.ts", "src/lib/pond-own-note.ts", "src/lib/renfe-route-brief.ts"]) {
    const src = read(path);
    assert.doesNotMatch(src, /buildBloxsEvaluationRoomHref/);
    assert.doesNotMatch(src, /buildQArtEvaluationRoomHref/);
    assert.doesNotMatch(src, /buildPondEvaluationRoomHref/);
    assert.doesNotMatch(src, /buildRenfeEvaluationRoomHref/);
  }
});
