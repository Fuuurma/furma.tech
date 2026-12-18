"use client";

import { useState } from "react";
import { betaChallengeNote } from "@/lib/beta-challenge-note";
import { trackEvent } from "@/lib/track-event";

interface BetaChallengeNoteProps {
  productId: string;
}

type CopyState = "idle" | "copied" | "failed";

export function BetaChallengeNote({ productId }: BetaChallengeNoteProps) {
  const note = betaChallengeNote(productId);
  const [state, setState] = useState<CopyState>("idle");

  if (!note) return null;
  const challengeNote: string = note;

  async function copyNote() {
    try {
      await navigator.clipboard.writeText(challengeNote);
    } catch {
      setState("failed");
      return;
    }
    setState("copied");
    trackEvent("beta_challenge_copy", { product: productId });
  }

  return (
    <div className="mt-8 border-t border-foreground/10 pt-5">
      <p className="m-0 font-mono text-small leading-relaxed text-foreground/75">
        Fancy a game? Send this to a colleague:
      </p>
      <p className="mt-3 max-w-[62ch] border border-foreground/15 bg-foreground/[0.03] px-4 py-3 font-mono text-small leading-relaxed text-foreground">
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
              ? "Copy failed — copy the note above manually."
              : ""}
        </span>
      </div>
    </div>
  );
}
