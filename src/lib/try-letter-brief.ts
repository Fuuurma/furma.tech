import { briefFor } from "./try-takeaway";

const CONTACT_ANCHOR = "#contact";
const MAX_BRIEF_ID_LENGTH = 64;

export function tryLetterBriefInsert(projectId: string): string | null {
  if (!projectId || projectId.length > MAX_BRIEF_ID_LENGTH) return null;
  return briefFor(projectId);
}

function briefIdFor(projectId: string): string | null {
  return tryLetterBriefInsert(projectId) === null ? null : projectId;
}

export function tryLetterBriefIdFromHash(hash: string): string | undefined {
  if (hash !== CONTACT_ANCHOR && !hash.startsWith(`${CONTACT_ANCHOR}?`)) {
    return undefined;
  }
  const query = hash.startsWith(`${CONTACT_ANCHOR}?`)
    ? hash.slice(CONTACT_ANCHOR.length + 1)
    : "";
  const raw = new URLSearchParams(query).get("brief");
  if (!raw) return undefined;
  return briefIdFor(raw) ?? undefined;
}

export function tryLetterBriefHref(projectId: string): string | null {
  const id = briefIdFor(projectId);
  if (!id) return null;
  const params = new URLSearchParams();
  params.set("interest", id);
  params.set("tried", id);
  params.set("brief", id);
  return `/${CONTACT_ANCHOR}?${params.toString()}`;
}

interface MessageBlock {
  start: number;
  end: number;
  text: string;
}

function messageBlocks(message: string): MessageBlock[] {
  const separator = /\n\s*\n/g;
  const blocks: MessageBlock[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = separator.exec(message)) !== null) {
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

function isBriefBlock(blockText: string, insert: string): boolean {
  if (blockText === insert) return true;
  const insertLines = insert.split("\n");
  const blockLines = blockText.split("\n");
  return (
    blockLines.length > 1 &&
    blockLines[0] === insertLines[0] &&
    blockLines[blockLines.length - 1] ===
      insertLines[insertLines.length - 1]
  );
}

export function insertTryLetterBrief(
  message: string,
  insert: string,
): string {
  if (!insert) return message;
  if (
    messageBlocks(message).some((block) => isBriefBlock(block.text, insert))
  ) {
    return message;
  }
  if (/\n\s*\n$/.test(message)) return `${message}${insert}`;
  if (/\n\s*$/.test(message)) return `${message}\n${insert}`;
  return message ? `${message}\n\n${insert}` : insert;
}

export function clearTryLetterBrief(
  message: string,
  insert: string,
): string {
  if (!insert || !message) return message;
  const blocks = messageBlocks(message);
  const drop = blocks.map((block) => isBriefBlock(block.text, insert));
  if (!drop.includes(true)) return message;

  const cuts: { start: number; end: number }[] = [];
  let index = 0;
  while (index < blocks.length) {
    if (!drop[index]) {
      index += 1;
      continue;
    }
    let runEnd = index;
    while (runEnd + 1 < blocks.length && drop[runEnd + 1]) runEnd += 1;
    const reachesEnd = runEnd === blocks.length - 1;
    cuts.push({
      start:
        reachesEnd && index > 0 ? blocks[index - 1].end : blocks[index].start,
      end: reachesEnd ? message.length : blocks[runEnd + 1].start,
    });
    index = runEnd + 1;
  }

  let cleared = "";
  let cursor = 0;
  for (const cut of cuts) {
    cleared += message.slice(cursor, cut.start);
    cursor = cut.end;
  }
  return cleared + message.slice(cursor);
}
