"use client";

import { useEffect, useState } from "react";
import {
  createTryLinkCopyHandoff,
  type TryLinkClipboard,
} from "@/lib/try-link";
import { HOME_PROJECTS } from "@/lib/home-projects";
import {
  decodeShortlistHash,
  encodeShortlistHash,
  normalizeShortlist,
  parseStoredShortlist,
  TRY_SHORTLIST_CHANGE_EVENT,
  TRY_SHORTLIST_STORAGE_KEY,
} from "@/lib/try-shortlist";
import { shortlistLetterHref } from "@/lib/try-shortlist-letter";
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
  "inline-flex min-h-[44px] cursor-pointer items-center",
  "font-mono text-meta uppercase tracking-[0.14em] text-foreground/60",
  "underline underline-offset-4",
  "hover:text-foreground",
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

export function TryShortlistLink() {
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [handoff] = useState(() => createTryLinkCopyHandoff(browserClipboard));
  const [state, setState] = useState<CopyState>("idle");
  const [copyPending, setCopyPending] = useState(false);

  useEffect(() => {
    const read = () => {
      const fromHash = decodeShortlistHash(window.location.hash);
      if (fromHash) {
        setSelected(fromHash);
        return;
      }
      try {
        setSelected(
          parseStoredShortlist(
            window.localStorage.getItem(TRY_SHORTLIST_STORAGE_KEY),
          ),
        );
      } catch {
        setSelected([]);
      }
    };
    read();
    const onChange = (event: Event) => {
      const detail: unknown = (event as CustomEvent<unknown>).detail;
      setSelected(normalizeShortlist(Array.isArray(detail) ? detail : []));
      handoff.invalidate();
      setState("idle");
      setCopyPending(false);
    };
    window.addEventListener(TRY_SHORTLIST_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(TRY_SHORTLIST_CHANGE_EVENT, onChange);
  }, [handoff]);

  useEffect(() => () => handoff.invalidate(), [handoff]);

  const hash = encodeShortlistHash(selected);
  const absoluteLink =
    hash === null || typeof window === "undefined"
      ? ""
      : window.location.origin + "/portfolio" + hash;
  const letterHref = shortlistLetterHref(selected);
  const singleProject =
    selected.length === 1
      ? HOME_PROJECTS.find((project) => project.id === selected[0])
      : undefined;
  const letterLabel =
    selected.length === 1
      ? `Write about ${singleProject?.name ?? selected[0]}`
      : `Write about these ${selected.length} products`;

  if (selected.length === 0) return null;

  function handleCopy() {
    const nextHash = encodeShortlistHash(selected);
    if (nextHash === null || typeof window === "undefined") return;
    const absolute = window.location.origin + "/portfolio" + nextHash;
    setState("idle");
    const started = handoff.copy(absolute, (outcome) => {
      setCopyPending(false);
      if (outcome.kind === "copied") {
        setState("copied");
        trackEvent("try_shortlist_link_copy", { count: selected.length });
      } else {
        setState("manual");
      }
    });
    if (started) setCopyPending(true);
  }

  return (
    <div className="try-shortlist relative z-[2] border-t border-foreground/10 bg-background px-6 py-5 md:px-12 md:py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="plastic-label m-0">Shortlist link</p>
        <p className="m-0 font-mono text-label text-foreground/70">
          One link reopens these picks.
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <p
          role="status"
          aria-live="polite"
          className="m-0 font-mono text-meta text-foreground/60"
        >
          {state === "copied" && "Shortlist link copied."}
          {state === "manual" && "Copy failed. Select the link below."}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          disabled={copyPending}
          className={BUTTON_CLASS}
        >
          {copyPending ? "Copying…" : "Copy shortlist link"}
        </button>
        {letterHref ? (
          <a
            href={letterHref}
            onClick={() =>
              trackEvent("try_shortlist_letter_started", { count: selected.length, ids: selected })
            }
            className={DOOR_CLASS}
          >
            {letterLabel}
          </a>
        ) : null}
      </div>
      {state === "manual" ? (
        <input
          readOnly
          value={absoluteLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Copy the shortlist link from here"
          className={`${FIELD_CLASS} mt-3 w-full`}
        />
      ) : null}
    </div>
  );
}
