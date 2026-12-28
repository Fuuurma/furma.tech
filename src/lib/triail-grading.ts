export type TriailMark = "right" | "wrong" | "unsure" | null;

export interface TriailVerdict {
  readonly state: "incomplete" | "separating" | "not-separating";
  readonly headline: string;
  readonly detail: string;
}

export const TRIAIL_EXAMPLE = {
  question: "A €120 invoice includes 20% VAT. What is the VAT portion?",
  key: "€20 — the net is €100, so the VAT is €20.",
  answers: [
    { id: "a", label: "Answer A", text: "€20 — net €100, VAT €20." },
    { id: "b", label: "Answer B", text: "€24 — twenty per cent of €120." },
  ],
} as const;

export function evaluateTriailMarks(
  first: TriailMark,
  second: TriailMark,
): TriailVerdict {
  if (!first || !second) {
    return {
      state: "incomplete",
      headline: "Grade both answers.",
      detail: "A benchmark row is not evidence until every answer on it has a mark.",
    };
  }
  const separating =
    (first === "right" && second === "wrong") ||
    (first === "wrong" && second === "right");
  if (separating) {
    return {
      state: "separating",
      headline: "This question separates the two answers.",
      detail:
        "That is evidence on this sheet. It is still not a winner: one question cannot carry a model ranking.",
    };
  }
  return {
    state: "not-separating",
    headline: "This question does not separate them.",
    detail:
      first === "unsure" || second === "unsure"
        ? "An unsure mark stays visible; do not turn it into right or wrong."
        : "Both answers received the same mark, so this row adds no comparison.",
  };
}
