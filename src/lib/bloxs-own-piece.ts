import type { BloxsProvenanceRecord } from "@/lib/bloxs-provenance";

export type BloxsOwnPieceInput = Pick<
  BloxsProvenanceRecord,
  "piece" | "source" | "licence" | "mechanics" | "notTaken"
>;

export type BloxsOwnPieceVerdict = "ready" | "gaps";

export interface BloxsOwnPieceCheck {
  readonly verdict: BloxsOwnPieceVerdict;
  readonly gaps: readonly string[];
}

export const BLOXS_OWN_PIECE_LICENCE_GAP =
  "Licence must be named before anything is rebuilt";

export const BLOXS_OWN_PIECE_FOOTER =
  "_Your Bloxs provenance record — Furma.tech_";

const DISQUALIFYING_LICENCES: readonly string[] = [
  "unknown",
  "none",
  "n/a",
  "proprietary",
];

const PIECE_GAP = "Piece is missing";
const SOURCE_GAP = "Named source is missing";
const MECHANICS_GAP = "Mechanics studied are missing";
const NOT_TAKEN_GAP = "Deliberately not taken is missing";

function isBlank(value: string): boolean {
  return value.trim() === "";
}

function licenceIsNamed(licence: string): boolean {
  const normalized = licence.trim().toLowerCase();
  return normalized !== "" && !DISQUALIFYING_LICENCES.includes(normalized);
}

export function checkBloxsOwnPiece(
  input: BloxsOwnPieceInput,
): BloxsOwnPieceCheck {
  const gaps: string[] = [];
  if (isBlank(input.piece)) {
    gaps.push(PIECE_GAP);
  }
  if (isBlank(input.source)) {
    gaps.push(SOURCE_GAP);
  }
  if (!licenceIsNamed(input.licence)) {
    gaps.push(BLOXS_OWN_PIECE_LICENCE_GAP);
  }
  if (isBlank(input.mechanics)) {
    gaps.push(MECHANICS_GAP);
  }
  if (isBlank(input.notTaken)) {
    gaps.push(NOT_TAKEN_GAP);
  }
  return { verdict: gaps.length === 0 ? "ready" : "gaps", gaps };
}

export function buildBloxsOwnPieceMarkdown(input: BloxsOwnPieceInput): string {
  const piece = input.piece.trim();
  return [
    `# Bloxs piece: ${piece}`,
    "",
    `- **Piece:** ${piece}`,
    `- **Named source:** ${input.source.trim()}`,
    `- **Licence:** ${input.licence.trim()}`,
    `- **Mechanics studied:** ${input.mechanics.trim()}`,
    `- **Deliberately not taken:** ${input.notTaken.trim()}`,
    "",
    BLOXS_OWN_PIECE_FOOTER,
    "",
  ].join("\n");
}
