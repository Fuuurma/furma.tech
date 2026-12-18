import { HOME_PROJECTS } from "./home-projects";
import { portfolioExampleFor } from "./portfolio-examples";

export interface ProofSheetEntry {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly action: string;
  readonly path: string;
}

export interface ProofSheet {
  readonly entries: readonly ProofSheetEntry[];
}

export function buildProofSheet(
  selectedSlugs: readonly string[],
): ProofSheet | null {
  const selected = new Set(selectedSlugs);
  const entries = HOME_PROJECTS.filter((project) =>
    selected.has(project.id),
  ).map((project) => ({
    id: project.id,
    name: project.name,
    status: project.status,
    action: portfolioExampleFor(project.id)?.action ?? project.description,
    path: project.href,
  }));
  if (entries.length === 0) {
    return null;
  }
  return { entries };
}
