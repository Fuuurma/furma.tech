import {
  FIT_CHECK_QUESTIONS,
  type FitAnswers,
  type FitRecommendation,
} from "./fit-check";
import {
  PORTFOLIO_EXAMPLES,
  type PortfolioExampleId,
} from "./portfolio-examples";

export interface CommissionHandoff {
  readonly goal: string;
  readonly proofId: PortfolioExampleId;
}

const CONTACT_ANCHOR = "#contact";
const GOAL_PREFIX = "My job: ";
const GOAL_SEPARATOR = "; ";
const ANSWER_IDS: readonly (keyof FitAnswers)[] = [
  "need",
  "material",
  "readiness",
];

function optionLabel(
  questionId: keyof FitAnswers,
  value: string,
): string | null {
  const question = FIT_CHECK_QUESTIONS.find((entry) => entry.id === questionId);
  const option = question?.options.find((entry) => entry.value === value);
  return option?.label ?? null;
}

export function commissionHandoffFromAnswers(
  answers: FitAnswers,
  recommendation: FitRecommendation,
): CommissionHandoff {
  const labels = ANSWER_IDS.map((questionId) =>
    optionLabel(questionId, answers[questionId]),
  ).filter((label): label is string => label !== null);
  return {
    goal: `${GOAL_PREFIX}${labels.join(GOAL_SEPARATOR)}`,
    proofId: recommendation.projectId,
  };
}

export function commissionHandoffHref(handoff: CommissionHandoff): string {
  return `/#contact?commission=${encodeURIComponent(handoff.goal)}&proof=${handoff.proofId}`;
}

function anchorParams(hash: string): URLSearchParams | null {
  if (!hash.startsWith(`${CONTACT_ANCHOR}?`)) return null;
  return new URLSearchParams(hash.slice(CONTACT_ANCHOR.length + 1));
}

function isExampleId(value: string): value is PortfolioExampleId {
  return PORTFOLIO_EXAMPLES.some((example) => example.projectId === value);
}

export function commissionHandoffFromHash(
  hash: string,
): CommissionHandoff | null {
  const params = anchorParams(hash);
  if (!params) return null;
  const goal = params.get("commission");
  const proofId = params.get("proof");
  if (goal === null || proofId === null) return null;
  if (goal.trim() === "") return null;
  if (!isExampleId(proofId)) return null;
  return { goal, proofId };
}
