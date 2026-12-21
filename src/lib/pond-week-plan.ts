export const WEEK_DAY_COUNT = 7;

export interface WeekPlanItem {
  readonly id: string;
  readonly text: string;
  readonly dayOffset: number;
}

const MAX_LINE_LENGTH = 500;
const CRLF = "\r\n";

function normalizeDayOffset(dayOffset: number): number {
  if (!Number.isFinite(dayOffset)) return 0;
  const truncated = Math.trunc(dayOffset);
  return ((truncated % WEEK_DAY_COUNT) + WEEK_DAY_COUNT) % WEEK_DAY_COUNT;
}

function parseLimit(maxItems: number): number {
  if (!Number.isFinite(maxItems)) return WEEK_DAY_COUNT;
  return Math.max(0, Math.floor(maxItems));
}

export function parseNoteLines(
  raw: string,
  maxItems = WEEK_DAY_COUNT,
): WeekPlanItem[] {
  const limit = parseLimit(maxItems);
  if (limit === 0) return [];
  return raw
    .split(/\r\n|\r|\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "")
    .slice(0, limit)
    .map((text, index) => ({
      id: `line-${index + 1}`,
      text: text.slice(0, MAX_LINE_LENGTH),
      dayOffset: index % WEEK_DAY_COUNT,
    }));
}

export function moveWeekPlanItem(
  items: readonly WeekPlanItem[],
  id: string,
  dayOffset: number,
): WeekPlanItem[] {
  const target = normalizeDayOffset(dayOffset);
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return [...items];
  const item = items[index];
  if (item.dayOffset === target) return [...items];
  const next = items.slice();
  next[index] = { ...item, dayOffset: target };
  return next;
}

export function removeWeekPlanItem(
  items: readonly WeekPlanItem[],
  id: string,
): WeekPlanItem[] {
  return items.filter((item) => item.id !== id);
}

export function groupItemsByDay(
  items: readonly WeekPlanItem[],
): WeekPlanItem[][] {
  const days: WeekPlanItem[][] = Array.from({ length: WEEK_DAY_COUNT }, () => []);
  for (const item of items) {
    days[normalizeDayOffset(item.dayOffset)].push(item);
  }
  return days;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

function icsDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function icsUtcDateTime(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

function eventUid(slug: string, occurrence: number): string {
  const suffix = occurrence === 0 ? "" : `-${occurrence + 1}`;
  return `pond-week-${slug}${suffix}@furma.tech`;
}

export function buildWeekPlanIcs(
  items: readonly WeekPlanItem[],
  referenceDate: Date,
): string {
  const seen = new Map<string, number>();
  const events = items.map((item) => {
    const slug =
      item.id.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "item";
    const occurrence = seen.get(slug) ?? 0;
    seen.set(slug, occurrence + 1);
    const dayOffset = normalizeDayOffset(item.dayOffset);
    const day = new Date(referenceDate.getTime());
    day.setDate(day.getDate() + dayOffset);
    return [
      "BEGIN:VEVENT",
      `UID:${eventUid(slug, occurrence)}`,
      `DTSTAMP:${icsUtcDateTime(referenceDate)}`,
      `DTSTART;VALUE=DATE:${icsDate(day)}`,
      `SUMMARY:${escapeIcsText(item.text)}`,
      `DESCRIPTION:${escapeIcsText(`Pond week plan day ${dayOffset + 1} of ${WEEK_DAY_COUNT}`)}`,
      "END:VEVENT",
    ].join(CRLF);
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Furma.tech//Pond week plan//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
    "",
  ].join(CRLF);
}
