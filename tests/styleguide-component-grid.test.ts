/**
 * An empty array is truthy and `0 &&` renders a literal "0", so a metadata label has
 * to be gated on a comparison with the array's length.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = join(ROOT, "src/app/styleguide/page.tsx");

test("component grid gates every joined label on array length", () => {
  const lines = readFileSync(PAGE, "utf8").split("\n");
  const gated: number[] = [];
  lines.forEach((line, i) => {
    if (!line.includes('.join(", ")')) return;
    gated.push(i + 1);
    const cond = line.match(/\{\s*(.+?)\s*&&/)?.[1] ?? "";
    assert.ok(
      cond.includes("length"),
      `styleguide/page.tsx:${i + 1} renders a joined label without a length gate: ${line.trim()}`,
    );
  });
  assert.ok(gated.length >= 15, `expected the component grid's label rows, found ${gated.length}`);
});
