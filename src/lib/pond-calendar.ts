import {
  pondNoteInState,
  type PondDay,
  type PondNote,
  type PondPreviewState,
} from "@/lib/pond-preview";

const CRLF = "\r\n";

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

export function pondNoteToIcsEvent(
  note: PondNote | null,
  day: PondDay | null,
  reference: Date,
): string | null {
  if (note === null || day === null) return null;
  return [
    "BEGIN:VEVENT",
    `UID:${eventUid(note, day)}`,
    `DTSTAMP:${icsUtcDateTime(reference)}`,
    `DTSTART;VALUE=DATE:${icsDate(plannedDate(reference, day))}`,
    `SUMMARY:${escapeIcsText(note.title)}`,
    `DESCRIPTION:${escapeIcsText(note.text)}`,
    "END:VEVENT",
  ].join(CRLF);
}

export function pondPlanToIcs(state: PondPreviewState, reference: Date): string {
  const events: string[] = [];
  for (const day of ["today", "tomorrow"] as const) {
    for (const noteId of state.plan[day]) {
      const event = pondNoteToIcsEvent(
        pondNoteInState(state, noteId),
        day,
        reference,
      );
      if (event !== null) events.push(event);
    }
  }
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Furma.tech//Pond plan//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
    "",
  ].join(CRLF);
}
