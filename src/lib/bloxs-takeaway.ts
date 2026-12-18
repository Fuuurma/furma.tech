import {
  BLOXS_SAMPLE_DISCLAIMER,
  type BloxsProvenanceRecord,
} from "./bloxs-provenance";

const FALLBACK_BRIEF = [
  "# Bloxs",
  "",
  `> ${BLOXS_SAMPLE_DISCLAIMER}`,
  "",
  "_No piece record was available for this brief._",
  "",
].join("\n");

function text(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

export function buildBloxsTakeaway(
  record: BloxsProvenanceRecord | null | undefined,
): string {
  if (!record) return FALLBACK_BRIEF;
  const piece = text(record.piece);
  if (!piece) return FALLBACK_BRIEF;

  const source = text(record.source);
  const licence = text(record.licence);
  const namedSource = [source, licence && `(${licence})`]
    .filter(Boolean)
    .join(" ");
  const bullets: string[] = [];
  if (namedSource) bullets.push(`- **Named source:** ${namedSource}`);
  const mechanics = text(record.mechanics);
  if (mechanics) bullets.push(`- **Mechanics studied:** ${mechanics}`);
  const notTaken = text(record.notTaken);
  if (notTaken) bullets.push(`- **Deliberately not taken:** ${notTaken}`);
  const rebuilt = text(record.rebuilt);
  if (rebuilt) bullets.push(`- **Rebuilt:** ${rebuilt}`);

  return [
    `# Bloxs piece: ${piece}`,
    "",
    ...bullets,
    "",
    `> ${BLOXS_SAMPLE_DISCLAIMER}`,
    "",
    "_Bloxs provenance brief — Furma.tech_",
    "",
  ].join("\n");
}
