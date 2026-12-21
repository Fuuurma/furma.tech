export const IMPORT_TEXT_LIMIT = 20000;

const TITLE_LIMIT = 120;

export type PondImportReason = "empty" | "too-large" | "no-text";

export type PondImportParseResult =
  | { readonly ok: true; readonly title: string; readonly body: string }
  | { readonly ok: false; readonly reason: PondImportReason };

const HEADING = /^#\s+(.+)$/;
const LINE_BREAK = /\r\n|\r|\n/;
const NUL = "\u0000";

function titleFrom(line: string, isHeading: boolean): string {
  const raw = isHeading ? line.replace(/^#\s+/, "") : line;
  return raw.trim();
}

export function parsePondNoteImport(text: string): PondImportParseResult {
  if (text.length > IMPORT_TEXT_LIMIT) {
    return { ok: false, reason: "too-large" };
  }
  if (text.includes(NUL)) {
    return { ok: false, reason: "no-text" };
  }
  if (text.trim() === "") {
    return { ok: false, reason: "empty" };
  }
  const lines = text.split(LINE_BREAK);
  const headingIndex = lines.findIndex((line) => HEADING.test(line));
  const titleIndex =
    headingIndex === -1
      ? lines.findIndex((line) => line.trim() !== "")
      : headingIndex;
  const titleSource = titleFrom(lines[titleIndex] ?? "", headingIndex !== -1);
  const title = titleSource.slice(0, TITLE_LIMIT).trim();
  const overflow = titleSource.slice(TITLE_LIMIT);
  const body = [
    overflow,
    ...lines.filter((_, index) => index !== titleIndex),
  ]
    .join("\n")
    .trim();
  return { ok: true, title, body };
}
