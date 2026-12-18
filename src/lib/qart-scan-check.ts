export const QUIET_ZONE_MODULES = 4;

export const MM_PER_INCH = 25.4;

export const PRINT_DPI = 300;

export const QART_VERSION_MODULES: readonly number[] = [21, 29, 37];

export const QART_PRINT_WIDTHS_MM: readonly number[] = [20, 30, 40, 50];

export const DEFAULT_VERSION_MODULES = 21;

export const DEFAULT_PRINT_WIDTH_MM = 30;

export const MODULE_MM_COMFORTABLE = 1;

export const MODULE_MM_TIGHT = 0.75;

export const QR_MODULES_MIN = 21;

export const QR_MODULES_MAX = 177;

export const QR_MODULES_STEP = 4;

export const MAX_PRINT_WIDTH_MM = 10000;

export type ScanVerdict = "comfortable" | "tight" | "too-small";

export interface VerdictBoundary {
  readonly moduleMm: number;
  readonly verdict: ScanVerdict;
}

export const SCAN_VERDICT_BOUNDARIES: readonly VerdictBoundary[] = [
  { moduleMm: 1.5, verdict: "comfortable" },
  { moduleMm: MODULE_MM_COMFORTABLE, verdict: "comfortable" },
  { moduleMm: 0.99, verdict: "tight" },
  { moduleMm: MODULE_MM_TIGHT, verdict: "tight" },
  { moduleMm: 0.74, verdict: "too-small" },
];

export const VERDICT_LABELS: Readonly<Record<ScanVerdict, string>> = {
  comfortable: "Comfortable",
  tight: "Tight",
  "too-small": "Too small",
};

export interface ScanCheckState {
  readonly versionModules: number;
  readonly printWidthMm: number;
  readonly modulesText?: string;
  readonly widthText?: string;
}

export interface ScanCheck {
  readonly versionModules: number;
  readonly totalModules: number;
  readonly printWidthMm: number;
  readonly moduleMm: number;
  readonly modulePx: number;
  readonly verdict: ScanVerdict;
  readonly verdictLabel: string;
  readonly statement: string;
}

export function totalModules(versionModules: number): number {
  return versionModules + QUIET_ZONE_MODULES * 2;
}

export function moduleSizeMm(printWidthMm: number, total: number): number {
  return printWidthMm / total;
}

export function moduleSizePx(moduleMm: number, dpi: number = PRINT_DPI): number {
  return (moduleMm / MM_PER_INCH) * dpi;
}

export function verdictFor(moduleMm: number): ScanVerdict {
  if (moduleMm >= MODULE_MM_COMFORTABLE) return "comfortable";
  if (moduleMm >= MODULE_MM_TIGHT) return "tight";
  return "too-small";
}

export function formatModuleMm(moduleMm: number): string {
  const rounded = moduleMm.toFixed(2);
  if (verdictFor(Number(rounded)) === verdictFor(moduleMm)) return `${rounded} mm`;
  const boundary =
    moduleMm >= MODULE_MM_TIGHT ? MODULE_MM_COMFORTABLE : MODULE_MM_TIGHT;
  return `< ${boundary.toFixed(2)} mm`;
}

export function formatModulePx(modulePx: number): string {
  return `${modulePx.toFixed(1)} px`;
}

export function evaluateScanCheck(versionModules: number, printWidthMm: number): ScanCheck {
  const total = totalModules(versionModules);
  const moduleMm = moduleSizeMm(printWidthMm, total);
  const modulePx = moduleSizePx(moduleMm);
  const verdict = verdictFor(moduleMm);
  const verdictLabel = VERDICT_LABELS[verdict];
  return {
    versionModules,
    totalModules: total,
    printWidthMm,
    moduleMm,
    modulePx,
    verdict,
    verdictLabel,
    statement:
      `${verdictLabel}: ${formatModuleMm(moduleMm)} per module ` +
      `(${formatModulePx(modulePx)} at ${PRINT_DPI} dpi) across ${total} modules, ` +
      "quiet zone included.",
  };
}

