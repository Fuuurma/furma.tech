import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

const { composePondVerdictParagraph } = await import(
  "../src/lib/pond-own-note.ts"
);

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

test("a planned own note travels as a decodable evaluation-room link", () => {
  const lib = read("../src/lib/pond-own-note.ts");
  assert.doesNotMatch(lib, /buildPondEvaluationRoomHref/);
  assert.doesNotMatch(lib, /evaluation-room/);
  const component = read("../src/components/portfolio/PondOwnNote.tsx");
  assert.doesNotMatch(component, /buildPondEvaluationRoomHref/);
});

test("tomorrow and Unicode titles compose the paragraph without the former room URL encoder", () => {
  const lib = read("../src/lib/pond-own-note.ts");
  assert.doesNotMatch(lib, /evaluationBytesToBase64Url/);
  assert.doesNotMatch(lib, /buildPondEvaluationRoomHref/);
  const title = "“Õunad” & 🙂 Printer";
  const paragraph = composePondVerdictParagraph(title, "tomorrow");
  assert.ok(paragraph.includes(title));
  assert.match(paragraph, /Tomorrow/);
});

test("blank titles, no day and titles past 200 bytes produce no link and keep no room encoder or byte-limit helper", () => {
  const lib = read("../src/lib/pond-own-note.ts");
  assert.doesNotMatch(lib, /buildPondEvaluationRoomHref/);
  assert.doesNotMatch(lib, /evaluationBytesToBase64Url/);
  assert.doesNotMatch(lib, /evaluationTextBytes/);
  assert.doesNotMatch(lib, /EVALUATION_ROOM_TEXT_LIMIT/);
  assert.match(composePondVerdictParagraph("", null), /untitled/i);
});

test("the 200-byte boundary composes without truncation and without the former byte-limit helper", () => {
  const lib = read("../src/lib/pond-own-note.ts");
  assert.doesNotMatch(lib, /evaluationTextBytes/);
  assert.doesNotMatch(lib, /EVALUATION_ROOM_TEXT_LIMIT/);
  const exact = "🙂".repeat(50);
  assert.equal(new TextEncoder().encode(exact).length, 200);
  const paragraph = composePondVerdictParagraph(exact, "today");
  assert.ok(paragraph.includes(exact));
  assert.match(paragraph, /Today/);
});

test("the letter paragraph names the note, the day and the Pond case page", () => {
  const today = composePondVerdictParagraph("Call the printer", "today");
  assert.ok(today.includes("Call the printer"));
  assert.match(today, /Today/);
  assert.match(today, /\/portfolio\/pond/);
  assert.doesNotMatch(today, /Tomorrow/);

  const tomorrow = composePondVerdictParagraph("Call the printer", "tomorrow");
  assert.ok(tomorrow.includes("Call the printer"));
  assert.match(tomorrow, /Tomorrow/);
  assert.match(tomorrow, /\/portfolio\/pond/);

  const noDay = composePondVerdictParagraph("Call the printer", null);
  assert.ok(noDay.includes("Call the printer"));
  assert.match(noDay, /no day yet/);
  assert.match(noDay, /\/portfolio\/pond/);
  assert.doesNotMatch(noDay, /Today|Tomorrow/);

  assert.match(composePondVerdictParagraph("", null), /untitled/i);
});

test("the panel keeps the copy door and stays free of the evaluation-room door", () => {
  const component = read("../src/components/portfolio/PondOwnNote.tsx");
  const lib = read("../src/lib/pond-own-note.ts");
  assert.match(component, /composePondVerdictParagraph\(/);
  assert.match(component, /navigator\.clipboard/);
  assert.match(component, /writeText\(/);
  assert.match(component, /Copy letter paragraph/);
  assert.doesNotMatch(component, /buildPondEvaluationRoomHref/);
  assert.doesNotMatch(component, /Open the evaluation room/);
  assert.doesNotMatch(component, /evaluationHref/);
  assert.doesNotMatch(
    component,
    /The room opens on \/portfolio and stores nothing server-side\./,
  );
  const componentImports = [
    ...component.matchAll(/from\s+"(@\/[^"]+)"/g),
  ].map((match) => match[1]);
  assert.deepEqual([...new Set(componentImports)].sort(), [
    "@/lib/pond-own-note",
    "@/lib/pond-preview",
    "@/lib/track-event",
  ]);
  const libImports = [...lib.matchAll(/from\s+"([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.deepEqual([...new Set(libImports)], ["@/lib/pond-preview"]);
  const events = [...component.matchAll(/trackEvent\("([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(events, [
    "byo_note_captured",
    "pond_own_note_download",
    "pond_own_calendar_download",
  ]);
});
