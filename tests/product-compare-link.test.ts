import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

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

function offenders(matching: (source: string) => boolean): string[] {
  return srcFiles()
    .filter(([, source]) => matching(source))
    .map(([path]) => path);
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

test("the product-compare-link lib is deleted", () => {
  assert.equal(
    existsSync(srcFile("lib", "product-compare-link.ts")),
    false,
  );
});

test("no source file imports any compare module", () => {
  const hits = offenders((source) =>
    moduleSpecifiers(source).some((specifier) =>
      specifier.toLowerCase().includes("compare"),
    ),
  );
  assert.deepEqual(hits, []);
});

test("no source file names encodeCompareHash", () => {
  assert.deepEqual(
    offenders((source) => /\bencodeCompareHash\b/.test(source)),
    [],
  );
});

test("no source file names decodeCompareHash", () => {
  assert.deepEqual(
    offenders((source) => /\bdecodeCompareHash\b/.test(source)),
    [],
  );
});

test("no source file names compareLetterHref", () => {
  assert.deepEqual(
    offenders((source) => /\bcompareLetterHref\b/.test(source)),
    [],
  );
});

test("no source file keeps the compare hash internals", () => {
  assert.deepEqual(
    offenders((source) =>
      /\bCOMPARE_HASH_PREFIX\b|\bnormalizeCompareIds\b|\bcompareHash\b/.test(
        source,
      ),
    ),
    [],
  );
});

test("no source file contains a #compare fragment literal", () => {
  assert.deepEqual(
    offenders((source) => source.includes("#compare")),
    [],
  );
});

test("PortfolioListView carries no compare fragment handling", () => {
  const view = readFileSync(
    srcFile("components", "portfolio", "PortfolioListView.tsx"),
    "utf8",
  );
  assert.doesNotMatch(view, /location\.hash|decodeCompareHash|#compare/i);
});

test("the letter chain the compare door delegated to still exists", () => {
  for (const segments of [
    ["lib", "try-shortlist.ts"],
    ["lib", "try-shortlist-letter.ts"],
    ["lib", "portfolio-examples.ts"],
    ["lib", "contact-link.ts"],
    ["lib", "home-projects.ts"],
  ]) {
    assert.equal(
      existsSync(srcFile(...segments)),
      true,
      `${segments.join("/")} must survive the compare deletion`,
    );
  }
});

test("the sibling fragment codecs did not grow a compare branch", () => {
  const contactLink = readFileSync(srcFile("lib", "contact-link.ts"), "utf8");
  const shortlist = readFileSync(srcFile("lib", "try-shortlist.ts"), "utf8");
  assert.match(contactLink, /#contact/);
  assert.match(shortlist, /#shortlist=/);
  assert.doesNotMatch(contactLink, /compare/i);
  assert.doesNotMatch(shortlist, /compare/i);
});

test("the shortlist letter lib the compare door delegated to keeps its exports", () => {
  const source = readFileSync(
    srcFile("lib", "try-shortlist-letter.ts"),
    "utf8",
  );
  for (const name of [
    "composeShortlistLetter",
    "shortlistIdsFromContactHash",
    "shortlistLetterHref",
  ]) {
    assert.match(source, new RegExp(`export function ${name}\\b`));
  }
});
