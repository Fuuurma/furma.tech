import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { formatRenfePatternSummary } from "../src/lib/renfe-pattern-summary.ts";
import type {
  RenfePatternEvaluation,
  RenfeTimeParse,
} from "../src/lib/renfe-times-pattern.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const HONESTY =
  "Local arithmetic on pasted times only — no live feed, no service claim, nothing persisted.";

test("unknown summary reports counts, unknown verdict, and unknown delays", () => {
  const parsed: RenfeTimeParse = {
    pairs: [
      { scheduledMinutes: 480, observedMinutes: null },
      { scheduledMinutes: 540, observedMinutes: null },
    ],
    invalidCount: 0,
  };
  const result: RenfePatternEvaluation = {
    knownCount: 0,
    unknownCount: 2,
    medianDelayMinutes: null,
    worstDelayMinutes: null,
    overBudgetCount: 0,
    verdict: "unknown",
  };

  const summary = formatRenfePatternSummary(parsed, result, 15);

  assert.match(summary, /Delay budget: 15 min/);
  assert.match(summary, /Known lines: 0/);
  assert.match(summary, /Unknown lines: 2/);
  assert.doesNotMatch(summary, /Invalid lines left out/);
  assert.match(
    summary,
    /The pattern is unknown — no line has an observed time, so a 15-minute budget cannot be judged\./,
  );
  assert.match(summary, /Median delay: unknown/);
  assert.match(summary, /Worst delay: unknown/);
  assert.match(summary, new RegExp(HONESTY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("all-within summary reports the within-budget verdict and formatted delays", () => {
  const parsed: RenfeTimeParse = {
    pairs: [
      { scheduledMinutes: 480, observedMinutes: 490 },
      { scheduledMinutes: 500, observedMinutes: 512 },
    ],
    invalidCount: 0,
  };
  const result: RenfePatternEvaluation = {
    knownCount: 2,
    unknownCount: 0,
    medianDelayMinutes: 11,
    worstDelayMinutes: 12,
    overBudgetCount: 0,
    verdict: "all-within",
  };

  const summary = formatRenfePatternSummary(parsed, result, 15);

  assert.match(summary, /Delay budget: 15 min/);
  assert.match(summary, /Known lines: 2/);
  assert.match(summary, /Unknown lines: 0/);
  assert.match(
    summary,
    /Every observed line fits the 15-minute delay you can absorb\./,
  );
  assert.match(summary, /Median delay: 11 min late/);
  assert.match(summary, /Worst delay: 12 min late/);
  assert.match(summary, new RegExp(HONESTY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("all-over summary reports the over-budget verdict", () => {
  const parsed: RenfeTimeParse = {
    pairs: [
      { scheduledMinutes: 480, observedMinutes: 500 },
      { scheduledMinutes: 500, observedMinutes: 530 },
    ],
    invalidCount: 0,
  };
  const result: RenfePatternEvaluation = {
    knownCount: 2,
    unknownCount: 0,
    medianDelayMinutes: 25,
    worstDelayMinutes: 30,
    overBudgetCount: 2,
    verdict: "all-over",
  };

  const summary = formatRenfePatternSummary(parsed, result, 10);

  assert.match(
    summary,
    /Every observed line is over the 10-minute delay you can absorb\./,
  );
  assert.match(summary, /Median delay: 25 min late/);
  assert.match(summary, /Worst delay: 30 min late/);
});

test("mixed summary reports X of Y over budget and mentions unknown lines", () => {
  const parsed: RenfeTimeParse = {
    pairs: [
      { scheduledMinutes: 480, observedMinutes: 490 },
      { scheduledMinutes: 500, observedMinutes: 525 },
      { scheduledMinutes: 510, observedMinutes: null },
      { scheduledMinutes: 520, observedMinutes: 540 },
    ],
    invalidCount: 0,
  };
  const result: RenfePatternEvaluation = {
    knownCount: 3,
    unknownCount: 1,
    medianDelayMinutes: 20,
    worstDelayMinutes: 25,
    overBudgetCount: 2,
    verdict: "some-over",
  };

  const summary = formatRenfePatternSummary(parsed, result, 15);

  assert.match(
    summary,
    /2 of 3 observed lines are over the 15-minute delay you can absorb\. 1 line has no observed time\./,
  );
  assert.match(summary, /Known lines: 3/);
  assert.match(summary, /Unknown lines: 1/);
});

test("early-train summary formats negative delays as early", () => {
  const parsed: RenfeTimeParse = {
    pairs: [
      { scheduledMinutes: 540, observedMinutes: 530 },
      { scheduledMinutes: 600, observedMinutes: 594 },
    ],
    invalidCount: 0,
  };
  const result: RenfePatternEvaluation = {
    knownCount: 2,
    unknownCount: 0,
    medianDelayMinutes: -8,
    worstDelayMinutes: -6,
    overBudgetCount: 0,
    verdict: "all-within",
  };

  const summary = formatRenfePatternSummary(parsed, result, 0);

  assert.match(summary, /Delay budget: 0 min/);
  assert.match(summary, /Median delay: 8 min early/);
  assert.match(summary, /Worst delay: 6 min early/);
  assert.match(
    summary,
    /Every observed line fits the 0-minute delay you can absorb\./,
  );
});

test("invalid-line-present summary includes the invalid line count", () => {
  const parsed: RenfeTimeParse = {
    pairs: [{ scheduledMinutes: 480, observedMinutes: 492 }],
    invalidCount: 2,
  };
  const result: RenfePatternEvaluation = {
    knownCount: 1,
    unknownCount: 0,
    medianDelayMinutes: 12,
    worstDelayMinutes: 12,
    overBudgetCount: 0,
    verdict: "all-within",
  };

  const summary = formatRenfePatternSummary(parsed, result, 15);

  assert.match(summary, /Invalid lines left out: 2/);
});

test("exact-budget summary treats a delay equal to the budget as within", () => {
  const parsed: RenfeTimeParse = {
    pairs: [{ scheduledMinutes: 480, observedMinutes: 495 }],
    invalidCount: 0,
  };
  const result: RenfePatternEvaluation = {
    knownCount: 1,
    unknownCount: 0,
    medianDelayMinutes: 15,
    worstDelayMinutes: 15,
    overBudgetCount: 0,
    verdict: "all-within",
  };

  const summary = formatRenfePatternSummary(parsed, result, 15);

  assert.match(
    summary,
    /Every observed line fits the 15-minute delay you can absorb\./,
  );
  assert.match(summary, /Median delay: 15 min late/);
  assert.match(summary, /Worst delay: 15 min late/);
  assert.doesNotMatch(summary, /over the 15-minute delay you can absorb\./);
});

const component = read("../src/components/portfolio/RenfeTimesPattern.tsx");

test("RenfeTimesPattern wires the copy summary button and clipboard handling", () => {
  assert.match(component, /from "@\/lib\/renfe-pattern-summary"/);
  assert.match(component, /formatRenfePatternSummary\(/);
  assert.match(component, /Copy summary/);
  assert.match(component, /navigator\.clipboard/);
  assert.match(component, /writeText/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /min-h-\[44px\]/);
});

test("RenfeTimesPattern keeps the honesty disclaimer and single analytics event", () => {
  assert.match(
    component,
    /Local arithmetic on your pasted times only — no live feed, no service claim, nothing persisted\./,
  );
  const trackCalls = component.match(/trackEvent\("byo_times_checked"/g) ?? [];
  assert.equal(trackCalls.length, 1);
});
