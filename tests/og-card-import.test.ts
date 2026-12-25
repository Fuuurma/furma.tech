import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = new URL("../src/lib/og-card.ts", import.meta.url);

test("og-card imports home-projects without a .ts extension", () => {
  const source = readFileSync(SRC, "utf8");
  assert.doesNotMatch(
    source,
    /from\s+["']\.\/home-projects\.ts["']/,
    "src/lib/og-card.ts must not use a .ts import specifier for home-projects",
  );
});
