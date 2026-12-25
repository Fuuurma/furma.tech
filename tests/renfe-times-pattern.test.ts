import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  delayText,
  evaluateRenfePattern,
  parseRenfeTimeLines,
  verdictSentence,
  type RenfeTimePair,
} from "../src/lib/renfe-times-pattern.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function pair(
  scheduledMinutes: number,
  observedMinutes: number | null,
): RenfeTimePair {
  return { scheduledMinutes, observedMinutes };
}

test("parse accepts space, comma, semicolon and tab separators", () => {
  const parsed = parseRenfeTimeLines(
    ["08:00 08:12", "08:10,08:20", "08:20;08:30", "08:30\t08:40"].join("\n"),
  );
  assert.equal(parsed.invalidCount, 0);
  assert.deepEqual(parsed.pairs, [
    { scheduledMinutes: 480, observedMinutes: 492 },
    { scheduledMinutes: 490, observedMinutes: 500 },
    { scheduledMinutes: 500, observedMinutes: 510 },
    { scheduledMinutes: 510, observedMinutes: 520 },
  ]);
});

test("parse tolerates repeated mixed separators, padding and CRLF endings", () => {
  const parsed = parseRenfeTimeLines(
    "  08:00 ,\t 08:12  \r\n\t08:10;  08:20\r\n",
  );
  assert.equal(parsed.invalidCount, 0);
  assert.deepEqual(parsed.pairs, [
    { scheduledMinutes: 480, observedMinutes: 492 },
    { scheduledMinutes: 490, observedMinutes: 500 },
  ]);
});

test("parse treats dash and em dash observed as unknown but keeps the line", () => {
  const parsed = parseRenfeTimeLines("08:00 -\n08:10 —\n08:20 08:27");
  assert.equal(parsed.invalidCount, 0);
  assert.deepEqual(parsed.pairs, [
    { scheduledMinutes: 480, observedMinutes: null },
    { scheduledMinutes: 490, observedMinutes: null },
    { scheduledMinutes: 500, observedMinutes: 507 },
  ]);
});

test("parse counts unparseable non-empty lines instead of guessing", () => {
  const parsed = parseRenfeTimeLines(
    [
      "08:00 08:12",
      "",
      "   ",
      "8:00 08:12",
      "24:00 08:12",
      "08:00 08:61",
      "08:00",
      "08:00 08:12 extra",
      "nonsense",
      "08:00 -",
    ].join("\n"),
  );
  assert.equal(parsed.invalidCount, 6);
  assert.deepEqual(parsed.pairs, [
    { scheduledMinutes: 480, observedMinutes: 492 },
    { scheduledMinutes: 480, observedMinutes: null },
  ]);
});

test("parse never accepts the unknown marker as the scheduled time", () => {
  const parsed = parseRenfeTimeLines("-\n- 08:12\n— 08:12");
  assert.equal(parsed.invalidCount, 3);
  assert.deepEqual(parsed.pairs, []);
});

test("parse of empty input returns no pairs and no invalid lines", () => {
  assert.deepEqual(parseRenfeTimeLines(""), { pairs: [], invalidCount: 0 });
  assert.deepEqual(parseRenfeTimeLines("\n \n\t\n"), {
    pairs: [],
    invalidCount: 0,
  });
});

test("evaluate counts known and unknown lines and takes the median and worst of the known delays", () => {
  const result = evaluateRenfePattern(
    [pair(480, 490), pair(500, 525), pair(510, null), pair(520, 540)],
    15,
  );
  assert.equal(result.knownCount, 3);
  assert.equal(result.unknownCount, 1);
  assert.equal(result.medianDelayMinutes, 20);
  assert.equal(result.worstDelayMinutes, 25);
  assert.equal(result.overBudgetCount, 2);
  assert.equal(result.verdict, "some-over");
});

test("an even count median averages the two middle delays without rounding", () => {
  const result = evaluateRenfePattern([pair(0, 10), pair(0, 15)], 15);
  assert.equal(result.medianDelayMinutes, 12.5);
  assert.equal(result.worstDelayMinutes, 15);
  assert.equal(result.overBudgetCount, 0);
  assert.equal(result.verdict, "all-within");
});

