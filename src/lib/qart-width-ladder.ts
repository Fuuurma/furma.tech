import {
  DEFAULT_VERSION_MODULES,
  QART_PRINT_WIDTHS_MM,
  evaluateScanCheck,
  isQrModulesCount,
  type ScanCheck,
} from "./qart-scan-check";

export interface WidthLadder {
  readonly rows: readonly ScanCheck[];
  readonly firstComfortableWidthMm: number | null;
}

export function evaluateWidthLadder(versionModules: number): WidthLadder {
  const resolvedModules = isQrModulesCount(versionModules)
    ? versionModules
    : DEFAULT_VERSION_MODULES;
  const rows = QART_PRINT_WIDTHS_MM.map((printWidthMm) =>
    evaluateScanCheck(resolvedModules, printWidthMm),
  );
  const firstComfortableWidthMm =
    rows.find((check) => check.verdict === "comfortable")?.printWidthMm ?? null;
  return { rows, firstComfortableWidthMm };
}
