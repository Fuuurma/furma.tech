import {
  encodeEvaluationRoom,
  type EvaluationRoom,
} from "./evaluation-room";
import { HOME_PROJECTS } from "./home-projects";

export interface ForkEvaluationRoomEdits {
  readonly need?: string;
  readonly productIds?: readonly string[];
  readonly renfeFrom?: string;
  readonly renfeTo?: string;
  readonly budgetMinutes?: number;
}

const HOME_IDS: ReadonlySet<string> = new Set(
  HOME_PROJECTS.map((project) => project.id),
);

export function forkEvaluationRoom(
  room: EvaluationRoom,
  edits: ForkEvaluationRoomEdits,
): string | null {
  try {
    if (typeof room !== "object" || room === null) return null;
    const change: ForkEvaluationRoomEdits =
      typeof edits === "object" && edits !== null ? edits : {};
    const productIds =
      change.productIds !== undefined ? change.productIds : room.productIds;
    if (!Array.isArray(productIds) || productIds.length === 0) return null;
    for (const id of productIds) {
      if (typeof id !== "string" || !HOME_IDS.has(id)) return null;
    }
    const renfe = room.renfe;
    if (typeof renfe !== "object" || renfe === null) return null;
    return encodeEvaluationRoom({
      ...room,
      need: change.need !== undefined ? change.need : room.need,
      productIds,
      renfe: {
        from: change.renfeFrom !== undefined ? change.renfeFrom : renfe.from,
        to: change.renfeTo !== undefined ? change.renfeTo : renfe.to,
        budgetMinutes:
          change.budgetMinutes !== undefined
            ? change.budgetMinutes
            : renfe.budgetMinutes,
      },
    });
  } catch {
    return null;
  }
}
