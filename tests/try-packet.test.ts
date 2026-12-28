import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { TRACKED_EVENTS } from "../src/lib/analytics-events.ts";
import { trackEvent } from "../src/lib/track-event.ts";

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

function srcFile(...segments: string[]): string {
  return fileURLToPath(new URL(`../src/${segments.join("/")}`, import.meta.url));
}

function collectSources(): [string, string][] {
  const sources: [string, string][] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        sources.push([relative(SRC_DIR, path), readFileSync(path, "utf8")]);
      }
    }
  };
  walk(SRC_DIR);
  return sources;
}

let sources: [string, string][] | undefined;
function srcFiles(): [string, string][] {
  sources ??= collectSources();
  return sources;
}

function moduleSpecifiers(source: string): string[] {
  const specifiers: string[] = [];
  for (const match of source.matchAll(
    /(?:from|import)\s*\(?\s*["'`]([^"'`]+)["'`]/g,
  )) {
    specifiers.push(match[1]);
  }
  return specifiers;
}

function offenders(matching: (path: string, source: string) => boolean): string[] {
  return srcFiles()
    .filter(([path, source]) => matching(path, source))
    .map(([path]) => path);
}

test("the try-packet builder module is deleted", () => {
  assert.equal(existsSync(srcFile("lib", "try-packet.ts")), false);
});

test("the TryPacket picker component is deleted", () => {
  assert.equal(
    existsSync(srcFile("components", "portfolio", "TryPacket.tsx")),
    false,
  );
});

test("no source file imports the deleted packet modules", () => {
  const hits = offenders((path, source) =>
    moduleSpecifiers(source).some(
      (specifier) =>
        specifier.includes("try-packet") ||
        specifier.includes("TryPacket") ||
        specifier.includes("TryProofSheet"),
    ),
  );
  assert.deepEqual(hits, []);
});

test("no source file renders TryPacket or TryProofSheet", () => {
  const hits = offenders((path, source) =>
    /\bTryPacket\b|\bTryProofSheet\b/.test(source),
  );
  assert.deepEqual(hits, []);
});

test("no source file mentions the try-packet.md download", () => {
  const hits = offenders((path, source) => source.includes("try-packet.md"));
  assert.deepEqual(hits, []);
});

test("try_packet_download is absent from the analytics catalogue", () => {
  assert.equal("try_packet_download" in TRACKED_EVENTS, false);
});

test("proof_sheet_print is absent from the analytics catalogue", () => {
  assert.equal("proof_sheet_print" in TRACKED_EVENTS, false);
});

test("no source file fires try_packet_download", () => {
  const hits = offenders((path, source) => source.includes("try_packet_download"));
  assert.deepEqual(hits, []);
});

test("no source file fires proof_sheet_print", () => {
  const hits = offenders((path, source) => source.includes("proof_sheet_print"));
  assert.deepEqual(hits, []);
});

test("the catalogue keeps its surviving entries and payload keys", () => {
  assert.equal(typeof trackEvent, "function");
  assert.deepEqual(TRACKED_EVENTS["try_link_copy"], ["product"]);
  assert.deepEqual(TRACKED_EVENTS["try_verdict_letter_open"], [
    "product",
    "kind",
  ]);
  assert.equal("evaluation_room_copy" in TRACKED_EVENTS, false);
  assert.equal("evaluation_room_open" in TRACKED_EVENTS, false);
  assert.equal("evaluation_room_letter_seed" in TRACKED_EVENTS, false);
  assert.deepEqual(TRACKED_EVENTS["home_entry_action"], ["action"]);
  assert.deepEqual(
    Object.keys(TRACKED_EVENTS).filter((name) =>
      /packet|proof_sheet/.test(name),
    ),
    [],
  );
});

test("PortfolioListView does not import or render TryPacket", () => {
  const view = readFileSync(
    srcFile("components", "portfolio", "PortfolioListView.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    view,
    /import \{ TryPacket \} from "@\/components\/portfolio\/TryPacket";/,
  );
  assert.doesNotMatch(view, /<TryPacket\b/);
});
