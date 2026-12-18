"use client";

import { useEffect, useState } from "react";
import { portfolioExampleFor } from "@/lib/portfolio-examples";
import {
  createTryLinkCopyHandoff,
  decodeTryLink,
  encodeTryLink,
  TRY_LINK_NOTE_MAX,
} from "@/lib/try-link";
import { trackEvent } from "@/lib/track-event";

type CopyState = "idle" | "copied" | "manual";

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/75",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const DOOR_CLASS = [
  "inline-flex min-h-[44px] items-center gap-2 font-mono text-meta",
  "text-foreground underline underline-offset-4 transition-colors",
  "hover:text-foreground/75",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const FIELD_CLASS = [
  "min-h-[44px] min-w-0 border border-foreground/25 bg-transparent px-3 py-2",
  "font-mono text-small text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function shareHref(relative: string): string {
  if (typeof window === "undefined") return relative;
  try {
    return new URL(relative, window.location.origin).href;
  } catch {
    return relative;
  }
}

interface TryLinkProps {
  projectId: string;
  projectName?: string;
}

export function TryLink({ projectId, projectName }: TryLinkProps) {
  const example = portfolioExampleFor(projectId);
  const defaultNote = example
    ? `I tried ${example.projectName}: ${example.action}.`
    : "";
  const [note, setNote] = useState(defaultNote);
  const [handoff] = useState(() => createTryLinkCopyHandoff());
  const [state, setState] = useState<CopyState>("idle");
  const [incomingNote, setIncomingNote] = useState<string | null>(null);

  useEffect(() => {
    const read = () => {
      const decoded = decodeTryLink(window.location.hash);
      if (decoded && decoded.productId === projectId) {
        setIncomingNote(decoded.note);
      } else {
        setIncomingNote(null);
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [projectId]);

  useEffect(() => () => handoff.invalidate(), [handoff]);

  if (!example) return null;
  const name = projectName ?? example.projectName;
  const currentLink = encodeTryLink(projectId, note) ?? "";
  const manualLink = currentLink ? shareHref(currentLink) : "";

  function handleNoteChange(value: string) {
    handoff.invalidate();
    setState("idle");
    setNote(value);
  }

  function handleCopy() {
    const relative = encodeTryLink(projectId, note);
    if (!relative) return;
    setState("idle");
    handoff.copy(shareHref(relative), (outcome) => {
      if (outcome.kind === "copied") {
        setState("copied");
        trackEvent("try_link_copy", { product: projectId });
      } else {
        setState("manual");
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1 pb-3">
      {incomingNote !== null ? (
        <div
          role="status"
          aria-live="polite"
          className="mb-1 max-w-[62ch] border border-foreground/20 bg-foreground/[0.03] px-4 py-3 font-mono text-small leading-relaxed text-foreground"
        >
          <p className="m-0 text-foreground/75">A colleague shared this try:</p>
          {incomingNote ? (
            <p className="m-0 mt-1 text-foreground">{incomingNote}</p>
          ) : null}
          <p className="m-0 mt-1 text-foreground/75">
            {name} — the same example, one tap away.
          </p>
          <a href="#example" className={`${DOOR_CLASS} mt-2`}>
            Open the {name} example
            <span aria-hidden="true">→</span>
          </a>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <label
          htmlFor={`try-link-note-${projectId}`}
          className="font-mono text-meta text-foreground/75"
        >
          Note
        </label>
        <input
          id={`try-link-note-${projectId}`}
          type="text"
          value={note}
          maxLength={TRY_LINK_NOTE_MAX}
          onChange={(event) => handleNoteChange(event.target.value)}
          className={`${FIELD_CLASS} w-[min(280px,100%)]`}
        />
      </div>
      <div className="flex items-center gap-3">
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {state === "copied" && "Link copied."}
          {state === "manual" && "Copy failed. Select the link below."}
        </p>
        <button type="button" onClick={handleCopy} className={BUTTON_CLASS}>
          Copy link
        </button>
      </div>
      {state === "manual" ? (
        <input
          readOnly
          value={manualLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label={`Copy the ${name} try link from here`}
          className={`${FIELD_CLASS} w-full`}
        />
      ) : null}
    </div>
  );
}
