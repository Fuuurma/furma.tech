"use client";

import { useSyncExternalStore } from "react";
import {
  GAMBIT_RULE_SHEET_FILENAME,
  buildGambitRuleSheet,
} from "@/lib/gambit-rule-sheet";
import { trackEvent } from "@/lib/track-event";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

export function GambitRuleSheet() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);

  const download = () => {
    const blob = new Blob([buildGambitRuleSheet()], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = GAMBIT_RULE_SHEET_FILENAME;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    trackEvent("gambit_rulesheet_download", { product: "gambit-deck" });
  };

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-foreground/10 p-5 md:p-6">
      <div className="min-w-0 flex-1 basis-[260px]">
        <p className="plastic-label m-0">Table copy</p>
        <p className="font-sans text-body leading-relaxed m-0 mt-2 max-w-[62ch] text-foreground/75">
          One page for a live session: every card in the deck, the one-piece
          rule and a blank turn log, as Markdown.
        </p>
      </div>
      {hydrated ? (
        <button type="button" onClick={download} className={BUTTON_CLASS}>
          Download the rule sheet
        </button>
      ) : null}
    </div>
  );
}
