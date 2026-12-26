"use client";

import { useEffect, useState } from "react";
import { buildShowcaseRoomLink } from "@/lib/showcase-room-bridge";
import { SHOWCASE_CIRCUIT_STEPS } from "@/lib/showcase-circuit";
import {
  createTryLinkCopyHandoff,
  type TryLinkClipboard,
} from "@/lib/try-link";

type CopyState = "idle" | "copied" | "manual";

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

const PRODUCT_NAMES = SHOWCASE_CIRCUIT_STEPS.map((step) => step.name).join(
  ", ",
);

export function ShowcaseRoomDoor({
  openedIds,
}: {
  openedIds: readonly string[];
}) {
  const [handoff] = useState(() => createTryLinkCopyHandoff(browserClipboard));
  const [state, setState] = useState<CopyState>("idle");
  const [copyPending, setCopyPending] = useState(false);

  useEffect(() => () => handoff.invalidate(), [handoff]);

  const fragment = buildShowcaseRoomLink(openedIds, "");
  if (fragment === null) return null;

  const absoluteLink =
    typeof window === "undefined"
      ? ""
      : `${window.location.origin}/portfolio${fragment}`;

  function handleCopy() {
    const nextFragment = buildShowcaseRoomLink(openedIds, "");
    if (nextFragment === null || typeof window === "undefined") return;
    const link = `${window.location.origin}/portfolio${nextFragment}`;
    setState("idle");
    const started = handoff.copy(link, (outcome) => {
      setCopyPending(false);
      setState(outcome.kind === "copied" ? "copied" : "manual");
    });
    if (started) setCopyPending(true);
  }

  return (
    <div className="mt-4 border-t border-foreground/10 pt-4">
      <p className="m-0 font-mono text-small leading-relaxed text-foreground/75">
        All six products in one evaluation room: {PRODUCT_NAMES}.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {state === "copied" && "Room link copied."}
          {state === "manual" && "Copy failed. Select the link below."}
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
      {state === "manual" ? (
        <input
          readOnly
          value={absoluteLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Copy the room link from here"
          className={`${FIELD_CLASS} mt-3 w-full`}
        />
      ) : null}
    </div>
  );
}
