export interface BloxsProvenanceRecord {
  readonly id: string;
  readonly piece: string;
  readonly source: string;
  readonly licence: string;
  readonly mechanics: string;
  readonly notTaken: string;
  readonly rebuilt: string;
}

export const BLOXS_SAMPLE_DISCLAIMER =
  "Illustrative samples, not catalogue entries: each record shows how provenance travels with a piece.";

export const BLOXS_PROVENANCE_SAMPLES: readonly BloxsProvenanceRecord[] = [
  {
    id: "dialog-focus",
    piece: "Dialog",
    source: "Radix Primitives",
    licence: "MIT",
    mechanics:
      "Trapping focus inside the open panel, closing on Escape, and returning focus to the trigger.",
    notTaken: "The portal layering system and its animation primitives.",
    rebuilt:
      "Rebuilt on the native dialog element with one open state owned by the page.",
  },
  {
    id: "command-list",
    piece: "Command menu",
    source: "cmdk",
    licence: "MIT",
    mechanics: "Ranking one list while typing and moving focus with the arrow keys.",
    notTaken: "The async loading pipeline and its server helpers.",
    rebuilt:
      "Rebuilt as a controlled input over a filtered list, with focus handled by the list itself.",
  },
  {
    id: "toast-stack",
    piece: "Toast",
    source: "Sonner",
    licence: "MIT",
    mechanics:
      "Stacking messages so one expanded toast collapses the rest into a summary.",
    notTaken: "The swipe-to-dismiss gesture and its velocity heuristics.",
    rebuilt:
      "Rebuilt as a fixed live region with a bounded queue and one dismiss control.",
  },
];

export function bloxsProvenanceById(
  id: string,
): BloxsProvenanceRecord | undefined {
  return BLOXS_PROVENANCE_SAMPLES.find((record) => record.id === id);
}
