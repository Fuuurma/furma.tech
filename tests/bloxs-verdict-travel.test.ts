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

const { buildBloxsEvaluationRoomHref, composeBloxsVerdictParagraph } =
  await import("../src/lib/bloxs-verdict-travel.ts");
const { decodeEvaluationRoom } = await import("../src/lib/evaluation-room.ts");
const { checkBloxsOwnPiece } = await import("../src/lib/bloxs-own-piece.ts");
const { TRACKED_EVENTS } = await import("../src/lib/track-event.ts");

function read(relative: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../${relative}`, import.meta.url)),
    "utf8",
  );
}

function assertNotNull<T>(value: T | null): asserts value is T {
  if (value === null) throw new Error("expected non-null");
}

const componentSource = read("src/components/portfolio/BloxsOwnPiece.tsx");
const libSource = read("src/lib/bloxs-verdict-travel.ts");

const COMPLETE = {
  piece: "Popover",
  source: "Radix Primitives",
  licence: "MIT",
  mechanics: "Anchoring a panel to its trigger.",
  notTaken: "The positioning engine.",
};

const GAPPED = {
  piece: "Popover",
  source: "",
  licence: "unknown",
  mechanics: "",
  notTaken: "",
};

test("the room href carries the piece and verdict with sibling defaults", () => {
  const href = buildBloxsEvaluationRoomHref(COMPLETE);
  assertNotNull(href);
  assert.ok(href.startsWith("/portfolio#evaluation-room="));
  const room = decodeEvaluationRoom(href);
  assertNotNull(room);
  assert.deepEqual(room.bloxs, {
    piece: COMPLETE.piece,
    verdict: "ready",
  });
  assert.deepEqual(room.productIds, ["bloxs"]);
  assert.equal(room.need, "");
  assert.equal(room.gambitNote, "");
  assert.deepEqual(room.renfe, { from: "", to: "", budgetMinutes: 15 });
  assert.deepEqual(room.pond, { title: "", day: "today" });
  assert.deepEqual(room.qart, { label: "", version: 1 });
});

test("the room verdict comes from checkBloxsOwnPiece, gaps included", () => {
  const href = buildBloxsEvaluationRoomHref(GAPPED);
  assertNotNull(href);
  const room = decodeEvaluationRoom(href);
  assertNotNull(room);
  assert.deepEqual(room.bloxs, { piece: "Popover", verdict: "gaps" });
  assert.equal(
    room.bloxs.verdict,
    checkBloxsOwnPiece(GAPPED).verdict,
  );
});

test("an empty piece yields no room fragment and no paragraph", () => {
  for (const piece of ["", "   ", " \n\t "]) {
    const input = { ...COMPLETE, piece };
    assert.equal(buildBloxsEvaluationRoomHref(input), null, piece);
    assert.equal(
      composeBloxsVerdictParagraph(input, checkBloxsOwnPiece(input)),
      null,
      piece,
    );
  }
});

test("a multibyte piece round-trips exactly; unwritable pieces yield no door", () => {
  const piece = "QÄrtpopover 🙂";
  const href = buildBloxsEvaluationRoomHref({ ...COMPLETE, piece });
  assertNotNull(href);
  const room = decodeEvaluationRoom(href);
  assertNotNull(room);
  assert.equal(room.bloxs.piece, piece);
  assert.equal(room.bloxs.verdict, "ready");

  const oversized = "x".repeat(201);
  assert.equal(
    buildBloxsEvaluationRoomHref({ ...COMPLETE, piece: oversized }),
    null,
  );
  const controls = "bad\u0007piece";
  assert.equal(
    buildBloxsEvaluationRoomHref({ ...COMPLETE, piece: controls }),
    null,
  );
});

test("the ready paragraph names the piece, the source and the honest verdict", () => {
  const paragraph = composeBloxsVerdictParagraph(
    COMPLETE,
    checkBloxsOwnPiece(COMPLETE),
  );
  assertNotNull(paragraph);
  assert.ok(paragraph.includes("Popover"));
  assert.ok(paragraph.includes("Radix Primitives"));
  assert.ok(/ready/i.test(paragraph));
  assert.ok(paragraph.includes("/portfolio/bloxs"));
  assert.ok(!paragraph.includes("\n\n"), "one letter paragraph, one block");
});

test("the gaps paragraph names every gap and stays honest about readiness", () => {
  const check = checkBloxsOwnPiece(GAPPED);
  const paragraph = composeBloxsVerdictParagraph(GAPPED, check);
  assertNotNull(paragraph);
  assert.ok(paragraph.includes("Popover"));
  assert.ok(paragraph.includes("Named source is missing"));
  assert.ok(paragraph.includes("Mechanics studied are missing"));
  assert.ok(paragraph.includes("Deliberately not taken is missing"));
  assert.ok(/gaps/i.test(paragraph));
  assert.ok(!/ready — every field/i.test(paragraph));
});

test("a blank named source drops the source clause from the paragraph", () => {
  const input = { ...COMPLETE, source: "   " };
  const check = checkBloxsOwnPiece(input);
  const paragraph = composeBloxsVerdictParagraph(input, check);
  assertNotNull(paragraph);
  assert.ok(paragraph.includes("Popover"));
  assert.ok(!paragraph.includes("Radix"));
  assert.ok(paragraph.includes("Named source is missing"));
});

test("the paragraph is null without a check or a named piece", () => {
  assert.equal(composeBloxsVerdictParagraph(COMPLETE, null), null);
  assert.equal(
    composeBloxsVerdictParagraph({ ...COMPLETE, piece: "  " }, {
      verdict: "gaps",
      gaps: ["Piece is missing"],
    }),
    null,
  );
});

test("BloxsOwnPiece mounts exactly the two travel doors after a check", () => {
  assert.match(componentSource, /bloxs-verdict-travel/);
  assert.match(componentSource, /buildBloxsEvaluationRoomHref/);
  assert.match(componentSource, /composeBloxsVerdictParagraph/);
  assert.match(componentSource, /tryLetterBriefHref/);
  assert.match(componentSource, /Copy room link/);
  assert.match(componentSource, /Add verdict to my letter/);
  assert.match(componentSource, /navigator\.clipboard/);
  assert.match(componentSource, /writeText\(/);
  assert.match(componentSource, /evaluation_room_copy/);
  const events = [...componentSource.matchAll(/trackEvent\("([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(events.sort(), [
    "byo_piece_checked",
    "evaluation_room_copy",
  ]);
  assert.ok(TRACKED_EVENTS.evaluation_room_copy !== undefined);
});

test("the travel lib uses the landed codec and stays pure", () => {
  assert.match(libSource, /from "\.\/evaluation-room"/);
  assert.match(libSource, /encodeEvaluationRoom\(/);
  assert.match(libSource, /checkBloxsOwnPiece\(/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|fetch\(|XMLHttpRequest|sendBeacon|console\.|trackEvent|new Blob|createObjectURL|setTimeout|process\./,
  );
});
