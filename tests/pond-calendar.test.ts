import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  POND_SAMPLE_NOTES,
  assignPondNote,
  capturePondNote,
  createPondPreviewState,
  savePondNote,
  type PondDay,
  type PondNote,
  type PondPreviewState,
} from "../src/lib/pond-preview.ts";

const REFERENCE = new Date(2026, 11, 18, 9, 30, 15);

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type PondCalendarModule = {
  pondNoteToIcsEvent: (
    note: PondNote | null,
    day: PondDay | null,
    reference: Date,
  ) => string | null;
  pondPlanToIcs: (state: PondPreviewState, reference: Date) => string;
};

async function loadPondCalendarModule(): Promise<PondCalendarModule> {
  const source = read("../src/lib/pond-calendar.ts").replace(
    /from\s+"@\/lib\/pond-preview"/g,
    'from "../src/lib/pond-preview.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "pond-calendar.ts",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.pond-calendar-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as PondCalendarModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

function plannedState(
  assignments: readonly (readonly [string, PondDay])[],
): PondPreviewState {
  let state = createPondPreviewState();
  for (const [noteId] of assignments) {
    state = savePondNote(state, noteId);
  }
  for (const [noteId, day] of assignments) {
    state = assignPondNote(state, noteId, day);
  }
  return state;
}

test("the payload is a VCALENDAR with CRLF line endings and no bare LF", async () => {
  const { pondPlanToIcs } = await loadPondCalendarModule();
  const state = plannedState([[POND_SAMPLE_NOTES[0].id, "today"]]);
  const ics = pondPlanToIcs(state, REFERENCE);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.match(ics, /\r\nVERSION:2\.0\r\n/);
  assert.match(ics, /\r\nPRODID:-\/\/Furma\.tech\/\/Pond plan\/\/EN\r\n/);
  const bareLf = ics.replace(/\r\n/g, "");
  assert.ok(!bareLf.includes("\n"), "payload must not contain a bare LF");
  assert.ok(!bareLf.includes("\r"), "payload must not contain a bare CR");
});

test("SUMMARY and DESCRIPTION escape commas, semicolons, backslashes and newlines", async () => {
  const { pondNoteToIcsEvent } = await loadPondCalendarModule();
  const note: PondNote = {
    id: "visitor-note-1",
    title: "Lunch, pond; walk",
    text: "first line\nsecond\\line; with, commas",
  };
  const event = pondNoteToIcsEvent(note, "today", REFERENCE);
  assert.ok(event !== null);
  assert.match(event, /SUMMARY:Lunch\\, pond\\; walk/);
  assert.match(
    event,
    /DESCRIPTION:first line\\nsecond\\\\line\\; with\\, commas/,
  );
  const descriptionLine = event
    .split("\r\n")
    .find((line) => line.startsWith("DESCRIPTION:"));
  assert.ok(descriptionLine !== undefined);
  assert.ok(!descriptionLine.includes("\n"));
});

test("DTSTART resolves today and tomorrow against the injected date, across month end", async () => {
  const { pondNoteToIcsEvent } = await loadPondCalendarModule();
  const note = POND_SAMPLE_NOTES[0];
  const todayEvent = pondNoteToIcsEvent(note, "today", REFERENCE);
  const tomorrowEvent = pondNoteToIcsEvent(note, "tomorrow", REFERENCE);
  assert.ok(todayEvent !== null && tomorrowEvent !== null);
  assert.match(todayEvent, /DTSTART;VALUE=DATE:20261218/);
  assert.match(tomorrowEvent, /DTSTART;VALUE=DATE:20261219/);

  const monthEnd = new Date(2026, 0, 31, 23, 59);
  const rolled = pondNoteToIcsEvent(note, "tomorrow", monthEnd);
  assert.ok(rolled !== null);
  assert.match(rolled, /DTSTART;VALUE=DATE:20260201/);
  assert.match(rolled, /DTSTART;VALUE=DATE:20260201\r\n/);
});

test("each event carries a stable UID and a UTC DTSTAMP from the reference", async () => {
  const { pondNoteToIcsEvent } = await loadPondCalendarModule();
  const note = POND_SAMPLE_NOTES[1];
  const event = pondNoteToIcsEvent(note, "tomorrow", REFERENCE);
  assert.ok(event !== null);
  assert.match(event, new RegExp(`UID:pond-${note.id}-tomorrow@furma\\.tech`));
  const expected = REFERENCE.toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  assert.match(event, new RegExp(`DTSTAMP:${expected}`));
});

test("unplanned and unknown notes produce no event", async () => {
  const { pondNoteToIcsEvent, pondPlanToIcs } = await loadPondCalendarModule();
  const note = POND_SAMPLE_NOTES[0];
  assert.equal(pondNoteToIcsEvent(note, null, REFERENCE), null);
  assert.equal(pondNoteToIcsEvent(null, "today", REFERENCE), null);
  assert.equal(pondNoteToIcsEvent(null, null, REFERENCE), null);

  const savedOnly = savePondNote(createPondPreviewState(), note.id);
  const ics = pondPlanToIcs(savedOnly, REFERENCE);
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length ?? 0, 0);
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("END:VCALENDAR"));
});

