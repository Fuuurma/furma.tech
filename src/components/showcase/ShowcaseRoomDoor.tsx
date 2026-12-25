"use client";

import { useEffect, useRef, useState } from "react";
import {
  SHOWCASE_CIRCUIT_STEPS,
  normalizeCircuitProgress,
} from "@/lib/showcase-circuit";
import { buildShowcaseRoomLink } from "@/lib/showcase-room-bridge";
import {
  createTryLinkCopyHandoff,
  type TryLinkClipboard,
} from "@/lib/try-link";

const COPY_TIMEOUT_MS = 4000;

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/75",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const FIELD_CLASS = [
  "min-h-[44px] min-w-0 border border-foreground/25 bg-transparent px-3 py-2",
  "font-mono text-small text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function browserClipboard(): TryLinkClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

interface ShowcaseRoomDoorProps {
  readonly opened: readonly string[];
}

interface CopyOutcome {
  readonly fragment: string;
  readonly state: "copied" | "manual";
  readonly link: string;
}

export function ShowcaseRoomDoor({ opened }: ShowcaseRoomDoorProps) {
  const fragment = buildShowcaseRoomLink(opened, "");
  const [handoff] = useState(() => createTryLinkCopyHandoff(browserClipboard));
  const [copyOutcome, setCopyOutcome] = useState<CopyOutcome | null>(null);
  const [pendingFragment, setPendingFragment] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      handoff.invalidate();
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [handoff]);

  const outcome =
    copyOutcome !== null && copyOutcome.fragment === fragment
      ? copyOutcome
      : null;
  const copyState = outcome?.state ?? "idle";
  const copyPending = fragment !== null && pendingFragment === fragment;

  function handleCopy() {
    if (fragment === null || typeof window === "undefined") return;
    const absolute = `${window.location.origin}/portfolio${fragment}`;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const started = handoff.copy(absolute, (result) => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setPendingFragment(null);
      setCopyOutcome({
        fragment,
        state: result.kind === "copied" ? "copied" : "manual",
        link: absolute,
      });
    });
    if (started) {
      setPendingFragment(fragment);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        handoff.invalidate();
        setPendingFragment(null);
        setCopyOutcome({ fragment, state: "manual", link: absolute });
      }, COPY_TIMEOUT_MS);
    }
  }

  if (fragment === null) return null;

  const stepNameById = new Map(
    SHOWCASE_CIRCUIT_STEPS.map((step) => [step.id, step.name]),
  );
  const names = normalizeCircuitProgress(opened).map(
    (id) => stepNameById.get(id) ?? id,
  );
  const nameLine =
    names.length <= 1
      ? (names[0] ?? "")
      : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

  return (
    <div className="mt-4 border-t border-foreground/10 pt-4">
      <p className="m-0 font-mono text-small leading-relaxed text-foreground/75">
        {nameLine} — copy one link to reopen all six as a room on the
        portfolio.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {copyState === "copied" && "Room link copied."}
          {copyState === "manual" &&
            "Copy did not finish. Select the link below."}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          disabled={copyPending}
          className={BUTTON_CLASS}
        >
          {copyPending ? "Copying…" : "Copy room link"}
        </button>
      </div>
      {outcome !== null && outcome.state === "manual" ? (
        <input
          readOnly
          value={outcome.link}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Copy the room link from here"
          className={`${FIELD_CLASS} mt-3 w-full`}
        />
      ) : null}
    </div>
  );
}
