import { HOME_PROJECTS } from "./home-projects";
import { COMPARE_LIMIT } from "./product-compare";
import { shortlistLetterHref } from "./try-shortlist-letter";

export const COMPARE_HASH_PREFIX = "#compare=";

const MAX_PAYLOAD_CHARS = 256;
const ENCODED_SHAPE = /^[A-Za-z0-9%._~!*'(),-]+$/;
const HOME_IDS_IN_ORDER = HOME_PROJECTS.map((project) => project.id);
const HOME_ID_SET = new Set(HOME_IDS_IN_ORDER);

function normalizeCompareIds(ids: readonly unknown[]): string[] | null {
  if (!Array.isArray(ids)) return null;
  const wanted = new Set<string>();
  for (const id of ids) {
    if (typeof id !== "string" || !HOME_ID_SET.has(id)) return null;
    wanted.add(id);
  }
  if (wanted.size === 0 || wanted.size > COMPARE_LIMIT) return null;
  return HOME_IDS_IN_ORDER.filter((id) => wanted.has(id));
}

export function encodeCompareHash(ids: readonly string[]): string | null {
  const normalized = normalizeCompareIds(ids);
  if (!normalized) return null;
  return `${COMPARE_HASH_PREFIX}${normalized
    .map((id) => encodeURIComponent(id))
    .join(",")}`;
}

export function decodeCompareHash(hash: string): string[] | null {
  if (typeof hash !== "string") return null;
  const hashAt = hash.indexOf("#");
  if (hashAt < 0) return null;
  const fragment = hash.slice(hashAt);
  if (!fragment.startsWith(COMPARE_HASH_PREFIX)) return null;
  const payload = fragment.slice(COMPARE_HASH_PREFIX.length);
  if (!payload || payload.length > MAX_PAYLOAD_CHARS) return null;
  if (!ENCODED_SHAPE.test(payload)) return null;
  let parts: string[];
  try {
    parts = payload.split(",").map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }
  if (parts.some((part) => part === "")) return null;
  return normalizeCompareIds(parts);
}

export function compareLetterHref(ids: readonly string[]): string | null {
  const normalized = normalizeCompareIds(ids);
  if (!normalized) return null;
  return shortlistLetterHref(normalized);
}
