import {
  portfolioExampleFor,
  type PortfolioExample,
  type PortfolioExampleId,
} from "./portfolio-examples";

export interface TryWrite {
  readonly interest: PortfolioExampleId;
  readonly tried: PortfolioExampleId;
  readonly projectName: string;
  readonly line: string;
}

export function buildTryWrite(
  example: PortfolioExample,
): TryWrite | undefined {
  const catalogueExample = portfolioExampleFor(example.projectId);
  if (!catalogueExample) return undefined;
  return {
    interest: catalogueExample.projectId,
    tried: catalogueExample.projectId,
    projectName: catalogueExample.projectName,
    line: `I tried the ${catalogueExample.projectName} example: ${catalogueExample.action}.`,
  };
}

export function tryWriteHref(write: TryWrite): string {
  const params = new URLSearchParams();
  params.set("interest", write.interest);
  params.set("tried", write.tried);
  return `/#contact?${params.toString()}`;
}

export function tryWriteForProjectId(projectId: string): TryWrite | undefined {
  const example = portfolioExampleFor(projectId);
  if (!example) return undefined;
  return buildTryWrite(example);
}

export function tryWriteForTried(tried: string): TryWrite | undefined {
  return tryWriteForProjectId(tried);
}
