import { HOME_PROJECTS } from "./home-projects";
import type { ContactInterest } from "./contact-link";

export const CONTACT_DRAFT_STORAGE_KEY = "furma-contact-draft";
export const CONTACT_DRAFT_VERSION = 1;

export interface StoredContactDraft {
  name: string;
  email: string;
  message: string;
  interest: ContactInterest;
}

const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 2000;

const ALLOWED_INTERESTS: ReadonlySet<string> = new Set([
  ...HOME_PROJECTS.map((project) => project.id),
  "all",
]);

function isAllowedInterest(value: unknown): value is ContactInterest {
  return typeof value === "string" && ALLOWED_INTERESTS.has(value);
}

function clampField(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.slice(0, maxLength) : "";
}

function isAllTextEmpty(draft: {
  name: string;
  email: string;
  message: string;
}): boolean {
  return (
    draft.name.trim() === "" &&
    draft.email.trim() === "" &&
    draft.message.trim() === ""
  );
}

function normalizeDraft(draft: StoredContactDraft): StoredContactDraft {
  return {
    name: clampField(draft.name, MAX_NAME_LENGTH),
    email: clampField(draft.email, MAX_EMAIL_LENGTH),
    message: clampField(draft.message, MAX_MESSAGE_LENGTH),
    interest: isAllowedInterest(draft.interest) ? draft.interest : "all",
  };
}

function defaultStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function parseContactDraft(
  raw: string | null,
): StoredContactDraft | null {
  if (raw === null || raw.trim() === "") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const record = parsed as Record<string, unknown>;
  if (record.version !== CONTACT_DRAFT_VERSION) return null;
  const { name, email, message, interest } = record;
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof message !== "string"
  ) {
    return null;
  }
  if (
    name.length > MAX_NAME_LENGTH ||
    email.length > MAX_EMAIL_LENGTH ||
    message.length > MAX_MESSAGE_LENGTH
  ) {
    return null;
  }
  if (!isAllowedInterest(interest)) return null;
  const draft: StoredContactDraft = { name, email, message, interest };
  if (isAllTextEmpty(draft)) return null;
  return draft;
}

export function serializeContactDraft(draft: StoredContactDraft): string {
  const normalized = normalizeDraft(draft);
  return JSON.stringify({
    version: CONTACT_DRAFT_VERSION,
    name: normalized.name,
    email: normalized.email,
    message: normalized.message,
    interest: normalized.interest,
  });
}

export function readContactDraft(
  storage?: Pick<Storage, "getItem"> | null,
): StoredContactDraft | null {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return null;
  try {
    return parseContactDraft(store.getItem(CONTACT_DRAFT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeContactDraft(
  storage: Pick<Storage, "setItem" | "removeItem"> | null | undefined,
  draft: StoredContactDraft,
): void {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return;
  try {
    const normalized = normalizeDraft(draft);
    if (isAllTextEmpty(normalized)) {
      store.removeItem(CONTACT_DRAFT_STORAGE_KEY);
      return;
    }
    store.setItem(CONTACT_DRAFT_STORAGE_KEY, serializeContactDraft(normalized));
  } catch {
    return;
  }
}

export function clearContactDraft(
  storage?: Pick<Storage, "removeItem"> | null,
): void {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return;
  try {
    store.removeItem(CONTACT_DRAFT_STORAGE_KEY);
  } catch {
    return;
  }
}
