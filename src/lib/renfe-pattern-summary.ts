import {
  delayText,
  verdictSentence,
  type RenfePatternEvaluation,
  type RenfeTimeParse,
} from "./renfe-times-pattern.ts";

export function formatRenfePatternSummary(
  parsed: RenfeTimeParse,
  result: RenfePatternEvaluation,
  budgetMinutes: number,
): string {
  const lines: string[] = [
    `Delay budget: ${budgetMinutes} min`,
    `Known lines: ${result.knownCount}`,
    `Unknown lines: ${result.unknownCount}`,
  ];
  if (parsed.invalidCount > 0) {
    lines.push(`Invalid lines left out: ${parsed.invalidCount}`);
  }
  lines.push("");
  lines.push(verdictSentence(result, budgetMinutes));
  lines.push("");
  lines.push(
    `Median delay: ${
      result.medianDelayMinutes === null
        ? "unknown"
        : delayText(result.medianDelayMinutes)
    }`,
  );
  lines.push(
    `Worst delay: ${
      result.worstDelayMinutes === null
        ? "unknown"
        : delayText(result.worstDelayMinutes)
    }`,
  );
  lines.push("");
  lines.push(
    "Local arithmetic on pasted times only — no live feed, no service claim, nothing persisted.",
  );
  return lines.join("\n");
}
