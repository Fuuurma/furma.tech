"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_PRINT_WIDTH_MM,
  DEFAULT_VERSION_MODULES,
  QART_PRINT_WIDTHS_MM,
  QART_VERSION_MODULES,
  createScanCheckState,
  evaluateScanCheck,
  formatModuleMm,
  formatModulePx,
  resetScanCheckState,
  withPrintWidth,
  withVersion,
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
].join(" ");

const SELECTED_CLASS =
  "border-foreground bg-foreground/10 ring-1 ring-foreground ring-inset";

const LEGEND_CLASS = "plastic-label m-0 p-0 text-foreground/60";

const NOTE_CLASS = "font-mono text-meta leading-relaxed m-0 mt-2 text-foreground/60";

const VALUE_CLASS = "font-sans text-body font-semibold tracking-tight m-0 mt-2";

interface QArtScanCheckViewProps {
  state: ScanCheckState;
  hydrated: boolean;
  onVersion: (modules: number) => void;
  onPrintWidth: (printWidthMm: number) => void;
  onReset: () => void;
  versionRef?: { current: HTMLButtonElement | null };
}

export function QArtScanCheckView({
  state,
  hydrated,
  onVersion,
  onPrintWidth,
  onReset,
  versionRef,
}: QArtScanCheckViewProps) {
  const check = evaluateScanCheck(state.versionModules, state.printWidthMm);
  const changed =
    state.versionModules !== DEFAULT_VERSION_MODULES ||
    state.printWidthMm !== DEFAULT_PRINT_WIDTH_MM;

  return (
    <div className="mt-10 border border-foreground/10">
      <div className="border-b border-foreground/10 p-5 md:p-6">
        <p className="plastic-label m-0">Arithmetic, not a decode</p>
        <p className="plastic-paragraph m-0 mt-3 max-w-[62ch] text-foreground/80">
          Pick a code version and a print width. The check counts the modules
          plus a four-module quiet zone on each side, divides the print width
          across them, and compares the result with the studio&apos;s
          scannability bar. It reads no code, decodes nothing, and QArt is
          not public yet.
        </p>
      </div>

      <div className="grid gap-6 p-5 md:p-6 lg:grid-cols-2">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className={LEGEND_CLASS}>01 · Code version</legend>
          <p className={NOTE_CLASS}>Modules per side, before the quiet zone.</p>
          {hydrated ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {QART_VERSION_MODULES.map((modules, index) => {
                const selected = state.versionModules === modules;
                return (
                  <button
                    key={modules}
                    ref={index === 0 ? versionRef : undefined}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onVersion(modules)}
                    className={`${BUTTON_CLASS} ${selected ? SELECTED_CLASS : ""}`}
                  >
                    {modules} × {modules}
                  </button>
                );
              })}
            </div>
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
            <div className="mt-4 flex flex-wrap gap-2">
              {QART_PRINT_WIDTHS_MM.map((printWidthMm) => {
                const selected = state.printWidthMm === printWidthMm;
                return (
                  <button
                    key={printWidthMm}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onPrintWidth(printWidthMm)}
                    className={`${BUTTON_CLASS} ${selected ? SELECTED_CLASS : ""}`}
                  >
                    {printWidthMm} mm
                  </button>
                );
              })}
            </div>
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
          {check.statement}
        </p>
        <dl className="mt-5 grid gap-px border border-foreground/10 bg-foreground/10 sm:grid-cols-3">
          <div className="min-w-0 bg-background p-4">
            <dt className={LEGEND_CLASS}>Module size</dt>
            <dd className={VALUE_CLASS}>{formatModuleMm(check.moduleMm)}</dd>
          </div>
          <div className="min-w-0 bg-background p-4">
            <dt className={LEGEND_CLASS}>At 300 dpi</dt>
            <dd className={VALUE_CLASS}>{formatModulePx(check.modulePx)}</dd>
          </div>
          <div className="min-w-0 bg-background p-4">
            <dt className={LEGEND_CLASS}>Verdict</dt>
            <dd className={VALUE_CLASS}>{check.verdictLabel}</dd>
          </div>
        </dl>
      </div>

      {hydrated && changed ? (
        <div className="border-t border-foreground/10 p-5 md:p-6">
          <button type="button" onClick={onReset} className={BUTTON_CLASS}>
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
      onReset={reset}
      versionRef={versionRef}
    />
  );
}
