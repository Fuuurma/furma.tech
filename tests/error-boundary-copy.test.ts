import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  ERROR_PAGE_MESSAGE,
  errorDebugDetail,
} from "../src/lib/error-copy.ts";

const root = (path: string) =>
  fileURLToPath(new URL(`../${path}`, import.meta.url));

const read = (path: string) => readFileSync(root(path), "utf8");

test("ERROR_PAGE_MESSAGE is a fixed non-empty sentence without template placeholders", () => {
  assert.equal(typeof ERROR_PAGE_MESSAGE, "string");
  assert.ok(ERROR_PAGE_MESSAGE.trim().length > 0);
  assert.ok(!ERROR_PAGE_MESSAGE.includes("${"));
  assert.ok(!ERROR_PAGE_MESSAGE.includes("{{"));
});

test("errorDebugDetail returns null for empty input and includes message and stack when present", () => {
  assert.equal(errorDebugDetail(null), null);
  assert.equal(errorDebugDetail(undefined), null);
  assert.equal(errorDebugDetail({}), null);
  assert.equal(errorDebugDetail({ message: "", stack: "" }), null);

  const messageOnly = errorDebugDetail({ message: "boom" });
  assert.equal(typeof messageOnly, "string");
  assert.ok(messageOnly?.includes("boom"));

  const stackOnly = errorDebugDetail({ stack: "Error: boom\n  at x" });
  assert.equal(typeof stackOnly, "string");
  assert.ok(stackOnly?.includes("Error: boom"));

  const both = errorDebugDetail({ name: "TypeError", message: "boom", stack: "TypeError: boom\n  at x" });
  assert.equal(typeof both, "string");
  assert.ok(both?.includes("boom"));
  assert.ok(both?.includes("at x"));
});

test("ErrorBoundary uses the fixed message, gates debug details to development, and links to the projects", () => {
  const source = read("src/components/ui/ErrorBoundary.tsx");

  assert.match(
    source,
    /import\s*\{[^}]*ERROR_PAGE_MESSAGE[^}]*\}\s*from\s*"@\/lib\/error-copy"/,
  );

  const visibleParagraph = source.match(
    /<p className="plastic-paragraph[^"]*"[^>]*>([\s\S]*?)<\/p>/,
  );
  assert.ok(visibleParagraph, "visible paragraph must exist");
  assert.ok(!visibleParagraph[1].includes("error.message"));
  assert.ok(visibleParagraph[1].includes("ERROR_PAGE_MESSAGE"));

  assert.ok(source.includes("process.env.NODE_ENV === \"development\""));
  assert.match(source, /<details[\s\S]*Error details[\s\S]*<\/details>/);

  assert.match(source, /href="\/#projects"/);
  assert.match(source, />\s*See the projects\s*</);
});
