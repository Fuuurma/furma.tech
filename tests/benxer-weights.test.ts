import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BENXER_MODELS,
  BENXER_START_WEIGHTS,
  rankBenxerModels,
} from "../src/lib/benxer-weights.ts";

const order = (weights: Parameters<typeof rankBenxerModels>[0]) =>
  rankBenxerModels(weights).map((model) => model.id);

test("each area alone puts a different model first", () => {
  assert.equal(order({ coding: 1, reasoning: 0, cost: 0 })[0], "a");
  assert.equal(order({ coding: 0, reasoning: 1, cost: 0 })[0], "b");
  assert.equal(order({ coding: 0, reasoning: 0, cost: 1 })[0], "c");
});

test("the score is the weighted average and ignores the scale of the weights", () => {
  const [first] = rankBenxerModels(BENXER_START_WEIGHTS);
  assert.equal(first?.id, "a");
  assert.equal(first?.score, 78);
  assert.deepEqual(
    rankBenxerModels({ coding: 1, reasoning: 1, cost: 0 }),
    rankBenxerModels({ coding: 4, reasoning: 4, cost: 0 }),
  );
});

test("no weight gives no ranking instead of a made-up one", () => {
  assert.deepEqual(rankBenxerModels({ coding: 0, reasoning: 0, cost: 0 }), []);
});

test("the example names no real model", () => {
  for (const model of BENXER_MODELS) assert.match(model.name, /^Model [A-C]$/);
});
