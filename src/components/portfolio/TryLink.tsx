"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { portfolioExampleFor } from "@/lib/portfolio-examples";
import {
  createTryLinkCopyHandoff,
  decodeTryLink,
  encodeTryLink,
  TRY_LINK_NOTE_MAX,
  type TryLinkClipboard,
  type TryLinkTarget,
} from "@/lib/try-link";
import { trackEvent } from "@/lib/track-event";

type CopyState = "idle" | "copied" | "manual";

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/75",
  "hover:text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const DOOR_CLASS = [
  "inline-flex min-h-[44px] shrink-0 items-center gap-2 font-mono text-meta",
  "text-foreground underline underline-offset-4 transition-colors",
  "hover:text-foreground/75",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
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
  noteEditable?: boolean;
}

export function TryLink({
  projectId,
  projectName,
  noteEditable = true,
}: TryLinkProps) {
  const example = portfolioExampleFor(projectId);
  const examplePath = example?.href.split("#")[0];
  const [note, setNote] = useState("Try this with me.");
  const [handoff] = useState(() => createTryLinkCopyHandoff(browserClipboard));
  const [state, setState] = useState<CopyState>("idle");
  const [copyPending, setCopyPending] = useState(false);
  const [incoming, setIncoming] = useState<TryLinkTarget | null>(null);

  useEffect(() => {
    const read = () => {
      const decoded = decodeTryLink(window.location.hash);
      setIncoming(
        decoded && decoded.productId === projectId && window.location.pathname === examplePath
          ? decoded
          : null,
      );
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [projectId, examplePath]);

  useEffect(() => () => handoff.invalidate(), [handoff]);

  if (!example) return null;
  const name = projectName ?? example.projectName;
  const currentLink = encodeTryLink(projectId, note) ?? "";
  const manualLink = currentLink ? shareHref(currentLink) : "";

  function handleNoteChange(value: string) {
    handoff.invalidate();
    setCopyPending(false);
    setState("idle");
    setNote(value);
  }

  function handleCopy() {
    const relative = encodeTryLink(projectId, note);
    if (!relative) return;
    setState("idle");
    const started = handoff.copy(shareHref(relative), (outcome) => {
      setCopyPending(false);
      if (outcome.kind === "copied") {
        setState("copied");
        trackEvent("try_link_copy", { product: projectId });
      } else {
        setState("manual");
      }
    });
    if (started) setCopyPending(true);
  }

  return (
    <div className="flex flex-col items-end gap-1 pb-3">
      {incoming !== null
        ? createPortal(
            <aside
              role="status"
              aria-live="polite"
              aria-label={`Shared ${name} try`}
              className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-[42rem] flex-col gap-3 border border-foreground/25 bg-background px-4 py-3 text-left md:flex-row md:items-end md:justify-between"
            >
              <div className="min-w-0">
                <p className="plastic-label m-0 text-foreground/70">
                  A colleague shared this try
                </p>
                {incoming.note ? (
                  <p className="m-0 mt-2 max-w-[62ch] whitespace-pre-wrap break-words font-mono text-small leading-relaxed text-foreground">
                    {incoming.note}
                  </p>
                ) : null}
                <p className="m-0 mt-2 font-mono text-meta leading-relaxed text-foreground/75">
                  {name} — the same example, one tap away.
                </p>
              </div>
              <a href="#example" className={DOOR_CLASS}>
                Open the {name} example
                <span aria-hidden="true">→</span>
              </a>
            </aside>,
            document.body,
          )
        : null}
      {noteEditable ? (
        <p className="plastic-label m-0 mt-2 text-foreground/60">Try together</p>
      ) : null}
      {noteEditable ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <label
            htmlFor={`try-link-note-${projectId}`}
            className="font-mono text-meta text-foreground/75"
          >
            Note to send
          </label>
          <input
            id={`try-link-note-${projectId}`}
            type="text"
            value={note}
            placeholder="One sentence is plenty."
            maxLength={TRY_LINK_NOTE_MAX}
            onChange={(event) => handleNoteChange(event.target.value)}
            className={`${FIELD_CLASS} w-[280px] max-w-full`}
          />
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {state === "copied" && "Link copied."}
          {state === "manual" && "Copy failed. Select the link below."}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          disabled={copyPending}
          className={BUTTON_CLASS}
        >
          {copyPending ? "Copying…" : "Copy link"}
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
