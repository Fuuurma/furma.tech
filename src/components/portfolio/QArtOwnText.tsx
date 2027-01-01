"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_PRINT_WIDTH_MM,
  PRINT_DPI,
  QART_PRINT_WIDTHS_MM,
  evaluateScanCheck,
  formatModuleMm,
  formatModulePx,
} from "@/lib/qart-scan-check";
import { deriveOwnTextVersion } from "@/lib/qart-own-text";
import { encodeQArtCode, renderQArtCodeSvg } from "@/lib/qart-code";
import {
  composeQArtVerdictParagraph,
  isQArtVerdictLabelSafe,
} from "@/lib/qart-verdict-travel";
import { verdictLetterHref } from "@/lib/try-verdict-letter";
import { tryLetterBriefHref } from "@/lib/try-takeaway";
import { trackEvent } from "@/lib/track-event";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const PANEL_CLASS = "border border-(--line)";

const LABEL_CLASS =
  "m-0 font-mono text-label uppercase tracking-[0.14em] text-(color-mix(in_oklab,var(--ink)_72%,var(--paper)))";

const INTRO_CLASS =
  "m-0 mt-3 max-w-[62ch] font-sans text-body leading-relaxed text-(--ink)";

const INPUT_CLASS = [
  "mt-3 block min-h-[44px] w-full border border-(--line) bg-transparent px-3 py-2",
  "font-mono text-body text-(--ink)",
].join(" ");

const NOTE_CLASS =
  "m-0 mt-2 font-mono text-meta leading-relaxed text-(color-mix(in_oklab,var(--ink)_72%,var(--paper)))";

const VALUE_CLASS = "m-0 mt-2 font-sans text-body font-semibold tracking-tight text-(--ink)";

const CELL_CLASS = "min-w-0 bg-(--paper) p-4";

const STATUS_CLASS =
  "m-0 mt-4 min-h-[1.6em] max-w-[62ch] font-sans text-body leading-relaxed text-(--ink)";

const BUTTON_CLASS = [
  "inline-flex min-h-[44px] cursor-pointer items-center justify-center border px-4",
  "font-sans text-small font-semibold transition-colors",
].join(" ");

const QUIET_CLASS = "border-(--line) bg-transparent text-(--ink) hover:border-(--ink)";

const PRESSED_CLASS = "border-(--ink) bg-(--ink) text-(--paper)";

const TEXTAREA_CLASS = [
  "mt-3 block w-full resize-none border border-(--line) bg-transparent px-3 py-2",
  "font-mono text-meta leading-relaxed text-(--ink)",
].join(" ");

type CopyState = "idle" | "copied" | "error" | "no-clipboard" | "manual";
type DownloadState = "idle" | "failed" | "saved";

const COPY_STATUS: Record<Exclude<CopyState, "idle">, string> = {
  copied: "Verdict paragraph copied.",
  error: "Copy failed.",
  "no-clipboard": "No clipboard here. Select the paragraph and copy it yourself.",
  manual: "Copy failed. Select the paragraph and copy it yourself.",
};

const DOWNLOAD_FAILED = "The download did not start. Check that your browser allows file downloads.";

