"use client";

import { buildTttHandout } from "@/lib/ttt-handout";
import { trackEvent } from "@/lib/track-event";

const HANDOUT_FILENAME = "tic-tac-toe-vanishing-handout.md";

export function TttHandout() {
  const download = () => {
    const blob = new Blob([buildTttHandout()], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = HANDOUT_FILENAME;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    trackEvent("ttt_handout_download", { product: "tic-tac-toe" });
  };

  return (
    <div className="mt-8">
      <p className="plastic-paragraph m-0 max-w-[560px] text-foreground/80">
        Take the puzzle with you: a one-page Markdown handout with the
        starting board, the vanish rule, the winning move and two blank
        practice grids.
      </p>
      <button
        type="button"
        onClick={download}
        className="plastic-label mt-2 inline-flex min-h-[44px] cursor-pointer items-center px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground"
      >
        Download the handout
      </button>
    </div>
  );
}
