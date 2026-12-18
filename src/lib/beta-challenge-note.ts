import { HOME_PROJECTS } from "./home-projects";

export type BetaChallengeProductId = "tic-tac-toe" | "gambit-deck";

const BETA_CHALLENGE_RULES: Record<BetaChallengeProductId, string> = {
  "tic-tac-toe":
    "Hold three pieces. Place a fourth and your oldest one vanishes.",
  "gambit-deck":
    "Draw a card, play it, and make the chess move it allows.",
};

function isBetaChallengeProductId(
  productId: string,
): productId is BetaChallengeProductId {
  return Object.prototype.hasOwnProperty.call(BETA_CHALLENGE_RULES, productId);
}

export function betaChallengeRuleFor(productId: string): string | null {
  if (!isBetaChallengeProductId(productId)) return null;
  return BETA_CHALLENGE_RULES[productId];
}

export function betaChallengeNote(productId: string): string | null {
  const project = HOME_PROJECTS.find((entry) => entry.id === productId);
  if (!project?.live) return null;
  const rule = betaChallengeRuleFor(productId);
  if (!rule) return null;
  return `${project.name} (${project.status}) — ${rule} Try the live beta: ${project.live}`;
}

export function ticTacToeChallengeNote(): string | null {
  return betaChallengeNote("tic-tac-toe");
}

export function gambitDeckChallengeNote(): string | null {
  return betaChallengeNote("gambit-deck");
}
