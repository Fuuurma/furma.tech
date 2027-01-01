import type { OwnTextVersion } from "./qart-own-text";
import type { ScanCheck } from "./qart-scan-check";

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