export function createScanCheckState(): ScanCheckState {
  return {
    versionModules: DEFAULT_VERSION_MODULES,
    printWidthMm: DEFAULT_PRINT_WIDTH_MM,
  };
}

export function resetScanCheckState(): ScanCheckState {
  return createScanCheckState();
}

export function withVersion(state: ScanCheckState, versionModules: number): ScanCheckState {
  if (!QART_VERSION_MODULES.includes(versionModules)) return state;
  const modulesText = String(versionModules);
  if (
    state.versionModules === versionModules &&
    (state.modulesText ?? String(state.versionModules)) === modulesText
  ) {
    return state;
  }
  return { ...state, versionModules, modulesText };
}

export function withPrintWidth(state: ScanCheckState, printWidthMm: number): ScanCheckState {
  if (!QART_PRINT_WIDTHS_MM.includes(printWidthMm)) return state;
  const widthText = String(printWidthMm);
  if (
    state.printWidthMm === printWidthMm &&
    (state.widthText ?? String(state.printWidthMm)) === widthText
  ) {
    return state;
  }
  return { ...state, printWidthMm, widthText };
}

export function isQrModulesCount(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= QR_MODULES_MIN &&
    value <= QR_MODULES_MAX &&
    (value - QR_MODULES_MIN) % QR_MODULES_STEP === 0
  );
}

export type FieldParse<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly message: string };

const MODULES_TEXT_PATTERN = /^\d+$/;
const WIDTH_TEXT_PATTERN = /^\d+([.,]\d{1,2})?$/;

function parseModulesText(modulesText: string): FieldParse<number> {
  const text = modulesText.trim();
  if (text === "") {
    return { ok: false, message: "Enter the module count — a whole number, like 37." };
  }
  if (!MODULES_TEXT_PATTERN.test(text)) {
    return { ok: false, message: "Module count must be a whole number, like 37." };
  }
  const value = Number(text);
  if (!isQrModulesCount(value)) {
    return {
      ok: false,
      message:
        "Standard QR sides run 21 to 177 modules in steps of four — " +
        "21, 25, 29, 33, 37 and so on.",
    };
  }
  return { ok: true, value };
}

function parseWidthText(widthText: string): FieldParse<number> {
  const text = widthText.trim();
  if (text === "") {
    return { ok: false, message: "Enter the printed width in millimetres." };
  }
  if (!WIDTH_TEXT_PATTERN.test(text)) {
    return {
      ok: false,
      message:
        "Width must be a number in millimetres with at most two decimals — " +
        "33.75 or 33,75.",
    };
  }
  const value = Number(text.replace(",", "."));
  if (!Number.isFinite(value) || value <= 0 || value > MAX_PRINT_WIDTH_MM) {
    return {
      ok: false,
      message: "Width must be above 0 mm and at most 10000 mm.",
    };
  }
  return { ok: true, value };
}

export function withModulesText(
  state: ScanCheckState,
  modulesText: string,
): ScanCheckState {
  if ((state.modulesText ?? String(state.versionModules)) === modulesText) {
    return state;
  }
  const parsed = parseModulesText(modulesText);
  return {
    ...state,
    modulesText,
    versionModules: parsed.ok ? parsed.value : state.versionModules,
  };
}

export function withWidthText(
  state: ScanCheckState,
  widthText: string,
): ScanCheckState {
  if ((state.widthText ?? String(state.printWidthMm)) === widthText) {
    return state;
  }
  const parsed = parseWidthText(widthText);
  return {
    ...state,
    widthText,
    printWidthMm: parsed.ok ? parsed.value : state.printWidthMm,
  };
}

export interface PrintBriefFieldErrors {
  readonly modules?: string;
  readonly width?: string;
}

export interface PrintBriefOk {
  readonly ok: true;
  readonly check: ScanCheck;
  readonly minimumWidthMm: number;
  readonly extraWidthMm: number;
  readonly needsEnlargement: boolean;
  readonly currentWidthText: string;
  readonly minimumWidthText: string;
  readonly extraWidthText: string;
  readonly adjustmentText: string;
  readonly pitchText: string;
  readonly note: string;
}

