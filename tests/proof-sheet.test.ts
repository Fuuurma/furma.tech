import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { TRACKED_EVENTS } from "../src/lib/analytics-events.ts";

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

function srcFile(...segments: string[]): string {
  return fileURLToPath(new URL(`../src/${segments.join("/")}`, import.meta.url));
}

function read(relativePath: string): string {
  return readFileSync(srcFile(...relativePath.split("/")), "utf8");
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

function offenders(matching: (source: string) => boolean): string[] {
  return srcFiles()
    .filter(([, source]) => matching(source))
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
  const hits = offenders((source) =>
    /["'`][^"'`]*\btry-packet\b[^"'`]*["'`]/.test(source) ||
    /["'`][^"'`]*\bTryPacket\b[^"'`]*["'`]/.test(source),
  );
  assert.deepEqual(hits, []);
});

test("buildProofSheet no longer appears in source", () => {
  assert.deepEqual(offenders((source) => source.includes("buildProofSheet")), []);
});

test("TryProofSheet no longer appears in source", () => {
  assert.deepEqual(offenders((source) => /\bTryProofSheet\b/.test(source)), []);
});

test("try-proof-sheet markup no longer appears in source code", () => {
  assert.deepEqual(
    offenders((source) => source.includes("try-proof-sheet")),
    [],
  );
});

test("the proof sheet events left the analytics catalogue", () => {
  assert.equal("proof_sheet_print" in TRACKED_EVENTS, false);
  assert.equal("try_packet_download" in TRACKED_EVENTS, false);
});

test("no source file fires proof_sheet_print", () => {
  assert.deepEqual(
    offenders((source) => source.includes("proof_sheet_print")),
    [],
  );
});

test("no source file fires try_packet_download", () => {
  assert.deepEqual(
    offenders((source) => source.includes("try_packet_download")),
    [],
  );
});

test("the proof sheet stylesheet still exists for the route", () => {
  assert.equal(
    existsSync(srcFile("components", "portfolio", "proof-sheet.css")),
    true,
  );
});

test("the portfolio page still renders the catalogue list", () => {
  const page = read("app/portfolio/page.tsx");
  assert.match(
    page,
    /import \{ PortfolioListView \} from "@\/components\/portfolio\/PortfolioListView";/,
  );
});

test("the portfolio page imports the scoped print stylesheet", () => {
  const page = read("app/portfolio/page.tsx");
  assert.match(
    page,
    /import\s+["']@\/components\/portfolio\/proof-sheet\.css["']/,
    "the route owns the print styles, not the transpiled picker",
  );
});

test("the stylesheet isolates print to a nonempty sheet on this route", () => {
  const css = read("components/portfolio/proof-sheet.css");
  assert.match(css, /@media print/);
  assert.match(
    css,
    /\.try-proof-sheet\s*\{[^}]*display:\s*none/,
    "the sheet stays hidden on screen",
  );
  assert.match(css, /body:has\(\.try-proof-sheet\)/);
  assert.match(css, /:not\(:has\(\.try-proof-sheet\)\)/);
  assert.match(css, /display:\s*none\s*!important/);
  assert.match(css, /break-inside:\s*avoid/);
  assert.doesNotMatch(
    css,
    /@page/,
    "no page rule may leak into ordinary printing",
  );
  assert.doesNotMatch(
    css,
    /visibility\s*:\s*hidden/,
    "visibility isolation leaves blank trailing pages; display does not",
  );
});