test("plan ids that resolve to no note are skipped instead of inventing events", async () => {
  const { pondPlanToIcs } = await loadPondCalendarModule();
  const state: PondPreviewState = {
    library: ["missing-note"],
    plan: { today: ["missing-note"], tomorrow: [] },
    customNotes: [],
  };
  const ics = pondPlanToIcs(state, REFERENCE);
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length ?? 0, 0);
});

test("every planned note becomes one VEVENT on its own day, today before tomorrow", async () => {
  const { pondPlanToIcs } = await loadPondCalendarModule();
  const [first, second] = POND_SAMPLE_NOTES;
  const state = plannedState([
    [first.id, "tomorrow"],
    [second.id, "today"],
  ]);
  const ics = pondPlanToIcs(state, REFERENCE);
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
  const firstEvent = ics.slice(
    ics.indexOf("BEGIN:VEVENT"),
    ics.indexOf("END:VEVENT") + "END:VEVENT".length,
  );
  assert.match(firstEvent, /DTSTART;VALUE=DATE:20261218/);
  assert.match(firstEvent, new RegExp(`SUMMARY:${second.title}`));
  assert.match(ics, /DTSTART;VALUE=DATE:20261219/);
  assert.match(ics, new RegExp(`UID:pond-${first.id}-tomorrow@furma\\.tech`));
  assert.match(ics, new RegExp(`UID:pond-${second.id}-today@furma\\.tech`));
  assert.ok(
    ics.indexOf(`UID:pond-${second.id}-today`) <
      ics.indexOf(`UID:pond-${first.id}-tomorrow`),
    "today events must precede tomorrow events",
  );
});

test("a captured visitor note plans and exports like a sample note", async () => {
  const { pondPlanToIcs } = await loadPondCalendarModule();
  let state = capturePondNote(createPondPreviewState(), "Call mum", "Sunday roast");
  const captured = state.customNotes[0];
  assert.ok(captured);
  state = assignPondNote(state, captured.id, "tomorrow");
  const ics = pondPlanToIcs(state, REFERENCE);
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 1);
  assert.match(ics, /SUMMARY:Call mum/);
  assert.match(ics, /DESCRIPTION:Sunday roast/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261219/);
});

test("the preview downloads pond-plan.ics for the whole plan and tracks the event", () => {
  const component = read("../src/components/portfolio/PondPreview.tsx");
  assert.match(component, /import\("@\/lib\/pond-calendar"\)/);
  assert.match(component, /import\("@\/lib\/track-event"\)/);
  assert.match(component, /pondPlanToIcs\(state, new Date\(\)\)/);
  assert.match(component, /pond-plan\.ics/);
  assert.match(component, /createObjectURL/);
  assert.match(component, /revokeObjectURL/);
  assert.match(component, /trackEvent\("pond_calendar_download"/);
  assert.match(component, /product:\s*"pond"/);
  assert.match(component, /notes:\s*plannedCount/);
  assert.match(component, /onDownloadPlan/);
  assert.match(component, /Download \.ics/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|document\.cookie/);
  assert.doesNotMatch(component, /fetch\(/);
});
