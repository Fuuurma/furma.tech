import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));
const TESTS_DIR = fileURLToPath(new URL("../tests", import.meta.url));

function srcFile(...segments: string[]): string {
  return fileURLToPath(new URL(`../src/${segments.join("/")}`, import.meta.url));
}

function collectSources(dir: string, root: string): [string, string][] {
  const sources: [string, string][] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        sources.push([relative(root, path), readFileSync(path, "utf8")]);
      }
    }
  };
  walk(dir);
  return sources;
}

let sources: [string, string][] | undefined;
function srcFiles(): [string, string][] {
  sources ??= collectSources(SRC_DIR, SRC_DIR);
  return sources;
}

let suite: [string, string][] | undefined;
function suiteFiles(): [string, string][] {
  suite ??= collectSources(TESTS_DIR, TESTS_DIR);
  return suite;
}

function offenders(
  files: readonly [string, string][],
  matching: (source: string) => boolean,
): string[] {
  return files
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

test("the ProductCompare component file is deleted", () => {
  assert.equal(
    existsSync(srcFile("components", "portfolio", "ProductCompare.tsx")),
    false,
  );
});

test("the product-compare catalogue lib is deleted", () => {
  assert.equal(existsSync(srcFile("lib", "product-compare.ts")), false);
});

test("no source file imports a product-compare module", () => {
  const hits = offenders(srcFiles(), (source) =>
    moduleSpecifiers(source).some((specifier) =>
      specifier.toLowerCase().includes("product-compare"),
    ),
  );
  assert.deepEqual(hits, []);
});

test("no source file names ProductCompare or CompareTable", () => {
  const hits = offenders(
    srcFiles(),
    (source) => /\bProductCompare\b|\bCompareTable\b/.test(source),
  );
  assert.deepEqual(hits, []);
});

test("no source file keeps the compare row vocabulary", () => {
  const hits = offenders(
    srcFiles(),
    (source) =>
      /\bPRODUCT_COMPARE_ROWS\b|\bProductCompareRow\b|\bcompareRowFor\b|\bselectedCompareRows\b/.test(
        source,
      ),
  );
  assert.deepEqual(hits, []);
});

test("no source file keeps the compare selection vocabulary", () => {
  const hits = offenders(
    srcFiles(),
    (source) =>
      /\bCOMPARE_LIMIT\b|\bCOMPARE_CONTACT_HREF\b|\bCompareSelection\b|\btoggleCompareSelection\b/.test(
        source,
      ),
  );
  assert.deepEqual(hits, []);
});

test("no source file renders the compare section copy", () => {
  const hits = offenders(
    srcFiles(),
    (source) =>
      /product-compare-title|Compare products|Pick up to three|Copy comparison link|comparison link/i.test(
        source,
      ),
  );
  assert.deepEqual(hits, []);
});

test("the shared libs the compare stack read still exist", () => {
  for (const segments of [
    ["lib", "home-projects.ts"],
    ["lib", "portfolio-examples.ts"],
    ["lib", "try-shortlist-letter.ts"],
    ["lib", "try-link.ts"],
  ]) {
    assert.equal(
      existsSync(srcFile(...segments)),
      true,
      `${segments.join("/")} must survive the compare deletion`,
    );
  }
});

test("no test file imports the deleted compare modules", () => {
  const hits = offenders(suiteFiles(), (source) =>
    moduleSpecifiers(source).some((specifier) =>
      specifier.toLowerCase().includes("product-compare"),
    ),
  );
  assert.deepEqual(hits, []);
});
