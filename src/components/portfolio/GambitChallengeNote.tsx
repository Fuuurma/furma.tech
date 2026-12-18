"use client";

import { useState } from "react";
import { buildGambitChallengeNote } from "@/lib/gambit-challenge-note";
import { trackEvent } from "@/lib/track-event";

type CopyState = "idle" | "copied" | "failed";

function fallbackCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "0";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.focus();
  area.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    area.remove();
  }
  return copied;
}

async function clipboardWrite(text: string): Promise<boolean> {
  const clipboard =
    typeof navigator === "undefined" ? undefined : navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function writeChallengeNote(text: string): Promise<void> {
  if (await clipboardWrite(text)) return;
  if (!fallbackCopy(text)) {
    throw new Error("challenge note copy failed");
  }
}

export function GambitChallengeNote() {
  const note = buildGambitChallengeNote();
  const [state, setState] = useState<CopyState>("idle");

  async function copyNote() {
    try {
      await writeChallengeNote(note);
    } catch {
      setState("failed");
      return;
    }
    setState("copied");
    trackEvent("beta_challenge_copy", { product: "gambit-deck" });
  }

  return (
    <div className="border border-foreground/15 bg-foreground/[0.03] px-4 py-4 md:px-5 md:py-5">
      <p className="plastic-label m-0">Challenge a colleague</p>
      <p className="m-0 mt-3 max-w-[62ch] font-mono text-small leading-relaxed text-foreground">
        {note}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => void copyNote()}
          className="inline-flex min-h-[44px] items-center border border-foreground/25 px-4 py-2 font-mono text-small text-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Copy challenge note
        </button>
        <span
          role="status"
          aria-live="polite"
          className="font-mono text-small leading-relaxed text-foreground/75"
        >
          {state === "copied"
            ? "Copied — paste it to a colleague."
            : state === "failed"
              ? "Copy failed — select the note above and copy it manually."
              : ""}
        </span>
      </div>
    </div>
  );
}
