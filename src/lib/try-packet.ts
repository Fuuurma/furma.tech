import { HOME_PROJECTS } from "./home-projects";
import { portfolioExampleFor } from "./portfolio-examples";
import { siteOrigin } from "./site-origin";

export interface ProofSheetEntry {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly exampleAction: string | null;
  readonly caseUrl: string;
}

export function buildProofSheet(
  productIds: readonly string[],
): ProofSheetEntry[] {
  const selected = new Set(productIds);
  const origin = siteOrigin() ?? "";
  const entries: ProofSheetEntry[] = [];
  for (const project of HOME_PROJECTS) {
    if (!selected.has(project.id)) continue;
    const example = portfolioExampleFor(project.id);
    entries.push({
      id: project.id,
      name: project.name,
      status: project.status,
      exampleAction: example?.action ?? null,
      caseUrl: `${origin}${project.href}`,
    });
  }
  return entries;
}

export function buildTryPacket(productIds: readonly string[]): string {
  const selected = new Set(productIds);
  const origin = siteOrigin() ?? "";
  const lines = [
    "# Furma.tech — try packet",
    "",
    "A shortlist from the portfolio index, in catalogue order. Each entry",
    "carries its case page and, where one exists, the live product.",
    "",
  ];
  for (const project of HOME_PROJECTS) {
    if (!selected.has(project.id)) continue;
    const example = portfolioExampleFor(project.id);
    lines.push(
      `## ${project.name}`,
      "",
      project.description,
      "",
      `- Status: ${project.status}`,
      ...(example
        ? [`- Example: [${example.action}](${origin}${example.href})`]
        : []),
      `- Case page: ${origin}${project.href}`,
      ...(project.live ? [`- Live: ${project.live}`] : []),
      "",
    );
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