export function QArtOwnText() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [text, setText] = useState("");
  const [printWidthMm, setPrintWidthMm] = useState(DEFAULT_PRINT_WIDTH_MM);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [downloadState, setDownloadState] = useState<DownloadState>("idle");
  const derived = deriveOwnTextVersion(text);
  const version = derived.kind === "version" ? derived.version : null;
  const check =
    derived.kind === "version" && isQArtVerdictLabelSafe(text)
      ? evaluateScanCheck(derived.versionModules, printWidthMm)
      : null;
  const paragraph = composeQArtVerdictParagraph(derived, check);
  const letterHref =
    check === null
      ? null
      : verdictLetterHref(tryLetterBriefHref("qart"), "qart", check.verdict);
  const code = check === null ? null : encodeQArtCode(text);
  const previewSvg = code?.kind === "encoded" ? renderQArtCodeSvg(code, printWidthMm) : null;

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

  const handleDownload = () => {
    if (!code || code.kind !== "encoded" || previewSvg === null) return;
    setDownloadState("idle");
    let url: string | undefined;
    try {
      const svg = previewSvg;
      const blob = new Blob([svg], { type: "image/svg+xml" });
      const objectUrl = URL.createObjectURL(blob);
      url = objectUrl;
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `qart-v${code.version}-${printWidthMm}mm.svg`;
      document.body.appendChild(anchor);
      try {
        anchor.click();
      } finally {
        anchor.remove();
      }
      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        trackEvent("qart_code_download", {
          product: "qart",
          version: code.version,
          treatment: "plain",
        });
        setDownloadState("saved");
      }, 0);
    } catch {
      if (url !== undefined) URL.revokeObjectURL(url);
      setDownloadState("failed");
    }
  };

  const handleAddVerdictToLetter = () => {
    if (check === null) return;
    trackEvent("try_verdict_letter_open", {
      product: "qart",
      kind: check.verdict,
    });
  };

  const statusText =
    derived.kind === "empty"
      ? "Type the text on your label to see the smallest code version that fits."
      : derived.kind === "too-long"
        ? `That text is ${derived.bytes} UTF-8 bytes. A version 10 code at error correction M holds ${derived.maxBytes} bytes, so shorten the text.`
        : `Version ${derived.version} (${derived.versionModules} × ${derived.versionModules} modules) is the smallest that fits ${derived.bytes} of ${derived.capacity} UTF-8 bytes at error correction M.`;

  return (
    <section className={PANEL_CLASS} aria-labelledby="qart-own-text-name">
      <div className="border-b border-(--line) p-5 md:p-6">
        <h2 id="qart-own-text-name" className={LABEL_CLASS}>
          Your own label text
        </h2>
        <p className={INTRO_CLASS}>
          Type the text you plan to carry in the code, pick a print width, and
          download an SVG that holds a real QR code of exactly that text. The
          panel measures the text in UTF-8 bytes, finds the smallest code
          version that fits at error correction M, and checks the module size
          at your width. Nothing is stored and the text never leaves your
          browser.
        </p>
      </div>

      <div className="p-5 md:p-6">
        <label htmlFor="qart-own-text" className={`${LABEL_CLASS} block`}>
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
              setDownloadState("idle");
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
        {hydrated && derived.kind === "version" && check ? (
          <>
            <dl className="mt-5 grid gap-px border border-(--line) bg-(--line) sm:grid-cols-3">
              <div className={CELL_CLASS}>
                <dt className={LABEL_CLASS}>Code version</dt>
                <dd className={VALUE_CLASS}>Version {derived.version}</dd>
              </div>
              <div className={CELL_CLASS}>
                <dt className={LABEL_CLASS}>Modules per side</dt>
                <dd className={VALUE_CLASS}>
                  {derived.versionModules} × {derived.versionModules}
                </dd>
              </div>
              <div className={CELL_CLASS}>
                <dt className={LABEL_CLASS}>UTF-8 bytes</dt>
                <dd className={VALUE_CLASS}>
                  {derived.bytes} of {derived.capacity}
                </dd>
              </div>
              <div className={CELL_CLASS}>
                <dt className={LABEL_CLASS}>Module size</dt>
                <dd className={VALUE_CLASS}>{formatModuleMm(check.moduleMm)}</dd>
              </div>
              <div className={CELL_CLASS}>
                <dt className={LABEL_CLASS}>At {PRINT_DPI} dpi</dt>
                <dd className={VALUE_CLASS}>{formatModulePx(check.modulePx)}</dd>
              </div>
              <div className={CELL_CLASS}>
                <dt className={LABEL_CLASS}>Verdict</dt>
                <dd className={VALUE_CLASS}>{check.verdictLabel}</dd>
              </div>
            </dl>
            <p className={`${NOTE_CLASS} mt-4`}>{check.statement}</p>
            {previewSvg ? (
              <div
                aria-hidden="true"
                className="mt-5 max-w-[240px] border border-(--line) bg-(--paper) p-3 [&_svg]:h-auto [&_svg]:w-full"
              >
                <div dangerouslySetInnerHTML={{ __html: previewSvg }} />
              </div>
            ) : null}

            <fieldset className="m-0 mt-6 min-w-0 border-0 p-0">
              <legend className={LABEL_CLASS}>Print width</legend>
              <p className={NOTE_CLASS}>
                The width of the printed code in millimetres, quiet zone
                included.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {QART_PRINT_WIDTHS_MM.map((widthMm) => {
                  const selected = printWidthMm === widthMm;
                  return (
                    <button
                      key={widthMm}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setPrintWidthMm(widthMm);
                        setDownloadState("idle");
                      }}
                      className={`${BUTTON_CLASS} ${selected ? PRESSED_CLASS : QUIET_CLASS}`}
                    >
                      {widthMm} mm
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleDownload}
                className={`${BUTTON_CLASS} ${QUIET_CLASS}`}
              >
                Download SVG
              </button>
              <button
                type="button"
                onClick={handleCopyParagraph}
                className={`${BUTTON_CLASS} ${QUIET_CLASS}`}
              >
                Copy verdict paragraph
              </button>
              {letterHref !== null ? (
                <a
                  href={letterHref}
                  onClick={handleAddVerdictToLetter}
                  className={`${BUTTON_CLASS} ${QUIET_CLASS}`}
                >
                  Add this verdict to my letter
                </a>
              ) : null}
              {downloadState === "failed" ? (
                <p role="alert" className={`${NOTE_CLASS} m-0 text-(--ink)`}>
                  {DOWNLOAD_FAILED}
                </p>
              ) : downloadState === "saved" && code?.kind === "encoded" ? (
                <p role="status" className={`${NOTE_CLASS} m-0 text-(--ink)`}>
                  {`Saved qart-v${code.version}-${printWidthMm}mm.svg. Check the file on your device.`}
                </p>
              ) : null}
              {copyState === "idle" ? null : (
                <p
                  role={copyState === "error" ? "alert" : "status"}
                  className={`${NOTE_CLASS} m-0 text-(--ink)`}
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
    </section>
  );
}
