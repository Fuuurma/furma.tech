import { HOME_PROJECTS } from "./home-projects";
import { portfolioExampleFor } from "./portfolio-examples";
import { normalizeShortlist } from "./try-shortlist";

const SHORTLIST_HEADER = "Products I picked from the Furma.tech portfolio:";
const CONTACT_ANCHOR = "#contact";
const SHORTLIST_PARAM = "shortlist";
const MAX_SHORTLIST_PARAM_LENGTH = 512;

export function composeShortlistLetter(ids: readonly unknown[]): string | null {
  if (!Array.isArray(ids)) return null;
  const normalized = normalizeShortlist(ids);
  if (normalized.length === 0) return null;
  const lines: string[] = [];
  for (const id of normalized) {
    const project = HOME_PROJECTS.find((item) => item.id === id);
    const example = portfolioExampleFor(id);
    if (!project || !example) continue;
    lines.push(
      `- ${project.name} (${project.status}): ${example.action} — ${example.href}`,
    );
  }
  if (lines.length === 0) return null;
  return [SHORTLIST_HEADER, ...lines].join("\n");
}

export function shortlistIdsFromContactHash(hash: string): string[] {
  if (typeof hash !== "string") return [];
  if (hash !== CONTACT_ANCHOR && !hash.startsWith(`${CONTACT_ANCHOR}?`)) {
    return [];
  }
  const query = hash.startsWith(`${CONTACT_ANCHOR}?`)
    ? hash.slice(CONTACT_ANCHOR.length + 1)
    : "";
  const params = new URLSearchParams(query);
  if (params.getAll(SHORTLIST_PARAM).length !== 1) return [];
  const raw = params.get(SHORTLIST_PARAM);
  if (!raw || raw.length > MAX_SHORTLIST_PARAM_LENGTH) return [];
  let parts: string[];
  try {
    parts = raw.split(",").map((part) => decodeURIComponent(part));
  } catch {
    return [];
  }
  return normalizeShortlist(parts);
}

export function shortlistLetterHref(ids: readonly unknown[]): string | null {
  if (!Array.isArray(ids)) return null;
  const normalized = normalizeShortlist(ids);
  if (normalized.length === 0) return null;
  const single = normalized.length === 1 ? normalized[0] : undefined;
  const interest = single ?? "all";
  const encoded = normalized.map((id) => encodeURIComponent(id)).join(",");
  return `/#contact?interest=${interest}&shortlist=${encoded}`;
}
