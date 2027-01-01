import type { OwnTextVersion } from "./qart-own-text";
import type { ScanCheck } from "./qart-scan-check";

const LABEL_CONTROL_CHARACTERS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

export function isQArtVerdictLabelSafe(text: string): boolean {
  return (
    text === text.toWellFormed() && !LABEL_CONTROL_CHARACTERS.test(text)
  );
}

export const QART_VERDICT_PARAGRAPHS = {
  comfortable:
    "I checked my own label on the QArt page: the honest print verdict was comfortable.",
  tight:
    "I checked my own label on the QArt page: the honest print verdict was tight.",
  "too-small":
    "I checked my own label on the QArt page: the honest print verdict was too small.",
} as const;

export function composeQArtVerdictParagraph(
  derived: OwnTextVersion,
  check: ScanCheck | null,
): string | null {
  if (derived.kind !== "version" || check === null) return null;
  return QART_VERDICT_PARAGRAPHS[check.verdict] ?? null;
}
