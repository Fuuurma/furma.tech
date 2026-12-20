import { HOME_PROJECTS, type HomeProject } from "./home-projects";
import { portfolioExampleFor, type PortfolioExample } from "./portfolio-examples";

export const SHOWCASE_CIRCUIT_STORAGE_KEY = "furma-showcase-circuit";

export type ShowcaseCircuitStepState = "done" | "current" | "unvisited";

export interface ShowcaseCircuitStep {
  readonly id: string;
  readonly name: string;
  readonly action: string;
  readonly href: string;
}

export function buildShowcaseCircuitSteps(
  projects: readonly HomeProject[],
  exampleFor: (projectId: string) => PortfolioExample | undefined,
): ShowcaseCircuitStep[] {
  const steps: ShowcaseCircuitStep[] = [];
  for (const project of projects) {
    const example = exampleFor(project.id);
    if (!example) continue;
    steps.push({
      id: project.id,
      name: project.name,
      action: example.action,
      href: example.href,
    });
  }
  return steps;
}

export const SHOWCASE_CIRCUIT_STEPS: readonly ShowcaseCircuitStep[] =
  buildShowcaseCircuitSteps(HOME_PROJECTS, portfolioExampleFor);

const STEP_IDS: ReadonlySet<string> = new Set(
  SHOWCASE_CIRCUIT_STEPS.map((step) => step.id),
);

export function normalizeCircuitProgress(opened: readonly unknown[]): string[] {
  const wanted = new Set<string>();
  for (const id of opened) {
    if (typeof id === "string" && STEP_IDS.has(id)) wanted.add(id);
  }
  return SHOWCASE_CIRCUIT_STEPS.filter((step) => wanted.has(step.id)).map(
    (step) => step.id,
  );
}

export function parseCircuitProgress(raw: unknown): string[] {
  if (typeof raw !== "string" || raw.length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  if (!parsed.every((item) => typeof item === "string")) return [];
  return normalizeCircuitProgress(parsed);
}

export function serializeCircuitProgress(opened: readonly string[]): string {
  return JSON.stringify(normalizeCircuitProgress(opened));
}

export function isCircuitComplete(opened: readonly string[]): boolean {
  return (
    SHOWCASE_CIRCUIT_STEPS.length > 0 &&
    normalizeCircuitProgress(opened).length === SHOWCASE_CIRCUIT_STEPS.length
  );
}

export function nextCircuitStepId(opened: readonly string[]): string | null {
  const done = new Set(normalizeCircuitProgress(opened));
  return SHOWCASE_CIRCUIT_STEPS.find((step) => !done.has(step.id))?.id ?? null;
}
