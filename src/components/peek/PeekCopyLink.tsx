"use client";

import { useState } from "react";
import { trackEvent } from "@/lib/track-event";

type CopyState = "idle" | "copied" | "manual";

function shareHref(href: string): string {
  if (typeof window === "undefined") return href;
  try {
    return new URL(href, window.location.origin).href;
  } catch {
    return href;
  }
}

export function PeekCopyLink({
  projectId,
  href,
}: {
  projectId: string;
  href: string;
}) {
  const [state, setState] = useState<CopyState>("idle");
  const [manualLink, setManualLink] = useState("");

  async function handleCopy() {
    const url = shareHref(href);
    const clipboard =
      typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      setManualLink(url);
      setState("manual");
      return;
    }
    try {
      await clipboard.writeText(url);
      setState("copied");
      trackEvent("peek_link_copy", { product: projectId });
    } catch {
      setManualLink(url);
      setState("manual");
    }
  }

  return (
    <div className="peek-copy">
      <div className="peek-copy__row">
        <button type="button" onClick={handleCopy} className="peek-copy__button">
          Copy link
        </button>
        <p role="status" aria-live="polite" className="peek-copy__status">
          {state === "copied" ? "Link copied" : ""}
        </p>
      </div>
      {state === "manual" ? (
        <input
          readOnly
          value={manualLink}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Copy this link"
          className="peek-copy__field"
        />
      ) : null}
    </div>
  );
}
