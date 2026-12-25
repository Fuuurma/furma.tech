import {
  classifyDelay,
  type RenfePatternEvaluation,
  type RenfeTimeParse,
} from "./renfe-times-pattern.ts";

function delayText(delayMinutes: number): string {
  const kind = classifyDelay(delayMinutes);
  if (kind === "on-time") return "on time (0 min)";
  if (kind === "early") return `${Math.abs(delayMinutes)} min early`;
  return `${delayMinutes} min late`;
}

function verdictSentence(
  result: RenfePatternEvaluation,
  budgetMinutes: number,
): string {
  const unknownLine =
    result.unknownCount === 0
      ? ""
      : ` ${result.unknownCount} ${
          result.unknownCount === 1 ? "line has" : "lines have"
        } no observed time.`;
  if (result.verdict === "unknown") {
    return `The pattern is unknown — no line has an observed time, so a ${budgetMinutes}-minute budget cannot be judged.`;
  }
  if (result.verdict === "all-within") {
    return `Every observed line fits the ${budgetMinutes}-minute delay you can absorb.${unknownLine}`;
  }
  if (result.verdict === "all-over") {
    return `Every observed line is over the ${budgetMinutes}-minute delay you can absorb.${unknownLine}`;
  }
  return `${result.overBudgetCount} of ${result.knownCount} observed lines are over the ${budgetMinutes}-minute delay you can absorb.${unknownLine}`;
}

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
