import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateTriailMarks } from "../src/lib/triail-grading.ts";

test("one right and one wrong answer separates without crowning a winner", () => {
  const verdict = evaluateTriailMarks("right", "wrong");
  assert.equal(verdict.state, "separating");
  assert.match(verdict.detail, /not a winner/);
});

test("matching marks do not separate", () => {
  assert.equal(evaluateTriailMarks("right", "right").state, "not-separating");
  assert.equal(evaluateTriailMarks("wrong", "wrong").state, "not-separating");
});

test("unsure stays honest and incomplete grading is incomplete", () => {
  const unsure = evaluateTriailMarks("unsure", "wrong");
  assert.equal(unsure.state, "not-separating");
  assert.match(unsure.detail, /unsure/i);
  assert.equal(evaluateTriailMarks(null, "wrong").state, "incomplete");
});
