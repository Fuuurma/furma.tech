import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const TESTS_DIR = fileURLToPath(new URL(".", import.meta.url));

test("no test file outside the harness defines an inline registerHooks shim", () => {
  const needle = ["registerHooks", "("].join("");
  const offenders = readdirSync(TESTS_DIR)
    .filter((name) => name.endsWith(".test.ts") && name !== "harness.ts")
    .filter((name) => {
      const source = readFileSync(join(TESTS_DIR, name), "utf8");
      return source.includes(needle);
    })
    .sort();

  assert.deepEqual(offenders, []);
});
