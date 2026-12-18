import type { RouteStopEvaluation } from "./renfe-measurement";

export const DELAY_BUDGET_MIN_MINUTES = 0;
export const DELAY_BUDGET_MAX_MINUTES = 60;
export const DEFAULT_DELAY_BUDGET_MINUTES = 15;

export type DelayBudgetVerdict =
  | {
      readonly verdict: "holds";
      readonly budgetMinutes: number;
    }
  | {
      readonly verdict: "broken";
      readonly budgetMinutes: number;
      readonly stopId: string;
      readonly stopName: string;
      readonly delayMinutes: number;
      readonly overageMinutes: number;
    }
  | {
      readonly verdict: "unknown";
      readonly budgetMinutes: number;
      readonly stopId: string;
      readonly stopName: string;
    };

export function normalizeDelayBudget(budgetMinutes: number): number {
  if (typeof budgetMinutes !== "number" || !Number.isFinite(budgetMinutes)) {
    return DEFAULT_DELAY_BUDGET_MINUTES;
  }
  const rounded = Math.round(budgetMinutes);
  return Math.min(
    DELAY_BUDGET_MAX_MINUTES,
    Math.max(DELAY_BUDGET_MIN_MINUTES, rounded),
  );
}

export function evaluateDelayBudget(
  evaluations: readonly RouteStopEvaluation[],
  budgetMinutes: number,
): DelayBudgetVerdict {
  const budget = normalizeDelayBudget(budgetMinutes);
  for (const stop of evaluations) {
    const delay = stop.propagatedDelayMinutes;
    if (
      stop.basis === "unknown" ||
      delay === null ||
      !Number.isFinite(delay)
    ) {
      return {
        verdict: "unknown",
        budgetMinutes: budget,
        stopId: stop.stopId,
        stopName: stop.name,
      };
    }
    if (delay > budget) {
      return {
        verdict: "broken",
        budgetMinutes: budget,
        stopId: stop.stopId,
        stopName: stop.name,
        delayMinutes: delay,
        overageMinutes: delay - budget,
      };
    }
  }
  return { verdict: "holds", budgetMinutes: budget };
}

export function delayBudgetStatement(result: DelayBudgetVerdict): string {
  if (result.verdict === "holds") {
    return `With a ${result.budgetMinutes}-minute delay budget, the route holds: every stop is within ${result.budgetMinutes} minutes of delay.`;
  }
  if (result.verdict === "broken") {
    return `With a ${result.budgetMinutes}-minute delay budget, the route breaks at ${result.stopName}: ${result.delayMinutes} minutes of delay is ${result.overageMinutes} minutes over budget.`;
  }
  return `With a ${result.budgetMinutes}-minute delay budget, the budget cannot be judged at ${result.stopName}: the delay there is unknown.`;
}
