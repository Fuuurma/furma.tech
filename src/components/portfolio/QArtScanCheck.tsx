"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_PRINT_WIDTH_MM,
  DEFAULT_VERSION_MODULES,
  QART_PRINT_WIDTHS_MM,
  QART_VERSION_MODULES,
  buildPrintBrief,
  createPrintBriefCopyHandoff,
  createScanCheckState,
  evaluateScanCheck,
  formatModuleMm,
  formatModulePx,
  resetScanCheckState,
  withModulesText,
  withPrintWidth,
  withVersion,
  withWidthText,
  type PrintBriefCopyOutcome,
  type ScanCheckState,
} from "@/lib/qart-scan-check";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const BUTTON_CLASS = [
  "plastic-label inline-flex min-h-[44px] cursor-pointer items-center justify-center",
  "border border-foreground/25 px-3 text-left",
  "hover:border-foreground/60 hover:bg-foreground/5",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const SELECTED_CLASS =
  "border-foreground bg-foreground/10 ring-1 ring-foreground ring-inset";

const LEGEND_CLASS = "plastic-label m-0 p-0 text-foreground/60";

const NOTE_CLASS = "font-mono text-meta leading-relaxed m-0 mt-2 text-foreground/60";

const ERROR_CLASS = "font-mono text-meta leading-relaxed m-0 mt-2 text-foreground";

const VALUE_CLASS = "font-sans text-body font-semibold tracking-tight m-0 mt-2";

const INPUT_CLASS = [
  "mt-3 block min-h-[44px] w-full border border-foreground/25 bg-background px-3 py-2",
  "font-mono text-body text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const TEXTAREA_CLASS = [
  "mt-3 block w-full resize-none border border-foreground/25 bg-background px-3 py-2",
  "font-mono text-meta leading-relaxed text-foreground",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
].join(" ");

const LADDER_HEAD_CLASS =
  "border-t border-foreground/10 py-2 pr-4 text-left align-top font-mono text-label uppercase tracking-[0.12em] text-foreground/70";

const LADDER_CELL_CLASS =
  "border-t border-foreground/10 py-2 pr-4 align-top font-mono text-meta leading-relaxed text-foreground/80";

interface QArtScanCheckViewProps {
  state: ScanCheckState;
  hydrated: boolean;
  onVersion: (modules: number) => void;
  onPrintWidth: (printWidthMm: number) => void;
  onReset: () => void;
  onModulesText?: (text: string) => void;
  onWidthText?: (text: string) => void;
  versionRef?: { current: HTMLButtonElement | null };
}

export function QArtScanCheckView({
  state,
  hydrated,
  onVersion,
  onPrintWidth,
  onReset,
  onModulesText,
  onWidthText,
  versionRef,
}: QArtScanCheckViewProps) {
  const modulesText = state.modulesText ?? String(state.versionModules);
  const widthText = state.widthText ?? String(state.printWidthMm);
  const brief = buildPrintBrief(modulesText, widthText);
  const [copyHandoff] = useState(() => createPrintBriefCopyHandoff());
  const [copyPending, setCopyPending] = useState(false);
  const [copyOutcome, setCopyOutcome] = useState<{
    kind: PrintBriefCopyOutcome["kind"];
    note: string;
  } | null>(null);

  useEffect(() => () => copyHandoff.invalidate(), [copyHandoff]);

  const invalidateCopy = () => {
    copyHandoff.invalidate();
    setCopyPending(false);
    setCopyOutcome(null);
  };

  const changed =
    modulesText !== String(DEFAULT_VERSION_MODULES) ||
    widthText !== String(DEFAULT_PRINT_WIDTH_MM);

  const modulesError = brief.ok ? undefined : brief.errors.modules;
  const widthError = brief.ok ? undefined : brief.errors.width;
  const statusProblem = brief.ok
    ? null
    : (brief.errors.modules ??
      brief.errors.width ??
      "Enter the module count and the print width.");
  const selectedModules = brief.ok ? brief.check.versionModules : null;
  const selectedWidth = brief.ok ? brief.check.printWidthMm : null;
  const copyFeedback =
    copyOutcome && brief.ok && copyOutcome.note === brief.note
      ? copyOutcome
      : null;
  const copySuffix = !copyFeedback
    ? ""
    : copyFeedback.kind === "copied"
      ? " Sizing note copied."
      : " Clipboard unavailable — select the note and copy it yourself.";
  const statusText = brief.ok
    ? `${brief.check.statement}${copySuffix}`
    : (statusProblem ?? "");
  const ladderChecks = brief.ok
    ? QART_PRINT_WIDTHS_MM.map((printWidthMm) =>
        evaluateScanCheck(brief.check.versionModules, printWidthMm),
      )
    : [];
  const firstComfortableWidthMm =
    ladderChecks.find((check) => check.verdict === "comfortable")
      ?.printWidthMm ?? null;

  const handleCopy = () => {
    if (!brief.ok) return;
    const note = brief.note;
    const started = copyHandoff.copy(note, (outcome: PrintBriefCopyOutcome) => {
      setCopyPending(false);
      setCopyOutcome({ kind: outcome.kind, note });
    });
    if (started) setCopyPending(true);
  };

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Arithmetic, not a decode</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Pick a code version and a print width, or type the real numbers from
          a label. The check counts the modules plus a four-module quiet zone
          on each side, divides the print width across them, and compares the
          result with the studio&apos;s scannability bar. It reads no code,
          decodes nothing, and QArt is not public yet.
        </p>
      </div>

      <div className="grid gap-6 p-5 md:p-6 lg:grid-cols-2">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND_CLASS}>01 · Code version</legend>
          <p className={NOTE_CLASS}>Modules per side, before the quiet zone.</p>
          {hydrated ? (
            <>
              <div className="mt-4 flex flex-wrap gap-2">
                {QART_VERSION_MODULES.map((modules, index) => {
                  const selected = selectedModules === modules;
                  return (
                    <button
                      key={modules}
                      ref={index === 0 ? versionRef : undefined}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        invalidateCopy();
                        onVersion(modules);
                      }}
                      className={`${BUTTON_CLASS} ${selected ? SELECTED_CLASS : ""}`}
                    >
                      {modules} × {modules}
                    </button>
                  );
                })}
              </div>
              <label htmlFor="qart-modules" className="plastic-label mt-5 block">
                Module count
              </label>
              <input
                id="qart-modules"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                value={modulesText}
                aria-invalid={modulesError !== undefined}
                aria-describedby={
                  modulesError
                    ? "qart-modules-hint qart-modules-error"
                    : "qart-modules-hint"
                }
                onChange={(event) => {
                  invalidateCopy();
                  onModulesText?.(event.target.value);
                }}
                className={INPUT_CLASS}
              />
              <p id="qart-modules-hint" className={NOTE_CLASS}>
                Count the squares along one side of the symbol itself — the
                quiet-zone margin is not part of the count. Standard sides run
                21 to 177 modules in steps of four.
              </p>
              {modulesError ? (
                <p id="qart-modules-error" className={ERROR_CLASS}>
                  {modulesError}
                </p>
              ) : null}
            </>
          ) : (
            <p className={VALUE_CLASS}>
              {state.versionModules} × {state.versionModules} modules
            </p>
          )}
        </fieldset>

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND_CLASS}>02 · Print width</legend>
          <p className={NOTE_CLASS}>The width of the printed code in millimetres.</p>
          {hydrated ? (
            <>
              <div className="mt-4 flex flex-wrap gap-2">
                {QART_PRINT_WIDTHS_MM.map((printWidthMm) => {
                  const selected = selectedWidth === printWidthMm;
                  return (
                    <button
                      key={printWidthMm}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        invalidateCopy();
                        onPrintWidth(printWidthMm);
                      }}
                      className={`${BUTTON_CLASS} ${selected ? SELECTED_CLASS : ""}`}
                    >
                      {printWidthMm} mm
                    </button>
                  );
                })}
              </div>
              <label htmlFor="qart-width" className="plastic-label mt-5 block">
                Total width in mm
              </label>
              <input
                id="qart-width"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                value={widthText}
                aria-invalid={widthError !== undefined}
                aria-describedby={
                  widthError
                    ? "qart-width-hint qart-width-error"
                    : "qart-width-hint"
                }
                onChange={(event) => {
                  invalidateCopy();
                  onWidthText?.(event.target.value);
                }}
                className={INPUT_CLASS}
              />
              <p id="qart-width-hint" className={NOTE_CLASS}>
                The full printed width in millimetres, quiet-zone margin
                included — 33.75 or 33,75 both work.
              </p>
              {widthError ? (
                <p id="qart-width-error" className={ERROR_CLASS}>
                  {widthError}
                </p>
              ) : null}
            </>
          ) : (
            <p className={VALUE_CLASS}>{state.printWidthMm} mm</p>
          )}
        </fieldset>
      </div>

      <div className="border-t border-foreground/10 p-5 md:p-6">
        <p
          role="status"
          aria-live="polite"
          className="font-sans text-body leading-relaxed m-0 max-w-[62ch] min-h-[1.6em] text-foreground/80"
        >
          {statusText}
        </p>
        {brief.ok ? (
          <>
            <dl className="mt-5 grid gap-px border border-foreground/10 bg-foreground/10 sm:grid-cols-3">
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Module size</dt>
                <dd className={VALUE_CLASS}>{formatModuleMm(brief.check.moduleMm)}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>At 300 dpi</dt>
                <dd className={VALUE_CLASS}>{formatModulePx(brief.check.modulePx)}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Verdict</dt>
                <dd className={VALUE_CLASS}>{brief.check.verdictLabel}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Printed width</dt>
                <dd className={VALUE_CLASS}>{brief.currentWidthText}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Studio minimum</dt>
                <dd className={VALUE_CLASS}>{brief.minimumWidthText}</dd>
              </div>
              <div className="min-w-0 bg-background p-4">
                <dt className={LEGEND_CLASS}>Adjustment</dt>
                <dd className={VALUE_CLASS}>{brief.adjustmentText}</dd>
              </div>
            </dl>
            <div className="mt-6">
              <p className={LEGEND_CLASS}>Every catalogue width</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-0 border-collapse text-left">
                  <caption className="sr-only">
                    The scan-check verdict at each catalogue print width
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className={LADDER_HEAD_CLASS}>
                        Width
                      </th>
                      <th scope="col" className={LADDER_HEAD_CLASS}>
                        Module size
                      </th>
                      <th scope="col" className={LADDER_HEAD_CLASS}>
                        Verdict
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ladderChecks.map((check) => (
                      <tr key={check.printWidthMm}>
                        <td className={LADDER_CELL_CLASS}>
                          {check.printWidthMm} mm
                        </td>
                        <td className={LADDER_CELL_CLASS}>
                          {formatModuleMm(check.moduleMm)}
                        </td>
                        <td className={LADDER_CELL_CLASS}>
                          {check.verdictLabel}
                          {check.printWidthMm === firstComfortableWidthMm ? (
                            <span className="text-foreground">
                              {" — first comfortable width"}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={NOTE_CLASS}>
                {firstComfortableWidthMm === null
                  ? "None of the catalogue widths is comfortable for this version."
                  : `First comfortable width: ${firstComfortableWidthMm} mm.`}
              </p>
            </div>
            <div className="mt-6">
              <label htmlFor="qart-print-note" className="plastic-label">
                Sizing note
              </label>
              <p className={NOTE_CLASS}>
                Studio arithmetic for the printer, not a scan guarantee —
                test a physical proof. The note stays selectable if the
                clipboard refuses.
              </p>
              <textarea
                id="qart-print-note"
                readOnly
                rows={8}
                value={brief.note}
                onFocus={(event) => event.currentTarget.select()}
                className={TEXTAREA_CLASS}
              />
              {hydrated ? (
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={copyPending}
                  className={`${BUTTON_CLASS} mt-4`}
                >
                  {copyPending ? "Copying…" : "Copy the note"}
                </button>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      {hydrated && changed ? (
        <div className="border-t border-foreground/10 p-5 md:p-6">
          <button
            type="button"
            onClick={() => {
              invalidateCopy();
              onReset();
            }}
            className={BUTTON_CLASS}
          >
            Reset the check
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function QArtScanCheck() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [state, setState] = useState<ScanCheckState>(createScanCheckState);
  const versionRef = useRef<HTMLButtonElement | null>(null);

  const reset = () => {
    setState(resetScanCheckState());
    requestAnimationFrame(() => versionRef.current?.focus());
  };

  return (
    <QArtScanCheckView
      state={state}
      hydrated={hydrated}
      onVersion={(modules) => setState((current) => withVersion(current, modules))}
      onPrintWidth={(printWidthMm) =>
        setState((current) => withPrintWidth(current, printWidthMm))
      }
      onModulesText={(text) => setState((current) => withModulesText(current, text))}
      onWidthText={(text) => setState((current) => withWidthText(current, text))}
      onReset={reset}
      versionRef={versionRef}
    />
  );
}
