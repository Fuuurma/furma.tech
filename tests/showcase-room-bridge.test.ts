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

test("showcase-room-bridge module is deleted", () => {
  assert.equal(exists("../src/lib/showcase-room-bridge.ts"), false);
});

test("evaluation-room module is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room.ts"), false);
});

test("no source file imports the deleted showcase-room-bridge", () => {
  const src = read("../src/lib/showcase-circuit.ts");
  assert.doesNotMatch(src, /showcase-room-bridge/);
});

test("showcase circuit still exports completion helpers used by live surfaces without room symbols", () => {
  const src = read("../src/lib/showcase-circuit.ts");
  assert.match(src, /export function isCircuitComplete/);
  assert.match(src, /export function normalizeCircuitProgress/);
  assert.doesNotMatch(src, /evaluation_room/);
  assert.doesNotMatch(src, /EvaluationRoom/);
});

test("the room door is absent from the showcase circuit module", () => {
  const src = read("../src/lib/showcase-circuit.ts");
  assert.doesNotMatch(src, /buildShowcaseRoomLink/);
  assert.doesNotMatch(src, /evaluation-room/);
});
