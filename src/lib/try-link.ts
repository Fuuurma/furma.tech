import { portfolioExampleFor } from "./portfolio-examples";

export const TRY_LINK_NOTE_MAX = 140;

export interface TryLinkTarget {
  readonly productId: string;
  readonly note: string;
}

export interface TryLinkClipboard {
  writeText(text: string): Promise<void>;
}

export type TryLinkCopyOutcome =
  | { readonly kind: "copied" }
  | { readonly kind: "manual" };

export interface TryLinkCopyHandoff {
  copy(text: string, onOutcome: (outcome: TryLinkCopyOutcome) => void): boolean;
  invalidate(): void;
}

const FRAGMENT_PREFIX = "#example&try=";
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;
const UNSAFE_ENCODED = /[&#\s]/;

function cleanNote(note: string): string {
  return note.replace(CONTROL_CHARS, "").slice(0, TRY_LINK_NOTE_MAX);
}

export function encodeTryLink(productId: string, note: string): string | null {
  const example = portfolioExampleFor(productId);
  if (!example) return null;
  const base = example.href.split("#")[0];
  const payload = `${example.projectId}:${cleanNote(note)}`;
  return `${base}${FRAGMENT_PREFIX}${encodeURIComponent(payload)}`;
}

export function decodeTryLink(hash: string): TryLinkTarget | null {
  if (typeof hash !== "string") return null;
  const hashAt = hash.indexOf("#");
  if (hashAt < 0) return null;
  const fragment = hash.slice(hashAt);
  if (!fragment.startsWith(FRAGMENT_PREFIX)) return null;
  const encoded = fragment.slice(FRAGMENT_PREFIX.length);
  if (!encoded || UNSAFE_ENCODED.test(encoded)) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(encoded);
  } catch {
    return null;
  }
  const separator = decoded.indexOf(":");
  if (separator <= 0) return null;
  const productId = decoded.slice(0, separator);
  const rawNote = decoded.slice(separator + 1);
  if (!portfolioExampleFor(productId)) return null;
  if (rawNote.length > TRY_LINK_NOTE_MAX) return null;
  return { productId, note: rawNote.replace(CONTROL_CHARS, "") };
}

function browserClipboard(): TryLinkClipboard | undefined {
  if (typeof navigator === "undefined") return undefined;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== "function") return undefined;
  return clipboard;
}

export function createTryLinkCopyHandoff(
  getClipboard: () => TryLinkClipboard | null | undefined = browserClipboard,
): TryLinkCopyHandoff {
  let generation = 0;
  let writing = false;
  return {
    copy(text, onOutcome) {
      if (writing) return false;
      writing = true;
      const ticket = generation;
      const settle = (outcome: TryLinkCopyOutcome) => {
        writing = false;
        if (ticket === generation) onOutcome(outcome);
      };
      let clipboard: TryLinkClipboard | null | undefined;
      try {
        clipboard = getClipboard();
      } catch {
        clipboard = undefined;
      }
      if (!clipboard || typeof clipboard.writeText !== "function") {
        settle({ kind: "manual" });
        return false;
      }
      let pending: Promise<void>;
      try {
        pending = clipboard.writeText(text);
      } catch {
        settle({ kind: "manual" });
        return false;
      }
      void Promise.resolve(pending).then(
        () => settle({ kind: "copied" }),
        () => settle({ kind: "manual" }),
      );
      return true;
    },
    invalidate() {
      generation += 1;
    },
  };
}
