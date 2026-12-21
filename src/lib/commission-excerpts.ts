import {
  composeCommissionBrief,
  type CommissionBrief,
} from "@/lib/commission-brief";
import type { PortfolioExampleId } from "@/lib/portfolio-examples";

export const EXCERPT_SOURCE_LIMIT = 12000;
export const EXCERPT_PASSAGE_LIMIT = 40;
export const EXCERPT_GOAL_LIMIT = 2000;

export interface ExcerptPassage {
  readonly id: string;
  readonly index: number;
  readonly text: string;
}

export type ExcerptSource =
  | { readonly kind: "empty" }
  | { readonly kind: "ready"; readonly passages: readonly ExcerptPassage[] }
  | {
      readonly kind: "error";
      readonly reason: "source-too-long" | "too-many-passages";
      readonly message: string;
    };

function excerptBlocks(raw: string): string[] {
  const blocks: string[] = [];
  let lines: string[] = [];
  for (const line of raw.replace(/\r\n?/g, "\n").split("\n")) {
    if (line.trim() === "") {
      if (lines.length > 0) {
        blocks.push(lines.join("\n").trim());
        lines = [];
      }
    } else {
      lines.push(line);
    }
  }
  if (lines.length > 0) blocks.push(lines.join("\n").trim());
  return blocks.filter((block) => block !== "");
}

export function readExcerptSource(raw: string): ExcerptSource {
  const normalized = raw.replace(/\r\n?/g, "\n");
  if (normalized.trim() === "") return { kind: "empty" };
  if (normalized.length > EXCERPT_SOURCE_LIMIT) {
    return {
      kind: "error",
      reason: "source-too-long",
      message: `This brief is ${normalized.length.toLocaleString("en-US")} characters; the picker takes up to ${EXCERPT_SOURCE_LIMIT.toLocaleString("en-US")}. Cut it down and paste it again.`,
    };
  }
  const blocks = excerptBlocks(normalized);
  if (blocks.length > EXCERPT_PASSAGE_LIMIT) {
    return {
      kind: "error",
      reason: "too-many-passages",
      message: `This brief has ${blocks.length} passages; the picker takes up to ${EXCERPT_PASSAGE_LIMIT}. Group some paragraphs and paste it again.`,
    };
  }
  return {
    kind: "ready",
    passages: blocks.map((text, index) => ({
      id: `excerpt-${index + 1}`,
      index,
      text,
    })),
  };
}

export function selectedExcerptPassages(
  source: ExcerptSource,
  selectedIds: readonly string[],
): readonly ExcerptPassage[] {
  if (source.kind !== "ready") return [];
  const selected = new Set(selectedIds);
  return source.passages.filter((passage) => selected.has(passage.id));
}

export function selectedExcerptGoal(
  source: ExcerptSource,
  selectedIds: readonly string[],
): string {
  return selectedExcerptPassages(source, selectedIds)
    .map((passage) => passage.text)
    .join("\n\n");
}

export function applyExcerptGoal(
  existingGoal: string,
  proposedGoal: string,
  keepExisting: boolean,
): string {
  const proposed = proposedGoal.trim();
  const existing = existingGoal.trim();
  if (!proposed) return existingGoal;
  if (!keepExisting || !existing) return proposed;
  return `${existing}\n\n${proposed}`;
}

export type ExcerptPreview =
  | { readonly kind: "empty" }
  | {
      readonly kind: "over-limit";
      readonly goalLength: number;
      readonly limit: number;
    }
  | {
      readonly kind: "ready";
      readonly brief: CommissionBrief;
      readonly length: number;
    };

export function previewExcerptGoal(input: {
  goal: string;
  proofId?: PortfolioExampleId | null;
  timing?: string;
}): ExcerptPreview {
  const brief = composeCommissionBrief({
    goal: input.goal,
    proofId: input.proofId ?? null,
    timing: input.timing ?? "",
  });
  if (brief) return { kind: "ready", brief, length: brief.text.length };
  const goal = input.goal.trim().replace(/\s+/g, " ");
  if (!goal) return { kind: "empty" };
  return {
    kind: "over-limit",
    goalLength: goal.length,
    limit: EXCERPT_GOAL_LIMIT,
  };
}

export type ExcerptApply =
  | { readonly kind: "empty" }
  | {
      readonly kind: "over-limit";
      readonly goalLength: number;
      readonly limit: number;
    }
  | {
      readonly kind: "consent";
      readonly goal: string;
      readonly brief: CommissionBrief;
    }
  | {
      readonly kind: "ready";
      readonly goal: string;
      readonly brief: CommissionBrief;
    };

export function excerptApply(input: {
  existingGoal: string;
  source: ExcerptSource;
  selectedIds: readonly string[];
  keepExisting: boolean;
  proofId?: PortfolioExampleId | null;
  timing?: string;
  previewEdited: boolean;
  replaceEditedPreview: boolean;
}): ExcerptApply {
  const proposed = selectedExcerptGoal(input.source, input.selectedIds);
  if (!proposed.trim()) return { kind: "empty" };
  const goal = applyExcerptGoal(
    input.existingGoal,
    proposed,
    input.keepExisting,
  );
  const preview = previewExcerptGoal({
    goal,
    proofId: input.proofId ?? null,
    timing: input.timing ?? "",
  });
  if (preview.kind === "empty") return { kind: "empty" };
  if (preview.kind === "over-limit") {
    return {
      kind: "over-limit",
      goalLength: preview.goalLength,
      limit: preview.limit,
    };
  }
  if (input.previewEdited && !input.replaceEditedPreview) {
    return { kind: "consent", goal, brief: preview.brief };
  }
  return { kind: "ready", goal, brief: preview.brief };
}
