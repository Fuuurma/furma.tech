import {
  encodeEvaluationRoom,
  type EvaluationRoomInput,
} from "./evaluation-room";
import { MIN_DELAY_BUDGET_MINUTES } from "./renfe-delay-budget";
import {
  isCircuitComplete,
  normalizeCircuitProgress,
} from "./showcase-circuit";

export function buildShowcaseRoomLink(
  openedIds: readonly string[],
  need: string,
): string | null {
  if (!isCircuitComplete(openedIds)) return null;
  const input: EvaluationRoomInput = {
    need,
    productIds: normalizeCircuitProgress(openedIds),
    renfe: { from: "", to: "", budgetMinutes: MIN_DELAY_BUDGET_MINUTES },
    pond: { title: "", day: "today" },
    qart: { label: "", version: 1 },
    gambitNote: "",
    bloxs: { piece: "", verdict: "gaps" },
    ttt: { outcome: null, moveCount: 0 },
  };
  return encodeEvaluationRoom(input);
}
