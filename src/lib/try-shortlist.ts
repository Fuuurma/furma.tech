import { HOME_PROJECTS } from "./home-projects";

export const TRY_SHORTLIST_STORAGE_KEY = "furma-portfolio-shortlist";
export const TRY_SHORTLIST_CHANGE_EVENT = "furma:portfolio-shortlist-change";

const HASH_PREFIX = "#shortlist=";
const MAX_PAYLOAD_CHARS = 256;

const HOME_IDS = new Set(HOME_PROJECTS.map((project) => project.id));

export function normalizeShortlist(ids: readonly unknown[]): string[] {
  const wanted = new Set<string>();
  for (const id of ids) {
    if (typeof id === "string" && HOME_IDS.has(id)) wanted.add(id);
  }
  return HOME_PROJECTS.map((project) => project.id).filter((id) =>
    wanted.has(id),
  );
}

export function encodeShortlistHash(ids: readonly string[]): string | null {
  const normalized = normalizeShortlist(ids);
  if (normalized.length === 0) return null;
  return `${HASH_PREFIX}${normalized.map((id) => encodeURIComponent(id)).join(",")}`;
}

export function decodeShortlistHash(hash: string): string[] | null {
  if (typeof hash !== "string") return null;
  const hashAt = hash.indexOf("#");
  if (hashAt < 0) return null;
  const fragment = hash.slice(hashAt);
  if (!fragment.startsWith(HASH_PREFIX)) return null;
  const payload = fragment.slice(HASH_PREFIX.length);
  if (!payload || payload.length > MAX_PAYLOAD_CHARS) return null;
  let parts: string[];
  try {
    parts = payload.split(",").map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }
  const ids = normalizeShortlist(parts);
  return ids.length === 0 ? null : ids;
}

export function parseStoredShortlist(raw: unknown): string[] {
  if (typeof raw !== "string" || raw.length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (
    !Array.isArray(parsed) ||
    !parsed.every((item) => typeof item === "string")
  ) {
    return [];
  }
  return normalizeShortlist(parsed);
}

export function serializeShortlist(ids: readonly string[]): string {
  return JSON.stringify(normalizeShortlist(ids));
}
