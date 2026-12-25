import {
  decodeEvaluationRoom,
  EVALUATION_ROOM_HASH_PREFIX,
} from "./evaluation-room";

export const EVALUATION_ROOM_STORAGE_KEY = "furma-evaluation-room";
export const EVALUATION_ROOM_CHANGE_EVENT = "furma:evaluation-room-change";

type EvaluationRoomChangeHandler = (payload: string | null) => void;

export function parseEvaluationRoomPayload(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const hashAt = raw.indexOf("#");
  if (hashAt < 0) return null;
  const fragment = raw.slice(hashAt);
  if (!fragment.startsWith(EVALUATION_ROOM_HASH_PREFIX)) return null;
  if (decodeEvaluationRoom(fragment) === null) return null;
  return fragment;
}

export function readStoredEvaluationRoom(
  storage: Pick<Storage, "getItem"> | null | undefined,
): string | null {
  if (!storage) return null;
  try {
    return parseEvaluationRoomPayload(
      storage.getItem(EVALUATION_ROOM_STORAGE_KEY),
    );
  } catch {
    return null;
  }
}

export function persistEvaluationRoom(
  storage: Pick<Storage, "setItem"> | null | undefined,
  rawPayload: unknown,
  onChange?: EvaluationRoomChangeHandler,
): string | null {
  const canonical = parseEvaluationRoomPayload(rawPayload);
  if (canonical === null) return null;
  if (storage) {
    try {
      storage.setItem(EVALUATION_ROOM_STORAGE_KEY, canonical);
    } catch {
    }
  }
  if (onChange) onChange(canonical);
  return canonical;
}

export function clearStoredEvaluationRoom(
  storage: Pick<Storage, "removeItem"> | null | undefined,
  onChange?: EvaluationRoomChangeHandler,
): void {
  if (storage) {
    try {
      storage.removeItem(EVALUATION_ROOM_STORAGE_KEY);
    } catch {
    }
  }
  if (onChange) onChange(null);
}

export function evaluationRoomResumeHref(payload: string): string | null {
  const canonical = parseEvaluationRoomPayload(payload);
  if (canonical === null) return null;
  return `/portfolio${canonical}`;
}
