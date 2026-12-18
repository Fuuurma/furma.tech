import type { RouteStopEvaluation } from "./renfe-measurement";

export const MIN_DELAY_BUDGET_MINUTES = 0;
export const MAX_DELAY_BUDGET_MINUTES = 60;
export const DEFAULT_DELAY_BUDGET_MINUTES = 15;

export type DelayBudgetVerdict =
  | {
      readonly kind: "holds";
      readonly budgetMinutes: number;
      readonly statement: string;
    }
  | {
      readonly kind: "breaks";
      readonly budgetMinutes: number;
      readonly stopId: string;
      readonly stopName: string;
      readonly delayMinutes: number;
      readonly overageMinutes: number;
      readonly statement: string;
    }
  | {
      readonly kind: "unknown";
      readonly budgetMinutes: number;
      readonly stopId: string;
      readonly stopName: string;
      readonly reason: string;
      readonly statement: string;
    };

export function clampDelayBudgetMinutes(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_DELAY_BUDGET_MINUTES;
  return Math.min(
    MAX_DELAY_BUDGET_MINUTES,
    Math.max(MIN_DELAY_BUDGET_MINUTES, Math.round(value)),
  );
}

export function evaluateDelayBudget(
  evaluations: readonly RouteStopEvaluation[],
  budgetMinutes: number,
): DelayBudgetVerdict {
  const budget = clampDelayBudgetMinutes(budgetMinutes);
  let firstUnknown: RouteStopEvaluation | null = null;
  for (const stop of evaluations) {
    const delay = stop.propagatedDelayMinutes;
    if (stop.basis === "observed" && delay !== null) {
      if (delay > budget) {
        const overage = delay - budget;
        return {
          kind: "breaks",
          budgetMinutes: budget,
          stopId: stop.stopId,
          stopName: stop.name,
          delayMinutes: delay,
          overageMinutes: overage,
          statement: `First over budget at ${stop.name}: observed delay ${delay} minutes against a ${budget}-minute budget (${overage} minutes over).`,
        };
      }
      continue;
    }
    if (firstUnknown === null) firstUnknown = stop;
  }
  if (firstUnknown !== null) {
    const reason = firstUnknown.arrival.reason ?? firstUnknown.statement;
    return {
      kind: "unknown",
      budgetMinutes: budget,
      stopId: firstUnknown.stopId,
      stopName: firstUnknown.name,
      reason,
      statement: `A ${budget}-minute budget cannot be judged at ${firstUnknown.name}. ${reason}`,
    };
  }
  return {
    kind: "holds",
    budgetMinutes: budget,
    statement:
      evaluations.length === 0
        ? `No stops to check — the ${budget}-minute budget is never tested.`
        : `All ${evaluations.length} stops stay within the ${budget}-minute budget — the route holds.`,
  };
}
