import type { ArrivalKind } from "./renfe-measurement";

export interface RenfeTimePair {
  readonly scheduledMinutes: number;
  readonly observedMinutes: number | null;
}

export interface RenfeTimeParse {
  readonly pairs: readonly RenfeTimePair[];
  readonly invalidCount: number;
}

export type RenfePatternVerdict =
  | "all-within"
  | "some-over"
  | "all-over"
  | "unknown";

export interface RenfePatternEvaluation {
  readonly knownCount: number;
  readonly unknownCount: number;
  readonly medianDelayMinutes: number | null;
  readonly worstDelayMinutes: number | null;
  readonly overBudgetCount: number;
  readonly verdict: RenfePatternVerdict;
}

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
const SEPARATORS = /[\s,;]+/;
const UNKNOWN_MARKERS = new Set(["-", "—"]);

function clockMinutes(value: string): number | null {
  const match = CLOCK.exec(value);
  if (match === null) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function parseRenfeTimeLines(text: string): RenfeTimeParse {
  const pairs: RenfeTimePair[] = [];
  let invalidCount = 0;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") continue;
    const tokens = line.split(SEPARATORS).filter((token) => token !== "");
    if (tokens.length !== 2) {
      invalidCount += 1;
      continue;
    }
    const scheduledMinutes = clockMinutes(tokens[0]);
    if (scheduledMinutes === null) {
      invalidCount += 1;
      continue;
    }
    if (UNKNOWN_MARKERS.has(tokens[1])) {
      pairs.push({ scheduledMinutes, observedMinutes: null });
      continue;
    }
    const observedMinutes = clockMinutes(tokens[1]);
    if (observedMinutes === null) {
      invalidCount += 1;
      continue;
    }
    pairs.push({ scheduledMinutes, observedMinutes });
  }
  return { pairs, invalidCount };
}

export function classifyDelay(delayMinutes: number): ArrivalKind {
  if (delayMinutes === 0) return "on-time";
  return delayMinutes < 0 ? "early" : "late";
}

export function evaluateRenfePattern(
  pairs: readonly RenfeTimePair[],
  budgetMinutes: number,
): RenfePatternEvaluation {
  const delays: number[] = [];
  let unknownCount = 0;
  for (const pair of pairs) {
    if (pair.observedMinutes === null) {
      unknownCount += 1;
      continue;
    }
    delays.push(pair.observedMinutes - pair.scheduledMinutes);
  }
  const knownCount = delays.length;
  const sorted = [...delays].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const medianDelayMinutes =
    sorted.length === 0
      ? null
      : sorted.length % 2 === 1
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2;
  const worstDelayMinutes = sorted.length === 0 ? null : sorted[sorted.length - 1];
  const overBudgetCount = delays.filter((delay) => delay > budgetMinutes).length;
  const verdict: RenfePatternVerdict =
    knownCount === 0
      ? "unknown"
      : overBudgetCount === 0
        ? "all-within"
        : overBudgetCount === knownCount
          ? "all-over"
          : "some-over";
  return {
    knownCount,
    unknownCount,
    medianDelayMinutes,
    worstDelayMinutes,
    overBudgetCount,
    verdict,
  };
}
