import { HOME_PROJECTS } from "./home-projects";
import { portfolioExampleFor } from "./portfolio-examples";

const SITE_ORIGIN = "https://furma.tech";

export function buildTryPacket(productIds: readonly string[]): string {
  const selected = new Set(productIds);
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
        ? [`- Example: [${example.action}](${SITE_ORIGIN}${example.href})`]
        : []),
      `- Case page: ${SITE_ORIGIN}${project.href}`,
      ...(project.live ? [`- Live: ${project.live}`] : []),
      "",
    );
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