test("early trains keep negative delays and count as within budget", () => {
  const result = evaluateRenfePattern([pair(540, 530), pair(600, 594)], 0);
  assert.equal(result.medianDelayMinutes, -8);
  assert.equal(result.worstDelayMinutes, -6);
  assert.equal(result.overBudgetCount, 0);
  assert.equal(result.verdict, "all-within");
});

test("a delay exactly at the budget stays within, one minute over breaks it", () => {
  const even = evaluateRenfePattern([pair(480, 495)], 15);
  assert.equal(even.overBudgetCount, 0);
  assert.equal(even.verdict, "all-within");

  const over = evaluateRenfePattern([pair(480, 496)], 15);
  assert.equal(over.overBudgetCount, 1);
  assert.equal(over.verdict, "all-over");
});

test("every known line over budget is all-over", () => {
  const result = evaluateRenfePattern([pair(480, 500), pair(500, 530)], 10);
  assert.equal(result.knownCount, 2);
  assert.equal(result.overBudgetCount, 2);
  assert.equal(result.medianDelayMinutes, 25);
  assert.equal(result.worstDelayMinutes, 30);
  assert.equal(result.verdict, "all-over");
});

test("no known pairs yields the unknown verdict with no invented median or worst", () => {
  for (const pairs of [[], [pair(480, null), pair(500, null)]]) {
    const result = evaluateRenfePattern(pairs, 15);
    assert.equal(result.knownCount, 0);
    assert.equal(result.unknownCount, pairs.length);
    assert.equal(result.medianDelayMinutes, null);
    assert.equal(result.worstDelayMinutes, null);
    assert.equal(result.overBudgetCount, 0);
    assert.equal(result.verdict, "unknown");
  }
});

test("delayText and verdictSentence format the shared pattern verdict", () => {
  assert.equal(delayText(0), "on time (0 min)");
  assert.equal(delayText(-8), "8 min early");
  assert.equal(delayText(25), "25 min late");

  const result = evaluateRenfePattern(
    [pair(480, 490), pair(500, 525), pair(510, null), pair(520, 540)],
    15,
  );
  assert.equal(
    verdictSentence(result, 15),
    "2 of 3 observed lines are over the 15-minute delay you can absorb. 1 line has no observed time.",
  );
});

const component = read("../src/components/portfolio/RenfeTimesPattern.tsx");
const page = read("../src/app/portfolio/putarenfe/page.tsx");

test("the component uses the pure module and tracks the pattern verdict", () => {
  assert.match(component, /"use client"/);
  assert.match(component, /from "@\/lib\/renfe-times-pattern"/);
  assert.match(component, /parseRenfeTimeLines\(/);
  assert.match(component, /evaluateRenfePattern\(/);
  assert.match(
    component,
    /trackEvent\("byo_times_checked", \{ product: "putarenfe", kind: "pattern", verdict \}\)/,
  );
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /<textarea/);
  assert.match(component, /placeholder=/);
  assert.match(component, /type="number"/);
  assert.match(component, /defaultValue=\{15\}|useState\(15\)|useState\("15"\)/);
});

test("the component states its honest limits", () => {
  assert.match(component, /your pasted times only/i);
  assert.match(component, /no live feed/i);
  assert.match(component, /no service claim/i);
  assert.match(component, /nothing persisted/i);
});

test("the case page mounts the pattern check after the own-times check", () => {
  assert.match(
    page,
    /import \{ RenfeTimesPattern \} from "@\/components\/portfolio\/RenfeTimesPattern";/,
  );
  assert.equal(page.match(/<RenfeTimesPattern \/>/g)?.length, 1);
  const ownTimesIndex = page.indexOf("<RenfeOwnTimes />");
  const patternIndex = page.indexOf("<RenfeTimesPattern />");
  const continuationIndex = page.indexOf("<PortfolioExampleContinuation");
  assert.notEqual(ownTimesIndex, -1);
  assert.notEqual(patternIndex, -1);
  assert.ok(
    ownTimesIndex < patternIndex && patternIndex < continuationIndex,
    "RenfeTimesPattern must render immediately after RenfeOwnTimes",
  );
});
