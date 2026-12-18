import { HOME_PROJECTS, liveUrlFor } from "./home-projects";

export const GAMBIT_CHALLENGE_RULE = "Draw a card. Play the move it allows.";

export function buildGambitChallengeNote(): string {
  const project = HOME_PROJECTS.find((entry) => entry.id === "gambit-deck");
  if (project === undefined) {
    throw new Error(
      'buildGambitChallengeNote: "gambit-deck" is not in HOME_PROJECTS',
    );
  }
  const heading = `${project.name} (${project.status})`;
  const url = liveUrlFor("gambit-deck");
  return `${heading} — ${GAMBIT_CHALLENGE_RULE} Try the live beta: ${url}`;
}
