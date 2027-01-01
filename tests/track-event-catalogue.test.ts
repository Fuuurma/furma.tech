import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANALYTICS_FIELD_SLOTS,
  TRACKED_EVENTS,
  analyticsDataPoint,
  parseAnalyticsEventBody,
} from "../src/lib/analytics-events.ts";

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

test("the fired trackEvent set equals the catalogue exactly", () => {
  assert.deepEqual([...FIRED.keys()].sort(), Object.keys(TRACKED_EVENTS).sort());
});

test("every catalogue entry pins the payload keys it fires", () => {
  const mismatches: string[] = [];
  for (const [name, catalogued] of Object.entries(TRACKED_EVENTS)) {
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

test("the home index emits home_product_open with the opened product", () => {
  const source = readFileSync(
    join(SRC_DIR, "components", "home", "PlasticHome.tsx"),
    "utf8",
  );
  const fired: string[][] = [];
  for (const match of source.matchAll(EVENT_PATTERN)) {
    if (match[2] !== "home_product_open") continue;
    fired.push(payloadKeys(source, match.index + match[0].length));
  }
  assert.deepEqual(fired, [["product"]]);
  assert.deepEqual(TRACKED_EVENTS["home_product_open"], ["product"]);
});

test("every tracked data key resolves to exactly one analytics field slot", () => {
  const slotCounts = new Map<string, number>();
  for (const { field } of ANALYTICS_FIELD_SLOTS) {
    slotCounts.set(field, (slotCounts.get(field) ?? 0) + 1);
  }
  const trackedKeys = new Set<string>();
  for (const keys of Object.values(TRACKED_EVENTS)) {
    for (const key of keys) trackedKeys.add(key);
  }
  const problems: string[] = [];
  for (const key of trackedKeys) {
    const count = slotCounts.get(key) ?? 0;
    if (count !== 1) problems.push(`${key}: ${count} slots`);
  }
  for (const field of slotCounts.keys()) {
    if (!trackedKeys.has(field)) {
      problems.push(`${field}: slot but no tracked event uses it`);
    }
  }
  assert.deepEqual(problems, []);
});

test("analyticsDataPoint pins the blob and flag columns for contact_form_submit", () => {
  const parsed = parseAnalyticsEventBody(
    '{"name":"contact_form_submit","data":{"interest":"putarenfe","hasTried":true,"hasBrief":false,"hasVerdict":true}}',
  );
  assert.ok(parsed.ok);
  assert.deepEqual(analyticsDataPoint(parsed.event), {
    blobs: [
      "contact_form_submit",
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      "putarenfe",
      "true",
      "false",
      null,
      null,
      "true",
    ],
    doubles: [1, -1, -1, -1],
    indexes: ["contact_form_submit"],
  });
});

test("analyticsDataPoint pins the double columns for qart_print_sheet_download", () => {
  const parsed = parseAnalyticsEventBody(
    '{"name":"qart_print_sheet_download","data":{"printWidthMm":30,"verdict":"comfortable"}}',
  );
  assert.ok(parsed.ok);
  assert.deepEqual(analyticsDataPoint(parsed.event), {
    blobs: [
      "qart_print_sheet_download",
      null,
      null,
      "comfortable",
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ],
    doubles: [1, -1, 30, -1],
    indexes: ["qart_print_sheet_download"],
  });
});
