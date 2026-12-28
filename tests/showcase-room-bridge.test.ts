import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

function exists(relative: string): boolean {
  return existsSync(fileURLToPath(new URL(relative, import.meta.url)));
}

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

function srcOffenders(pattern: RegExp): string[] {
  return sourceFiles(SRC_DIR).filter((file) =>
    pattern.test(readFileSync(file, "utf8")),
  );
}

test("showcase-room-bridge module is deleted", () => {
  assert.equal(exists("../src/lib/showcase-room-bridge.ts"), false);
});

test("evaluation-room module is deleted", () => {
  assert.equal(exists("../src/lib/evaluation-room.ts"), false);
});

test("no source file imports the deleted showcase-room-bridge", () => {
  assert.deepEqual(srcOffenders(/showcase-room-bridge/), []);
});

test("the showcase circuit lib is deleted with its completion helpers", () => {
  assert.equal(exists("../src/lib/showcase-circuit.ts"), false);
  assert.deepEqual(srcOffenders(/isCircuitComplete|normalizeCircuitProgress/), []);
});

test("the room door is absent with the deleted showcase circuit", () => {
  assert.equal(exists("../src/components/showcase/ShowcaseCircuit.tsx"), false);
  assert.deepEqual(srcOffenders(/buildShowcaseRoomLink/), []);
  assert.deepEqual(srcOffenders(/evaluation-room/), []);
});
