import { capturePondNote } from "@/lib/pond-preview";
import type { PondDay, PondNote, PondPreviewState } from "@/lib/pond-preview";

export const OWN_NOTE_TEXT_LIMIT = 2000;

export interface OwnNoteCaptureResult {
  readonly state: PondPreviewState;
  readonly error: string | null;
}

export function captureOwnNote(
  state: PondPreviewState,
  title: string,
  text: string,
): OwnNoteCaptureResult {
  if (title.trim() === "") {
    return { state, error: "Give the note a title first." };
  }
  const trimmedText = text.trim();
  if (trimmedText === "") {
    return { state, error: "Write the note before capturing it." };
  }
  if (trimmedText.length > OWN_NOTE_TEXT_LIMIT) {
    return {
      state,
      error: `Keep the note under ${OWN_NOTE_TEXT_LIMIT} characters.`,
    };
  }
  return { state: capturePondNote(state, title, text), error: null };
}

export function composeOwnNoteSummary(note: PondNote, day: PondDay | null): string {
  if (day === "today") {
    return `“${note.title}” is in your library, planned for Today.`;
  }
  if (day === "tomorrow") {
    return `“${note.title}” is in your library, planned for Tomorrow.`;
  }
  return `“${note.title}” is in your library with no day yet.`;
}

const EVALUATION_ROOM_HASH_PREFIX = "#evaluation-room=";
const EVALUATION_ROOM_VERSION = 1;
const EVALUATION_ROOM_TEXT_LIMIT = 200;
const EVALUATION_ROOM_RENFE_BUDGET_MINUTES = 15;
const EVALUATION_ROOM_QART_VERSION = 1;
const EVALUATION_DISALLOWED_CONTROLS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;
const evaluationTextEncoder = new TextEncoder();

function evaluationTextBytes(value: string): number {
  return evaluationTextEncoder.encode(value).length;
}

function evaluationBytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function buildPondEvaluationRoomHref(
  title: string,
  day: PondDay | null,
): string | null {
  if (title.trim() === "" || day === null) return null;
  if (
    title !== title.toWellFormed() ||
    EVALUATION_DISALLOWED_CONTROLS.test(title)
  ) {
    return null;
  }
  if (evaluationTextBytes(title) > EVALUATION_ROOM_TEXT_LIMIT) return null;
  const payload = JSON.stringify({
    version: EVALUATION_ROOM_VERSION,
    need: "",
    productIds: ["pond"],
    renfe: {
      from: "",
      to: "",
      budgetMinutes: EVALUATION_ROOM_RENFE_BUDGET_MINUTES,
    },
    pond: { title, day },
    qart: { label: "", version: EVALUATION_ROOM_QART_VERSION },
    gambitNote: "",
  });
  const token = evaluationBytesToBase64Url(
    evaluationTextEncoder.encode(payload),
  );
  return `/portfolio${EVALUATION_ROOM_HASH_PREFIX}${token}`;
}

export function composePondVerdictParagraph(
  title: string,
  day: PondDay | null,
): string {
  const named = title.trim() === "" ? "An untitled note" : `“${title}”`;
  if (day === "today") {
    return `${named} is planned for Today in Pond. Open the case page at /portfolio/pond to pick it up.`;
  }
  if (day === "tomorrow") {
    return `${named} is planned for Tomorrow in Pond. Open the case page at /portfolio/pond to pick it up.`;
  }
  return `${named} has no day yet in Pond. Open the case page at /portfolio/pond to give it a day.`;
}

const CRLF = "\r\n";

function plannedDay(state: PondPreviewState, noteId: string): PondDay | null {
  if (state.plan.today.includes(noteId)) return "today";
  if (state.plan.tomorrow.includes(noteId)) return "tomorrow";
  return null;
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

function plannedDate(reference: Date, day: PondDay): Date {
  const date = new Date(reference.getTime());
  if (day === "tomorrow") {
    date.setDate(date.getDate() + 1);
  }
  return date;
}

function eventUid(note: PondNote, day: PondDay): string {
  const slug = note.id.replace(/[^A-Za-z0-9_-]+/g, "-");
  return `pond-${slug}-${day}@furma.tech`;
}

export function ownNoteFilename(note: PondNote): string {
  const slug = note.id.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `pond-note-${slug === "" ? "note" : slug}.md`;
}

export function ownNoteCalendarFilename(noteId: string, day: PondDay): string {
  const slug = noteId.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `pond-note-${slug === "" ? "note" : slug}-${day}.ics`;
}

export function ownNoteToMarkdown(
  state: PondPreviewState,
  noteId: string,
): string | null {
  const note = state.customNotes.find((custom) => custom.id === noteId);
  if (note === undefined) return null;
  const saved = state.library.includes(noteId) ? "yes" : "no";
  const planned = state.plan.today.includes(noteId)
    ? "today"
    : state.plan.tomorrow.includes(noteId)
      ? "tomorrow"
      : "not planned";
  return `# ${note.title}\n\n${note.text}\n\nSaved: ${saved}\nPlanned: ${planned}\n`;
}

export function ownNoteToIcs(
  state: PondPreviewState,
  noteId: string,
  reference: Date,
): string | null {
  const note = state.customNotes.find((custom) => custom.id === noteId);
  if (note === undefined) return null;
  const day = plannedDay(state, noteId);
  if (day === null) return null;
  const event = [
    "BEGIN:VEVENT",
    `UID:${eventUid(note, day)}`,
    `DTSTAMP:${icsUtcDateTime(reference)}`,
    `DTSTART;VALUE=DATE:${icsDate(plannedDate(reference, day))}`,
    `SUMMARY:${escapeIcsText(note.title)}`,
    `DESCRIPTION:${escapeIcsText(note.text)}`,
    "END:VEVENT",
  ].join(CRLF);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Furma.tech//Pond plan//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    event,
    "END:VCALENDAR",
    "",
  ].join(CRLF);
}
