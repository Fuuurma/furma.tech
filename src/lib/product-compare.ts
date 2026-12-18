import { HOME_PROJECTS, liveUrlFor } from "./home-projects";
import { portfolioExampleFor } from "./portfolio-examples";

export const COMPARE_LIMIT = 3;
export const COMPARE_CONTACT_HREF = "/#contact";

export interface ProductCompareRow {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly caseHref: string;
  readonly liveHref: string | null;
  readonly exampleHref: string | null;
}

export const PRODUCT_COMPARE_ROWS: readonly ProductCompareRow[] =
  HOME_PROJECTS.map((project) => ({
    id: project.id,
    name: project.name,
    status: project.status,
    caseHref: project.href,
    liveHref: project.live ? liveUrlFor(project.id) : null,
    exampleHref: portfolioExampleFor(project.id)?.href ?? null,
  }));

export function compareRowFor(id: string): ProductCompareRow | undefined {
  return PRODUCT_COMPARE_ROWS.find((row) => row.id === id);
}

function inCatalogueOrder(ids: readonly string[]): readonly string[] {
  const wanted = new Set(ids);
  return PRODUCT_COMPARE_ROWS.filter((row) => wanted.has(row.id)).map(
    (row) => row.id,
  );
}

export interface CompareSelection {
  readonly selected: readonly string[];
  readonly refused: boolean;
}

export function toggleCompareSelection(
  selected: readonly string[],
  id: string,
): CompareSelection {
  const current = inCatalogueOrder(selected);
  if (!compareRowFor(id)) {
    return { selected: current, refused: false };
  }
  if (current.includes(id)) {
    return {
      selected: current.filter((selectedId) => selectedId !== id),
      refused: false,
    };
  }
  if (current.length >= COMPARE_LIMIT) {
    return { selected: current, refused: true };
  }
  return { selected: inCatalogueOrder([...current, id]), refused: false };
}

export function selectedCompareRows(
  selected: readonly string[],
): readonly ProductCompareRow[] {
  const wanted = new Set(selected);
  return PRODUCT_COMPARE_ROWS.filter((row) => wanted.has(row.id));
}
