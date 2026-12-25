"use client";

import { useEffect, useState } from "react";
import {
  clearStoredEvaluationRoom,
  EVALUATION_ROOM_CHANGE_EVENT,
  EVALUATION_ROOM_STORAGE_KEY,
  evaluationRoomResumeHref,
  parseEvaluationRoomPayload,
  persistEvaluationRoom,
  readStoredEvaluationRoom,
} from "@/lib/evaluation-room-store";

const DOOR_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-label uppercase tracking-[0.14em] text-foreground/75",
  "underline underline-offset-4",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/60",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function EvaluationRoomResume() {
  const [payload, setPayload] = useState<string | null>(null);

  useEffect(() => {
    const syncFromLocation = () => {
      const canonical = parseEvaluationRoomPayload(window.location.hash);
      if (canonical !== null) {
        persistEvaluationRoom(browserStorage(), canonical, (next) =>
          setPayload(next),
        );
        return;
      }
      setPayload(readStoredEvaluationRoom(browserStorage()));
    };
    const onChange = (event: Event) => {
      const detail: unknown = (event as CustomEvent<unknown>).detail;
      if (typeof detail === "string" || detail === null) {
        setPayload(parseEvaluationRoomPayload(detail));
        return;
      }
      setPayload(readStoredEvaluationRoom(browserStorage()));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== EVALUATION_ROOM_STORAGE_KEY) {
        return;
      }
      setPayload(readStoredEvaluationRoom(browserStorage()));
    };
    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener(EVALUATION_ROOM_CHANGE_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      window.removeEventListener(EVALUATION_ROOM_CHANGE_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  if (payload === null) return null;

  const href = evaluationRoomResumeHref(payload);
  if (href === null) return null;

  function handleClear() {
    clearStoredEvaluationRoom(browserStorage(), (next) => setPayload(next));
    setPayload(null);
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-6 px-3">
      <a href={href} className={DOOR_CLASS}>
        Resume evaluation room
      </a>
      <button type="button" onClick={handleClear} className={BUTTON_CLASS}>
        Clear
      </button>
    </div>
  );
}
