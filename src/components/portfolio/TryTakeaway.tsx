"use client";

import { useEffect, useState } from "react";
import {
  briefFor,
  createTryTakeawayCopyHandoff,
} from "@/lib/try-takeaway";
import { tryLetterBriefHref } from "@/lib/try-letter-brief";

type TryTakeawayState =
  | { kind: "idle" }
  | { kind: "copied" }
  | { kind: "manual" };

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/75",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const DOOR_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/60",
  "underline underline-offset-4",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

interface TryTakeawayProps {
  projectId: string;
  projectName: string;
}

export function TryTakeaway({ projectId, projectName }: TryTakeawayProps) {
  const [handoff] = useState(() => createTryTakeawayCopyHandoff());
  const [state, setState] = useState<TryTakeawayState>({ kind: "idle" });
  const brief = briefFor(projectId);
  const letterHref = tryLetterBriefHref(projectId);

  useEffect(() => () => handoff.invalidate(), [handoff]);

  if (!brief) return null;

  function handleCopy() {
    setState({ kind: "idle" });
    handoff.copy(projectId, (outcome) => {
      setState({ kind: outcome.kind });
    });
  }

  return (
    <div className="flex flex-col items-end gap-1 pb-3">
      <div className="flex items-center gap-3">
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {state.kind === "copied" && "Brief copied."}
          {state.kind === "manual" && "Copy failed. Select the brief below."}
        </p>
        <button type="button" onClick={handleCopy} className={BUTTON_CLASS}>
          Copy brief
        </button>
        {letterHref ? (
          <a href={letterHref} className={DOOR_CLASS}>
            Add to my letter
          </a>
        ) : null}
      </div>
      {state.kind === "manual" ? (
        <textarea
          readOnly
          rows={6}
          value={brief}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={`Copy the ${projectName} brief from here`}
          className="mt-1 w-full resize-none border border-foreground/25 bg-transparent p-3 font-mono text-small leading-relaxed text-foreground"
        />
      ) : null}
    </div>
  );
}
