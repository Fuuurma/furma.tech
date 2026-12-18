import type { ContactInterest } from "@/lib/contact-link";
import {
  portfolioExampleFor,
  type PortfolioExampleId,
} from "@/lib/portfolio-examples";

export interface CommissionBrief {
  text: string;
  interest: ContactInterest;
}

const MAX_LENGTH = 2000;

function collapse(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function composeCommissionBrief(input: {
  goal: string;
  proofId?: PortfolioExampleId | null;
  timing?: string;
}): CommissionBrief | null {
  const goal = collapse(input.goal ?? "");
  if (!goal) return null;
  if (goal.length > MAX_LENGTH) return null;

  const timing = collapse(input.timing ?? "");
  const example =
    input.proofId != null
      ? portfolioExampleFor(input.proofId as string)
      : undefined;

  const lines = [goal];
  if (example) {
    lines.push(
      `Closest proof I looked at: ${example.projectName} — ${example.action} (${example.href})`,
    );
  }
  if (timing) {
    lines.push(`Timing on my side: ${timing}`);
  }

  const text = lines.join("\n");
  if (text.length > MAX_LENGTH) return null;

  return {
    text,
    interest: example ? example.projectId : "all",
  };
}