export type PrintBriefResult =
  | PrintBriefOk
  | { readonly ok: false; readonly errors: PrintBriefFieldErrors };

function formatWidthMm(mm: number): string {
  return `${mm.toFixed(2)} mm`;
}

export function buildPrintBrief(
  modulesText: string,
  widthText: string,
): PrintBriefResult {
  const modules = parseModulesText(modulesText);
  const width = parseWidthText(widthText);
  const errors: { modules?: string; width?: string } = {};
  if (!modules.ok) errors.modules = modules.message;
  if (!width.ok) errors.width = width.message;
  if (!modules.ok || !width.ok) return { ok: false, errors };

  const check = evaluateScanCheck(modules.value, width.value);
  const minimumWidthMm = check.totalModules * MODULE_MM_COMFORTABLE;
  const extraWidthMm = Math.max(0, minimumWidthMm - check.printWidthMm);
  const needsEnlargement = extraWidthMm > 0;
  const currentWidthText = formatWidthMm(check.printWidthMm);
  const minimumWidthText = formatWidthMm(minimumWidthMm);
  const extraWidthText = formatWidthMm(extraWidthMm);
  const adjustmentText = needsEnlargement
    ? `Grow by ${extraWidthText}`
    : "No enlargement needed";
  const pitchText = formatModuleMm(check.moduleMm);
  const note = [
    "QArt print sizing — studio arithmetic, not a scan guarantee.",
    `Symbol: ${check.versionModules} × ${check.versionModules} modules, ` +
      `with a four-module quiet-zone margin on each side — ` +
      `${check.totalModules} modules across the print.`,
    `Width: ${currentWidthText} printed, pitch ${pitchText} per module.`,
    `Verdict: ${check.verdictLabel}. Studio minimum ${minimumWidthText} — ` +
      `${adjustmentText.charAt(0).toLowerCase()}${adjustmentText.slice(1)}.`,
    "Test a physical proof before the print run.",
  ].join("\n");

  return {
    ok: true,
    check,
    minimumWidthMm,
    extraWidthMm,
    needsEnlargement,
    currentWidthText,
    minimumWidthText,
    extraWidthText,
    adjustmentText,
    pitchText,
    note,
  };
}

export interface PrintBriefClipboard {
  writeText(text: string): Promise<void>;
}

export type PrintBriefCopyOutcome =
  | { readonly kind: "copied" }
  | { readonly kind: "manual" };

export interface PrintBriefCopyHandoff {
  copy(
    text: string,
    onOutcome: (outcome: PrintBriefCopyOutcome) => void,
  ): boolean;
  invalidate(): void;
}

function browserClipboard(): PrintBriefClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

export function createPrintBriefCopyHandoff(
  getClipboard: () => PrintBriefClipboard | null | undefined = browserClipboard,
): PrintBriefCopyHandoff {
  let generation = 0;
  let writing = false;
  return {
    copy(text, onOutcome) {
      if (writing) return false;
      writing = true;
      const ticket = generation;
      const settle = (outcome: PrintBriefCopyOutcome) => {
        writing = false;
        if (ticket === generation) onOutcome(outcome);
      };
      let clipboard: PrintBriefClipboard | null | undefined;
      try {
        clipboard = getClipboard();
      } catch {
        clipboard = undefined;
      }
      if (!clipboard || typeof clipboard.writeText !== "function") {
        settle({ kind: "manual" });
        return false;
      }
      let pending: Promise<void>;
      try {
        pending = clipboard.writeText(text);
      } catch {
        settle({ kind: "manual" });
        return false;
      }
      void Promise.resolve(pending).then(
        () => settle({ kind: "copied" }),
        () => settle({ kind: "manual" }),
      );
      return true;
    },
    invalidate() {
      generation += 1;
    },
  };
}
