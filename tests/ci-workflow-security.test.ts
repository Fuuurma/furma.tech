import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../.github/workflows/ci.yml", import.meta.url),
  "utf8",
);

test("ci workflow declares a top-level read-only token scope", () => {
  assert.match(workflow, /^permissions:\n  contents: read\n/m);
});

test("ci workflow checkout does not persist credentials", () => {
  assert.match(
    workflow,
    /^      - uses: actions\/checkout@v4\n        with:\n          persist-credentials: false\n/m,
  );
});

test("ci workflow keeps the gate steps intact", () => {
  const required = [
    "      - uses: actions/checkout@v4",
    "      - uses: pnpm/action-setup@v4",
    "      - uses: actions/setup-node@v4",
    "      - run: pnpm install --frozen-lockfile",
    "      - run: pnpm lint",
    "      - run: npx tsc --noEmit",
    "      - run: pnpm test",
    "      - run: pnpm build",
    "      - name: smoke",
    "node scripts/smoke.mjs",
  ];
  for (const needle of required) {
    assert.ok(workflow.includes(needle), needle);
  }
});
