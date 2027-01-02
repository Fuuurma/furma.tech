import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function exists(relative: string): boolean {
  return existsSync(fileURLToPath(new URL(relative, import.meta.url)));
}

test("EvaluationRoom component file is deleted", () => {
  assert.equal(exists("../src/components/portfolio/EvaluationRoom.tsx"), false);
});

test("EvaluationRoomFork component file is deleted", () => {
  assert.equal(exists("../src/components/portfolio/EvaluationRoomFork.tsx"), false);
});

test("evaluation-room lib is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room.ts"), false);
});

test("evaluation-room-fork lib is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room-fork.ts"), false);
});

test("showcase-room-bridge lib is deleted", () => {
  assert.equal(exists("../src/lib/showcase-room-bridge.ts"), false);
});

test("no evaluation room event names remain in source catalogue", () => {
  const track = read("../src/lib/track-event.ts");
  assert.doesNotMatch(track, /evaluation_room_open/);
  assert.doesNotMatch(track, /evaluation_room_copy/);
  assert.doesNotMatch(track, /evaluation_room_letter_seed/);
});

test("the verdict letter path remains available in bloxs travel lib", () => {
  const lib = read("../src/lib/bloxs-verdict-travel.ts");
  assert.match(lib, /export function composeBloxsVerdictParagraph/);
  assert.match(lib, /export function encodeBloxsVerdict/);
  assert.match(lib, /export function bloxsVerdictParagraphFromEncoded/);
  assert.doesNotMatch(lib, /buildBloxsEvaluationRoomHref/);
});
