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

test("EvaluationRoom component is deleted", () => {
  assert.equal(exists("../src/components/portfolio/EvaluationRoom.tsx"), false);
});

test("EvaluationRoomFork component is deleted", () => {
  assert.equal(exists("../src/components/portfolio/EvaluationRoomFork.tsx"), false);
});

test("no evaluation room event names remain in the track-event catalogue", () => {
  const src = read("../src/lib/track-event.ts");
  assert.doesNotMatch(src, /evaluation_room_open/);
  assert.doesNotMatch(src, /evaluation_room_copy/);
  assert.doesNotMatch(src, /evaluation_room_letter_seed/);
});
