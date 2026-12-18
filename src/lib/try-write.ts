import type { PortfolioExample } from "./portfolio-examples";

export interface TryWriteContext {
  readonly interest: string;
  readonly tried: string;
  readonly line: string;
}

export const MAX_TRY_WRITE_SLUG_LENGTH = 64;

const TRY_WRITE_CATALOGUE: Readonly<
  Record<string, { readonly projectName: string; readonly action: string }>
> = {
  "tic-tac-toe": {
    projectName: "Tic-Tac-Toe",
    action: "choose the fourth move",
  },
  "gambit-deck": {
    projectName: "Gambit Deck",
    action: "draw a card",
  },
  pond: {
    projectName: "Pond",
    action: "move a saved note",
  },
  qart: {
    projectName: "QArt",
    action: "check a print size",
  },
  bloxs: {
    projectName: "Bloxs",
    action: "inspect a provenance record",
  },
  putarenfe: {
    projectName: "Renfe",
    action: "check a delay",
  },
};

export function buildTryWrite(
  example: PortfolioExample,
): TryWriteContext | undefined {
  const entry = TRY_WRITE_CATALOGUE[example.projectId];
  if (!entry) return undefined;
  return {
    interest: example.projectId,
    tried: example.projectId,
    line: `I tried the ${entry.projectName} example: ${entry.action}.`,
  };
}

export function tryWriteForProjectId(
  projectId: string,
): TryWriteContext | undefined {
  const entry = TRY_WRITE_CATALOGUE[projectId];
  if (!entry) return undefined;
  return {
    interest: projectId,
    tried: projectId,
    line: `I tried the ${entry.projectName} example: ${entry.action}.`,
  };
}

export function normalizeTryWriteSlug(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  if (!raw || raw.length > MAX_TRY_WRITE_SLUG_LENGTH) return undefined;
  return TRY_WRITE_CATALOGUE[raw] ? raw : undefined;
}

export function tryWriteLineForSlug(slug: unknown): string | undefined {
  const valid = normalizeTryWriteSlug(slug);
  return valid ? tryWriteForProjectId(valid)?.line : undefined;
}
