import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { TRACKED_EVENTS } from "../src/lib/track-event.ts";

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));
const CATALOGUE_MODULE = join("lib", "track-event.ts");
const EVENT_PATTERN = /trackEvent\(\s*(['"])([^'"]+)\1/g;

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

function matchingBrace(source: string, open: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function payloadKeys(source: string, start: number): string[] {
  const open = source.indexOf("{", start);
  if (open === -1) return [];
  const closeParen = source.indexOf(")", start);
  if (closeParen !== -1 && closeParen < open) return [];
  const close = matchingBrace(source, open);
  if (close === -1) return [];
  const body = source.slice(open + 1, close);

  const entries: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quote) {
      current += ch;
      if (ch === "\\") {
        current += body[++i] ?? "";
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    if (ch === ")" || ch === "]" || ch === "}") depth--;
    if (ch === "," && depth === 0) {
      entries.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) entries.push(current);

  const keys: string[] = [];
  for (const raw of entries) {
    const entry = raw.trim();
    if (!entry) continue;
    const explicit = entry.match(/^([A-Za-z_$][\w$]*)\s*:/);
    if (explicit) keys.push(explicit[1]);
    else if (/^[A-Za-z_$][\w$]*$/.test(entry)) keys.push(entry);
  }
  return keys;
}

function firedEvents(): Map<string, Set<string>> {
  const fired = new Map<string, Set<string>>();
  for (const file of sourceFiles(SRC_DIR)) {
    if (relative(SRC_DIR, file) === CATALOGUE_MODULE) continue;
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(EVENT_PATTERN)) {
      const name = match[2];
      const keys = fired.get(name) ?? new Set<string>();
      for (const key of payloadKeys(source, match.index + match[0].length)) {
        keys.add(key);
      }
      fired.set(name, keys);
    }
  }
  return fired;
}

const FIRED = firedEvents();

const UNFIRED_CATALOGUE_EVENTS = new Set([
  "showcase_circuit_complete",
  "showcase_circuit_step_open",
]);

test("the fired trackEvent set equals the live catalogue exactly", () => {
  const catalogued = Object.keys(TRACKED_EVENTS)
    .filter((name) => !UNFIRED_CATALOGUE_EVENTS.has(name))
    .sort();
  assert.deepEqual([...FIRED.keys()].sort(), catalogued);
});

test("unfired catalogue entries stay registered and never fire", () => {
  for (const name of UNFIRED_CATALOGUE_EVENTS) {
    assert.ok(name in TRACKED_EVENTS, `${name} left the catalogue`);
    assert.equal(FIRED.has(name), false, `${name} fires again`);
  }
});

test("every catalogue entry pins the payload keys it fires", () => {
  const mismatches: string[] = [];
  for (const [name, catalogued] of Object.entries(TRACKED_EVENTS)) {
    if (UNFIRED_CATALOGUE_EVENTS.has(name)) continue;
    const fired = [...(FIRED.get(name) ?? [])].sort();
    const expected = [...catalogued].sort();
    if (fired.join(",") !== expected.join(",")) {
      mismatches.push(
        `${name}: fired [${fired.join(", ")}], catalogued [${expected.join(", ")}]`,
      );
    }
  }
  assert.deepEqual(mismatches, []);
});

test("the home entry buttons emit home_entry_action with the closed action set", () => {
  const source = readFileSync(
    join(SRC_DIR, "components", "home", "PlasticHome.tsx"),
    "utf8",
  );
  const actions: string[] = [];
  for (const match of source.matchAll(EVENT_PATTERN)) {
    if (match[2] !== "home_entry_action") continue;
    const open = source.indexOf("{", match.index + match[0].length);
    if (open === -1) continue;
    const close = matchingBrace(source, open);
    if (close === -1) continue;
    const action = source
      .slice(open + 1, close)
      .match(/action\s*:\s*(['"])([^'"]+)\1/);
    if (action) actions.push(action[2]);
  }
  actions.sort();
  assert.deepEqual(actions, ["contact", "projects"]);
  assert.deepEqual(TRACKED_EVENTS["home_entry_action"], ["action"]);
});
