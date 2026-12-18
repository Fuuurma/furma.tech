"use client";

import { useEffect, useRef, useState } from "react";
import {
  BLOXS_PROVENANCE_SAMPLES,
  bloxsProvenanceById,
  type BloxsProvenanceRecord,
} from "@/lib/bloxs-provenance";
import { buildBloxsTakeaway } from "@/lib/bloxs-takeaway";
import { trackEvent } from "@/lib/track-event";

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

function inspectedRecord(): BloxsProvenanceRecord | undefined {
  for (const button of document.querySelectorAll(
    "button[aria-pressed='true']",
  )) {
    const label = button.textContent?.trim() ?? "";
    const record = BLOXS_PROVENANCE_SAMPLES.find(
      (entry) => entry.piece === label,
    );
    if (record) return record;
  }
  return undefined;
}

interface CopyResult {
  readonly id: string;
  readonly ok: boolean;
}

export function BloxsTakeaway() {
  const [selectedId, setSelectedId] = useState(
    () => BLOXS_PROVENANCE_SAMPLES[0]?.id ?? "",
  );
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null);
  const selectedRef = useRef(selectedId);

  useEffect(() => {
    const sync = () => {
      const record = inspectedRecord();
      if (!record || record.id === selectedRef.current) return;
      selectedRef.current = record.id;
      setCopyResult(null);
      setSelectedId(record.id);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["aria-pressed"],
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, []);

  const record = bloxsProvenanceById(selectedId);
  const brief = buildBloxsTakeaway(record);
  const result = copyResult?.id === selectedId ? copyResult : null;
  const pieceName = record?.piece ?? "this piece";
  const statusText = !result
    ? "Copies the record as Markdown."
    : result.ok
      ? "Copied — paste it into a note or message."
      : "Copy failed — open the preview below and copy it by hand.";

  async function copyBrief() {
    const id = selectedId;
    setCopyResult(null);
    try {
      await navigator.clipboard.writeText(brief);
    } catch {
      setCopyResult({ id, ok: false });
      return;
    }
    setCopyResult({ id, ok: true });
    trackEvent("bloxs_takeaway_copy", { product: "bloxs" });
  }

  return (
    <div className="mt-8 border border-foreground/10">
      <div className="p-5 md:p-6">
        <p className="plastic-label m-0">Take it with you</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Copy the provenance brief for “{pieceName}” as Markdown — the named
          source, what was studied, what was rebuilt, and the disclaimer that
          travels with it.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={copyBrief} className={BUTTON_CLASS}>
            Copy brief
          </button>
          <p
            role="status"
            aria-live="polite"
            className="m-0 font-mono text-meta leading-relaxed text-foreground/70"
          >
            {statusText}
          </p>
        </div>
        <details className="mt-4">
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-mono text-meta text-foreground/70 underline decoration-foreground/30 underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
            Preview the Markdown brief
          </summary>
          <pre className="mt-3 max-h-96 overflow-auto border border-foreground/10 bg-foreground/[0.04] p-4 font-mono text-meta leading-relaxed break-words whitespace-pre-wrap text-foreground/80">
            {brief}
          </pre>
        </details>
      </div>
    </div>
  );
}
