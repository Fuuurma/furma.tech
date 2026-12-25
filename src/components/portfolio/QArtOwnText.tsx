"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_PRINT_WIDTH_MM,
  PRINT_DPI,
  evaluateScanCheck,
  formatModuleMm,
  formatModulePx,
} from "@/lib/qart-scan-check";
import { deriveOwnTextVersion } from "@/lib/qart-own-text";
import {
  buildQArtEvaluationRoomHref,
  composeQArtVerdictParagraph,
} from "@/lib/qart-verdict-travel";
import { trackEvent } from "@/lib/track-event";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const INPUT_CLASS = [
  "mt-3 block min-h-[44px] w-full border border-foreground/25 bg-background px-3 py-2",
  "font-mono text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const NOTE_CLASS = "font-mono text-meta leading-relaxed m-0 mt-4 text-foreground/60";

const VALUE_CLASS = "font-sans text-body font-semibold tracking-tight m-0 mt-2";

const LEGEND_CLASS = "plastic-label m-0 p-0 text-foreground/60";

const STATUS_CLASS = [
  "font-sans text-body leading-relaxed m-0 mt-4 max-w-[62ch] min-h-[1.6em]",
  "text-foreground/80",
].join(" ");

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const TEXTAREA_CLASS = [
  "mt-3 block w-full resize-none border border-foreground/25 bg-background px-3 py-2",
  "font-mono text-meta leading-relaxed text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const COPY_STATUS_CLASS =
  "m-0 font-sans text-small leading-relaxed text-foreground/75";

type CopyState = "idle" | "copied" | "error" | "no-clipboard" | "manual";

const COPY_STATUS: Record<Exclude<CopyState, "idle">, string> = {
  copied: "Verdict paragraph copied.",
  error: "Copy failed.",
  "no-clipboard": "No clipboard here. Select the paragraph and copy it yourself.",
  manual: "Copy failed. Select the paragraph and copy it yourself.",
};

export function QArtOwnText() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [text, setText] = useState("");
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const derived = deriveOwnTextVersion(text);
  const version = derived.kind === "version" ? derived.version : null;
  const check =
    derived.kind === "version"
      ? evaluateScanCheck(derived.versionModules, DEFAULT_PRINT_WIDTH_MM)
      : null;
  const paragraph = composeQArtVerdictParagraph(text, derived, check);
  const evaluationHref =
    derived.kind === "version"
      ? buildQArtEvaluationRoomHref(text, derived.version)
      : null;

  useEffect(() => {
    if (version === null) return;
    trackEvent("byo_qart_text_checked", { product: "qart", version });
  }, [version]);

  const handleCopyParagraph = () => {
    if (paragraph === null) return;
    const clipboard =
      typeof navigator === "undefined" ? undefined : navigator.clipboard;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      setCopyState("no-clipboard");
      return;
    }
    let pending: Promise<void>;
    try {
      pending = clipboard.writeText(paragraph);
    } catch {
      setCopyState("error");
      return;
    }
    void Promise.resolve(pending).then(
      () => setCopyState("copied"),
      () => setCopyState("manual"),
    );
  };

  const statusText =
    derived.kind === "empty"
      ? "Type the text on your label to see the smallest code version that fits."
      : derived.kind === "too-long"
        ? `That text is ${derived.bytes} UTF-8 bytes. A version 10 code at error correction M holds ${derived.maxBytes} bytes, so shorten the text.`
        : `Version ${derived.version} (${derived.versionModules} × ${derived.versionModules} modules) is the smallest that fits ${derived.bytes} of ${derived.capacity} UTF-8 bytes at error correction M.`;

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Your own label text</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Type the text you plan to carry in the code. The check measures it in
          UTF-8 bytes, finds the smallest code version that fits at error
          correction M, and runs the same quiet-zone and width arithmetic as
          the check above at {DEFAULT_PRINT_WIDTH_MM} mm. It reads no code and
          decodes nothing.
        </p>
      </div>

      <div className="p-5 md:p-6">
        <label htmlFor="qart-own-text" className="plastic-label block">
          Label text
        </label>
        {hydrated ? (
          <input
            id="qart-own-text"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={text}
            aria-describedby="qart-own-text-status"
            onChange={(event) => {
              setText(event.target.value);
              setCopyState("idle");
            }}
            className={INPUT_CLASS}
          />
        ) : (
          <p className={VALUE_CLASS}>Your label text, typed here.</p>
        )}
        <p
          id="qart-own-text-status"
          role="status"
          aria-live="polite"
          className={STATUS_CLASS}
        >
          {statusText}
        </p>
        {derived.kind === "version" && check ? (
          <>
            <dl className="mt-5 grid gap-px border border-foreground/10 bg-foreground/10 sm:grid-cols-3">
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Code version</dt>
                <dd className={VALUE_CLASS}>Version {derived.version}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Modules per side</dt>
                <dd className={VALUE_CLASS}>
                  {derived.versionModules} × {derived.versionModules}
                </dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>UTF-8 bytes</dt>
                <dd className={VALUE_CLASS}>
                  {derived.bytes} of {derived.capacity}
                </dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Module size</dt>
                <dd className={VALUE_CLASS}>{formatModuleMm(check.moduleMm)}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>At {PRINT_DPI} dpi</dt>
                <dd className={VALUE_CLASS}>{formatModulePx(check.modulePx)}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Verdict</dt>
                <dd className={VALUE_CLASS}>{check.verdictLabel}</dd>
              </div>
            </dl>
            <p className={NOTE_CLASS}>{check.statement}</p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleCopyParagraph}
                className={BUTTON_CLASS}
              >
                Copy verdict paragraph
              </button>
              {evaluationHref === null ? null : (
                <a href={evaluationHref} className={BUTTON_CLASS}>
                  Open the evaluation room
                </a>
              )}
              {copyState === "idle" ? null : (
                <p
                  role={copyState === "error" ? "alert" : "status"}
                  className={COPY_STATUS_CLASS}
                >
                  {COPY_STATUS[copyState]}
                </p>
              )}
            </div>
            {copyState === "error" ||
            copyState === "no-clipboard" ||
            copyState === "manual" ? (
              <textarea
                readOnly
                rows={3}
                value={paragraph ?? ""}
                onFocus={(event) => event.currentTarget.select()}
                aria-label="Copy the verdict paragraph from here"
                className={TEXTAREA_CLASS}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
