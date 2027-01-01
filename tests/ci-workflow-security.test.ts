import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../.github/workflows/ci.yml", import.meta.url),
  "utf8",
);

const PINNED_USES = /^[ \t]*- uses: \S+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/;

test("ci workflow pins every third-party action to a commit SHA", () => {
  const usesLines = workflow.match(/^[ \t]*- uses: \S+[^\n]*$/gm) ?? [];
  assert.ok(usesLines.length > 0);
  for (const line of usesLines) {
    assert.match(line, PINNED_USES);
  }
  for (const action of [
    "actions/checkout",
    "pnpm/action-setup",
    "actions/setup-node",
  ]) {
    assert.ok(
      usesLines.some((line) => line.includes(`uses: ${action}@`)),
      action,
    );
  }
});

test("ci workflow declares a top-level read-only token scope", () => {
  assert.match(workflow, /^permissions:\n  contents: read\n/m);
});

test("ci workflow checkout does not persist credentials", () => {
  assert.match(
    workflow,
    /^      - uses: actions\/checkout@[0-9a-f]{40} # v\d+\.\d+\.\d+\n        with:\n          persist-credentials: false\n/m,
  );
});

test("ci workflow keeps the gate steps intact", () => {
  const pinned = (action: string) =>
    new RegExp(
      `^      - uses: ${action}@[0-9a-f]{40} # v\\d+\\.\\d+\\.\\d+$`,
      "m",
    );
  const required: (string | RegExp)[] = [
    pinned("actions/checkout"),
    pinned("pnpm/action-setup"),
    pinned("actions/setup-node"),
    "      - run: pnpm install --frozen-lockfile",
    "      - run: pnpm lint",
    "      - run: npx tsc --noEmit",
    "      - run: pnpm test",
    "      - run: pnpm build",
    "      - name: smoke",
    "node scripts/smoke.mjs",
  ];
  for (const needle of required) {
    if (typeof needle === "string") {
      assert.ok(workflow.includes(needle), needle);
    } else {
      assert.match(workflow, needle, String(needle));
    }
  }
});
