import { STUDIO_DESCRIPTION } from "./metadata.ts";
import { CONTACT_EMAIL } from "./contact-mailto.ts";
import type { HomeProject } from "./home-projects.ts";
import type { PortfolioExample } from "./portfolio-examples.ts";

const CORE_ROUTES = [
  "/",
  "/#contact",
  "/portfolio",
  "/portfolio#examples",
  "/showcase",
  "/privacy",
] as const;

export function buildLlmsTxt(
  baseUrl: string,
  projects: readonly HomeProject[],
  exampleFor: (projectId: string) => PortfolioExample | undefined,
): string {
  const lines: string[] = [
    "# Furma.tech",
    "",
    `> ${STUDIO_DESCRIPTION}`,
    "",
    "## Core routes",
    "",
    ...CORE_ROUTES.map((route) => `- ${baseUrl}${route}`),
    `- Contact email: ${CONTACT_EMAIL}`,
    "",
    "## Advertised products",
  ];

  for (const project of projects) {
    const example = exampleFor(project.id);
    lines.push("");
    lines.push(`### ${project.name}`);
    lines.push(`- Status: ${project.status}`);
    lines.push(`- Category: ${project.category}`);
    lines.push(`- Description: ${project.description}`);
    lines.push(`- Canonical case URL: ${baseUrl}${project.href}`);
    if (example) {
      lines.push(`- Example URL: ${baseUrl}${example.href}`);
    }
    if (project.live) {
      lines.push(`- Live URL: ${project.live}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}
