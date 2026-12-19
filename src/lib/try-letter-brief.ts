import { briefFor } from "./try-takeaway";

const CONTACT_ANCHOR = "#contact";
const MAX_BRIEF_ID_LENGTH = 64;

export const CONTACT_MESSAGE_LIMIT = 2000;

export function tryLetterBriefInsert(projectId: string): string | null {
  if (!projectId || projectId.length > MAX_BRIEF_ID_LENGTH) return null;
  return briefFor(projectId);
}

export function tryLetterBriefIdFromHash(hash: string): string | undefined {
  if (hash !== CONTACT_ANCHOR && !hash.startsWith(`${CONTACT_ANCHOR}?`)) {
    return undefined;
  }
  const query = hash.startsWith(`${CONTACT_ANCHOR}?`)
    ? hash.slice(CONTACT_ANCHOR.length + 1)
    : "";
  const params = new URLSearchParams(query);
  if (params.getAll("brief").length !== 1) return undefined;
  const raw = params.get("brief");
  if (!raw || raw.length > MAX_BRIEF_ID_LENGTH) return undefined;
  return tryLetterBriefInsert(raw) === null ? undefined : raw;
}

export interface BriefSpan {
  start: number;
  end: number;
  text: string;
}

export interface BriefInsertion {
  message: string;
  span: BriefSpan | null;
  overflow: boolean;
}

interface MessageBlock {
  start: number;
  end: number;
  text: string;
}

const SEPARATOR = /\n[ \t]*\n/g;
const TRAILING_SEPARATOR = /\n[ \t]*\n$/;
const LEADING_SEPARATOR = /^\n[ \t]*\n/;

function messageBlocks(message: string): MessageBlock[] {
  const blocks: MessageBlock[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  SEPARATOR.lastIndex = 0;
  while ((match = SEPARATOR.exec(message)) !== null) {
    blocks.push({
      start: cursor,
      end: match.index,
      text: message.slice(cursor, match.index),
    });
    cursor = match.index + match[0].length;
  }
  blocks.push({ start: cursor, end: message.length, text: message.slice(cursor) });
  return blocks;
}

export function briefSpanInMessage(
  message: string,
  insert: string,
): BriefSpan | null {
  if (!insert || !message) return null;
  const matches = messageBlocks(message).filter(
    (block) => block.text === insert,
  );
  if (matches.length !== 1) return null;
  const block = matches[0];
  if (!block) return null;
  return { start: block.start, end: block.end, text: insert };
}

export function insertBriefIntoMessage(
  message: string,
  insert: string,
  limit = CONTACT_MESSAGE_LIMIT,
): BriefInsertion {
  const existing = briefSpanInMessage(message, insert);
  if (existing) return { message, span: existing, overflow: false };
  if (!insert) return { message, span: null, overflow: false };

  let inserted: string;
  if (!message) inserted = insert;
  else if (TRAILING_SEPARATOR.test(message)) inserted = `${message}${insert}`;
  else if (/\n[ \t]*$/.test(message)) inserted = `${message}\n${insert}`;
  else inserted = `${message}\n\n${insert}`;

  if (inserted.length > limit) {
    return { message, span: null, overflow: true };
  }
  return {
    message: inserted,
    span: { start: inserted.length - insert.length, end: inserted.length, text: insert },
    overflow: false,
  };
}

export function briefSpanAfterEdit(
  prior: string,
  next: string,
  span: BriefSpan | null,
): BriefSpan | null {
  if (!span || prior === next) return span;
  const located = briefSpanInMessage(next, span.text);
  if (located) return located;

  let prefix = 0;
  while (
    prefix < prior.length &&
    prefix < next.length &&
    prior[prefix] === next[prefix]
  ) {
    prefix += 1;
  }
  let suffix = 0;
  while (
    suffix < prior.length - prefix &&
    suffix < next.length - prefix &&
    prior[prior.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  const priorStart = prefix;
  const priorEnd = prior.length - suffix;
  const nextStart = prefix;
  const nextEnd = next.length - suffix;
  const delta = nextEnd - nextStart - (priorEnd - priorStart);

  if (priorEnd <= span.start) {
    const start = span.start + delta;
    const end = span.end + delta;
    return next.slice(start, end) === span.text ? { ...span, start, end } : null;
  }
  if (priorStart >= span.end) return span;
  return null;
}

export function clearBriefFromMessage(
  message: string,
  span: BriefSpan | null,
): string {
  if (!span || !message) return message;
  if (message.slice(span.start, span.end) !== span.text) return message;

  const before = message.slice(0, span.start);
  const after = message.slice(span.end);
  if (LEADING_SEPARATOR.test(after)) {
    return before + after.replace(LEADING_SEPARATOR, "");
  }
  if (TRAILING_SEPARATOR.test(before)) {
    return before.replace(TRAILING_SEPARATOR, "") + after;
  }
  return before + after;
}

export function insertTryLetterBrief(message: string, insert: string): string {
  return insertBriefIntoMessage(message, insert).message;
}

export function clearTryLetterBrief(message: string, insert: string): string {
  return clearBriefFromMessage(message, briefSpanInMessage(message, insert));
}
