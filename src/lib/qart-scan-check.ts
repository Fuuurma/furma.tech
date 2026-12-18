export const QUIET_ZONE_MODULES = 4;

export const MM_PER_INCH = 25.4;

export const PRINT_DPI = 300;

export const QART_VERSION_MODULES: readonly number[] = [21, 29, 37];

export const QART_PRINT_WIDTHS_MM: readonly number[] = [20, 30, 40, 50];

export const DEFAULT_VERSION_MODULES = 21;

export const DEFAULT_PRINT_WIDTH_MM = 30;

export const MODULE_MM_COMFORTABLE = 1;

export const MODULE_MM_TIGHT = 0.75;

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
  return `${moduleMm.toFixed(2)} mm`;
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
  if (state.versionModules === versionModules) return state;
  return { ...state, versionModules };
}

export function withPrintWidth(state: ScanCheckState, printWidthMm: number): ScanCheckState {
  if (!QART_PRINT_WIDTHS_MM.includes(printWidthMm)) return state;
  if (state.printWidthMm === printWidthMm) return state;
  return { ...state, printWidthMm };
}
