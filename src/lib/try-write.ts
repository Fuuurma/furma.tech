import {
  portfolioExampleFor,
  type PortfolioExample,
  type PortfolioExampleId,
} from "./portfolio-examples";

export interface TryWriteContext {
  readonly interest: PortfolioExampleId;
  readonly tried: PortfolioExampleId;
  readonly line: string;
}

export const MAX_TRY_WRITE_SLUG_LENGTH = 64;

export function buildTryWrite(
  example: PortfolioExample,
): TryWriteContext | undefined {
  return tryWriteForProjectId(example.projectId);
}

export function tryWriteForProjectId(
  projectId: string,
): TryWriteContext | undefined {
  const example = portfolioExampleFor(projectId);
  if (!example) return undefined;
  return {
    interest: example.projectId,
    tried: example.projectId,
    line: `I tried the ${example.projectName} example: ${example.action}.`,
  };
}

export function normalizeTryWriteSlug(
  raw: unknown,
): PortfolioExampleId | undefined {
  if (typeof raw !== "string") return undefined;
  if (!raw || raw.length > MAX_TRY_WRITE_SLUG_LENGTH) return undefined;
  return portfolioExampleFor(raw)?.projectId;
}

export function tryWriteLineForSlug(slug: unknown): string | undefined {
  const valid = normalizeTryWriteSlug(slug);
  return valid ? tryWriteForProjectId(valid)?.line : undefined;
}
