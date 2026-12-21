import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { TRACKED_EVENTS } from "../src/lib/track-event.ts";

const SRC_ROOT = "src";
const CATALOGUE_MODULE = join("src", "lib", "track-event.ts");
const SOURCE_EXTENSIONS = [".ts", ".tsx"];

function sourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (SOURCE_EXTENSIONS.some((extension) => entry.name.endsWith(extension))) {
      files.push(path);
    }
  }
  return files;
}

function skipString(text: string, start: number): number {
  const quote = text[start];
  let index = start + 1;
  while (index < text.length && text[index] !== quote) {
    index += text[index] === "\\" ? 2 : 1;
  }
  return index;
}

function callEnd(text: string, openParen: number): number {
  let depth = 0;
  for (let index = openParen; index < text.length; index++) {
    const char = text[index];
    if (char === '"' || char === "'" || char === "`") {
      index = skipString(text, index);
    } else if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function payloadKeys(call: string): string[] {
  const keys: string[] = [];
  const objectStart = call.indexOf("{");
  if (objectStart === -1) return keys;
  let braceDepth = 0;
  let groupDepth = 0;
  let expectKey = false;
  for (let index = objectStart; index < call.length; index++) {
    const char = call[index];
    if (char === '"' || char === "'" || char === "`") {
      index = skipString(call, index);
      continue;
    }
    if (char === "{") {
      braceDepth += 1;
      if (braceDepth === 1) expectKey = true;
      continue;
    }
    if (char === "}") {
      braceDepth -= 1;
      if (braceDepth === 0) break;
      continue;
    }
    if (braceDepth !== 1) continue;
    if (char === "(" || char === "[") {
      groupDepth += 1;
    } else if (char === ")" || char === "]") {
      groupDepth -= 1;
    } else if (char === "," && groupDepth === 0) {
      expectKey = true;
    } else if (expectKey && groupDepth === 0 && /[A-Za-z_$]/.test(char)) {
      let end = index;
      while (end < call.length && /[\w$]/.test(call[end])) end += 1;
      keys.push(call.slice(index, end));
      expectKey = false;
      index = end - 1;
    }
  }
  return keys;
}

function firedEvents(files: string[]): Map<string, Set<string>> {
  const fired = new Map<string, Set<string>>();
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const pattern = /\btrackEvent\(\s*(["'])([^"']+)\1/g;
    for (const match of source.matchAll(pattern)) {
      const openParen = (match.index ?? 0) + match[0].indexOf("(");
      const end = callEnd(source, openParen);
      const call = end === -1 ? match[0] : source.slice(openParen, end + 1);
      const keys = fired.get(match[2]) ?? new Set<string>();
      for (const key of payloadKeys(call)) {
        keys.add(key);
      }
      fired.set(match[2], keys);
    }
  }
  return fired;
}

test("every fired trackEvent is catalogued with its payload keys", () => {
  const files = sourceFiles(SRC_ROOT).filter((file) => file !== CATALOGUE_MODULE);
  const fired = firedEvents(files);

  assert.deepStrictEqual(
    [...fired.keys()].sort(),
    Object.keys(TRACKED_EVENTS).sort(),
    "TRACKED_EVENTS must name every event src fires and nothing stale",
  );

  for (const [event, keys] of fired) {
    assert.deepStrictEqual(
      [...keys].sort(),
      [...(TRACKED_EVENTS[event] ?? [])].sort(),
      `payload keys drifted for "${event}"`,
    );
  }
});
