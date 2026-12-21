import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { TRACKED_EVENTS } from "../src/lib/track-event.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");
const CATALOGUE = join(SRC, "lib", "track-event.ts");
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;
const TRACK_CALL = /trackEvent\(\s*["']([^"']+)["']/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.isFile() && SOURCE_EXT.test(entry.name) ? [path] : [];
  });
}

function firedEventNames(): Set<string> {
  const names = new Set<string>();
  for (const file of sourceFiles(SRC)) {
    if (file === CATALOGUE) continue;
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(TRACK_CALL)) {
      names.add(match[1]);
    }
  }
  return names;
}

test("every trackEvent fired in src is catalogued", () => {
  const catalogued = new Set(Object.keys(TRACKED_EVENTS));
  const uncatalogued = [...firedEventNames()]
    .filter((name) => !catalogued.has(name))
    .sort();

  assert.deepEqual(
    uncatalogued,
    [],
    `trackEvent fired without a TRACKED_EVENTS entry: ${uncatalogued.join(", ")}`,
  );
});

test("every catalogue entry is still fired in src", () => {
  const fired = firedEventNames();
  const stale = Object.keys(TRACKED_EVENTS)
    .filter((name) => !fired.has(name))
    .sort();

  assert.deepEqual(
    stale,
    [],
    `TRACKED_EVENTS entry no longer fired in src: ${stale.join(", ")}`,
  );
});

test("the catalogue names payload keys for every entry", () => {
  for (const [name, payloadKeys] of Object.entries(TRACKED_EVENTS)) {
    assert.ok(
      Array.isArray(payloadKeys) && payloadKeys.length > 0,
      `${name} has no payload keys`,
    );
    assert.equal(
      new Set(payloadKeys).size,
      payloadKeys.length,
      `${name} repeats a payload key`,
    );
  }
});
