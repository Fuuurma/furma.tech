import {
  isCircuitComplete,
  normalizeCircuitProgress,
} from "./showcase-circuit";
import { encodeEvaluationRoom } from "./evaluation-room";
import { MIN_DELAY_BUDGET_MINUTES } from "./renfe-delay-budget";

export function buildShowcaseRoomLink(
  openedIds: readonly string[],
  need: string,
): string | null {
  if (!isCircuitComplete(openedIds)) return null;
  const productIds = normalizeCircuitProgress(openedIds);
  return encodeEvaluationRoom({
    need,
    productIds,
    renfe: { from: "", to: "", budgetMinutes: MIN_DELAY_BUDGET_MINUTES },
    pond: { title: "", day: "today" },
    qart: { label: "", version: 1 },
    gambitNote: "",
    bloxs: { piece: "", verdict: "gaps" },
    ttt: { outcome: null, moveCount: 0 },
  });
}
