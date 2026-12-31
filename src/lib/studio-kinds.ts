import type { HomeProject } from "./home-projects.ts";

export const STUDIO_KINDS = [
  { word: "games", categories: ["Games"] },
  {
    word: "tools",
    categories: ["AI Tools", "AI Evaluation", "Marketing", "Design Tools"],
  },
  { word: "social", categories: ["Social"] },
  { word: "civic tech", categories: ["Civic Tech"] },
] as const satisfies readonly { word: string; categories: readonly string[] }[];

export function projectsOfKind(
  projects: readonly HomeProject[],
  kind: number,
): ReadonlySet<number> {
  const categories: readonly string[] = STUDIO_KINDS[kind]?.categories ?? [];
  return new Set(
    projects.flatMap((project, index) =>
      categories.includes(project.category) ? [index] : [],
    ),
  );
}
