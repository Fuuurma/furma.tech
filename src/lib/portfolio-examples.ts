import { HOME_PROJECTS, type HomeProject } from "./home-projects";

export type PortfolioExampleId =
  | "tic-tac-toe"
  | "gambit-deck"
  | "burned"
  | "benxer"
  | "triail"
  | "qart"
  | "bloxs"
  | "linkup"
  | "putarenfe";

export const PORTFOLIO_EXAMPLES_INDEX_HREF = "/portfolio#examples";

const EXAMPLE_ACTIONS: Record<PortfolioExampleId, string> = {
  "tic-tac-toe": "make the fourth move",
  "gambit-deck": "play a card",
  burned: "burn a word",
  benxer: "choose what matters",
  triail: "pick the right answer",
  qart: "scan a painting",
  bloxs: "approve a change",
  linkup: "meet a stranger",
  putarenfe: "send a train",
};

export interface PortfolioExampleNext {
  readonly projectId: PortfolioExampleId | null;
  readonly projectName: string | null;
  readonly action: string | null;
  readonly href: string;
  readonly label: string;
}

export interface PortfolioExample {
  readonly projectId: PortfolioExampleId;
  readonly projectName: string;
  readonly action: string;
  readonly href: string;
  readonly next: PortfolioExampleNext;
}

function isExampleId(id: string): id is PortfolioExampleId {
  return Object.prototype.hasOwnProperty.call(EXAMPLE_ACTIONS, id);
}

function buildExamples(): readonly PortfolioExample[] {
  const projects = HOME_PROJECTS.filter(
    (project): project is HomeProject & { id: PortfolioExampleId } =>
      isExampleId(project.id),
  );
  if (projects.length !== Object.keys(EXAMPLE_ACTIONS).length) {
    throw new Error("portfolio examples: every example must exist in HOME_PROJECTS");
  }
  return projects.map((project, index) => {
    const nextProject = projects[index + 1];
    const action = EXAMPLE_ACTIONS[project.id];
    const next: PortfolioExampleNext = nextProject
      ? {
          projectId: nextProject.id,
          projectName: nextProject.name,
          action: EXAMPLE_ACTIONS[nextProject.id],
          href: `${nextProject.href}#example`,
          label: `Next: ${nextProject.name} — ${EXAMPLE_ACTIONS[nextProject.id]}`,
        }
      : {
          projectId: null,
          projectName: null,
          action: null,
          href: PORTFOLIO_EXAMPLES_INDEX_HREF,
          label: "Back to the examples index",
        };
    return {
      projectId: project.id,
      projectName: project.name,
      action,
      href: `${project.href}#example`,
      next,
    };
  });
}

export const PORTFOLIO_EXAMPLES: readonly PortfolioExample[] = buildExamples();

export function portfolioExampleFor(
  projectId: string,
): PortfolioExample | undefined {
  return PORTFOLIO_EXAMPLES.find((example) => example.projectId === projectId);
}
