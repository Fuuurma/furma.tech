"use client";

import { useSyncExternalStore } from "react";
import {
  BLOXS_PROVENANCE_SAMPLES,
  BLOXS_SAMPLE_DISCLAIMER,
  type BloxsProvenanceRecord,
} from "@/lib/bloxs-provenance";
import { buildBloxsPieceSource } from "@/lib/bloxs-piece-source";
import { trackEvent } from "@/lib/track-event";

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function downloadPieceSource(record: BloxsProvenanceRecord): void {
  const source = buildBloxsPieceSource(record.id);
  if (source === null) {
    return;
  }
  const url = URL.createObjectURL(
    new Blob([source], { type: "text/typescript;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${record.id}.tsx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  trackEvent("bloxs_piece_source_download", {
    product: "bloxs",
    piece: record.piece,
  });
}

export function BloxsPieceSource() {
  const hydrated = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Sample source files</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          {BLOXS_SAMPLE_DISCLAIMER} Each download is a .tsx file: the
          provenance header first, then a labelled illustrative skeleton —
          never the named library&apos;s code.
        </p>
      </div>
      <div className="p-5 md:p-6">
        <p className="plastic-label m-0 text-foreground/55">Source files</p>
        <div
          role="group"
          aria-label="Download sample sources"
          className="mt-4 flex min-h-[44px] flex-wrap gap-2"
        >
          {hydrated
            ? BLOXS_PROVENANCE_SAMPLES.map((record) => (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => downloadPieceSource(record)}
                  aria-label={`Download ${record.piece} sample source as ${record.id}.tsx`}
                  className={BUTTON_CLASS}
                >
                  {record.id}.tsx
                </button>
              ))
            : null}
        </div>
      </div>
    </div>
  );
}
