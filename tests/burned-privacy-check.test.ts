import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BURNED_USAGE_ROWS,
  buildBurnedPayload,
  formatBurnedPayload,
} from "../src/lib/burned-privacy-check.ts";

test("the Burned payload aggregates without private fields", () => {
  const payload = buildBurnedPayload(BURNED_USAGE_ROWS);
  assert.equal(payload.totals.inputTokens, 54400);
  assert.equal(payload.totals.outputTokens, 13200);
  assert.equal(payload.totals.costUsd, 5);
  assert.equal(payload.byHarness.length, 3);
  const serialized = formatBurnedPayload(payload);
  const keys = serialized.match(/"([^"]+)":/g) ?? [];
  for (const forbidden of ["promptText", "prompt", "repoPath", "repository", "apiKey"]) {
    assert.ok(!keys.includes(`"${forbidden}":`), serialized);
  }
  for (const excluded of payload.excluded) {
    assert.ok(serialized.includes(excluded));
  }
});

test("an empty selection is an empty aggregate, not an invented zero row", () => {
  const payload = buildBurnedPayload([]);
  assert.deepEqual(payload.totals, { inputTokens: 0, outputTokens: 0, costUsd: 0 });
  assert.deepEqual(payload.byHarness, []);
});
