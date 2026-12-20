import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  assignPondNote,
  createPondPreviewState,
  POND_SAMPLE_NOTES,
  type PondDay,
  type PondNote,
  type PondPreviewState,
} from "../src/lib/pond-preview.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type PondOwnNoteLibModule = {
  OWN_NOTE_TEXT_LIMIT: number;
  captureOwnNote: (
    state: PondPreviewState,
    title: string,
    text: string,
  ) => { state: PondPreviewState; error: string | null };
  composeOwnNoteSummary: (note: PondNote, day: "today" | "tomorrow" | null) => string;
  ownNoteFilename: (note: PondNote) => string;
  ownNoteCalendarFilename: (noteId: string, day: PondDay) => string;
  ownNoteToMarkdown: (
    state: PondPreviewState,
    noteId: string,
  ) => string | null;
  ownNoteToIcs: (
    state: PondPreviewState,
    noteId: string,
    reference: Date,
  ) => string | null;
};

async function loadPondOwnNoteLib(): Promise<PondOwnNoteLibModule> {
  const source = read("../src/lib/pond-own-note.ts").replace(
    /from\s+"@\/lib\/pond-preview"/g,
    'from "../src/lib/pond-preview.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "pond-own-note.ts",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.pond-own-note-takeaway-lib-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as PondOwnNoteLibModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

type PondOwnNoteComponentModule = {
  PondOwnNote: () => React.ReactNode;
};

async function loadPondOwnNoteComponent(): Promise<PondOwnNoteComponentModule> {
  const ownNoteShim = await (async () => {
    const source = read("../src/lib/pond-own-note.ts").replace(
      /from\s+"@\/lib\/pond-preview"/g,
      'from "../src/lib/pond-preview.ts"',
    );
    const transpiled = transpileModule(source, {
      compilerOptions: {
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName: "pond-own-note.ts",
    }).outputText;
    moduleCounter += 1;
    const generated = fileURLToPath(
      new URL(`./.pond-own-note-takeaway-shim-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
    );
    writeFileSync(generated, transpiled);
    return pathToFileURL(generated).href;
  })();
  const shimName = ownNoteShim.split("/").pop() as string;
  const source = read("../src/components/portfolio/PondOwnNote.tsx")
    .replace(/from\s+"@\/lib\/pond-preview"/g, 'from "../src/lib/pond-preview.ts"')
    .replace(/from\s+"@\/lib\/pond-own-note"/g, `from "./${shimName}"`)
    .replace(/from\s+"@\/lib\/track-event"/g, 'from "../src/lib/track-event.ts"');
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "PondOwnNote.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.pond-own-note-takeaway-view-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as PondOwnNoteComponentModule;
  } finally {
    rmSync(generated, { force: true });
    rmSync(fileURLToPath(ownNoteShim), { force: true });
  }
}

function assertNotNull<T>(value: T | null): asserts value is T {
  if (value === null) {
    throw new Error("expected non-null");
  }
}

function captureAndPlan(
  captureOwnNote: (
    state: PondPreviewState,
    title: string,
    text: string,
  ) => { state: PondPreviewState; error: string | null },
  title: string,
  text: string,
  day: PondDay | null,
): { state: PondPreviewState; note: PondNote } {
  let state = createPondPreviewState();
  const captured = captureOwnNote(state, title, text);
  assert.equal(captured.error, null);
  state = captured.state;
  const note = state.customNotes[0];
  assert.ok(note);
  if (day !== null) {
    state = assignPondNote(state, note.id, day);
  }
  return { state, note };
}

const REFERENCE = new Date(2026, 11, 18, 9, 30, 15);

test("ownNoteToMarkdown builds the pond-export format for an own note only", async () => {
  const { ownNoteToMarkdown, captureOwnNote } = await loadPondOwnNoteLib();
  const { state, note } = captureAndPlan(captureOwnNote, "Market list", "milk\neggs", null);
  assert.equal(
    ownNoteToMarkdown(state, note.id),
    `# Market list\n\nmilk\neggs\n\nSaved: yes\nPlanned: not planned\n`,
  );
});

test("ownNoteToMarkdown reflects saved and planned transitions", async () => {
  const { ownNoteToMarkdown, captureOwnNote } = await loadPondOwnNoteLib();
  const today = captureAndPlan(
    captureOwnNote,
    "Call the bank",
    "Ask about the March statement",
    "today",
  );
  assert.equal(
    ownNoteToMarkdown(today.state, today.note.id),
    `# Call the bank\n\nAsk about the March statement\n\nSaved: yes\nPlanned: today\n`,
  );
  const tomorrow = captureAndPlan(
    captureOwnNote,
    "Call the bank",
    "Ask about the March statement",
    "tomorrow",
  );
  assert.equal(
    ownNoteToMarkdown(tomorrow.state, tomorrow.note.id),
    `# Call the bank\n\nAsk about the March statement\n\nSaved: yes\nPlanned: tomorrow\n`,
  );
});

test("ownNoteToMarkdown returns null for sample notes, unknown ids and non-own notes", async () => {
  const { ownNoteToMarkdown, captureOwnNote } = await loadPondOwnNoteLib();
  const state = createPondPreviewState();
  assert.equal(ownNoteToMarkdown(state, POND_SAMPLE_NOTES[0].id), null);
  assert.equal(ownNoteToMarkdown(state, "missing-note"), null);
  const { state: captured } = captureAndPlan(captureOwnNote, "Owned", "words", null);
  assert.equal(ownNoteToMarkdown(captured, POND_SAMPLE_NOTES[0].id), null);
  assert.equal(ownNoteToMarkdown(captured, "missing-note"), null);
});

test("ownNoteToIcs builds a single-owner VCALENDAR for a planned own note", async () => {
  const { ownNoteToIcs, captureOwnNote } = await loadPondOwnNoteLib();
  const { state, note } = captureAndPlan(
    captureOwnNote,
    "Lunch, pond; walk",
    "first line\nsecond\\line; with, commas",
    "today",
  );
  const ics = ownNoteToIcs(state, note.id, REFERENCE);
  assertNotNull(ics);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length ?? 0, 1);
  assert.match(ics, /DTSTART;VALUE=DATE:20261218/);
  assert.match(ics, new RegExp(`UID:pond-${note.id}-today@furma\\.tech`));
  assert.match(ics, /SUMMARY:Lunch\\, pond\\; walk/);
  assert.match(
    ics,
    /DESCRIPTION:first line\\nsecond\\\\line\\; with\\, commas/,
  );
});

test("ownNoteToIcs resolves tomorrow against the reference", async () => {
  const { ownNoteToIcs, captureOwnNote } = await loadPondOwnNoteLib();
  const { state, note } = captureAndPlan(captureOwnNote, "Call mum", "Sunday roast", "tomorrow");
  const ics = ownNoteToIcs(state, note.id, REFERENCE);
  assertNotNull(ics);
  assert.match(ics, /DTSTART;VALUE=DATE:20261219/);
  assert.match(ics, new RegExp(`UID:pond-${note.id}-tomorrow@furma\\.tech`));
});

test("ownNoteToIcs returns null when not own or unplanned", async () => {
  const { ownNoteToIcs, captureOwnNote } = await loadPondOwnNoteLib();
  const state = createPondPreviewState();
  assert.equal(ownNoteToIcs(state, POND_SAMPLE_NOTES[0].id, REFERENCE), null);
  assert.equal(ownNoteToIcs(state, "missing-note", REFERENCE), null);
  const { state: captured, note } = captureAndPlan(captureOwnNote, "Unplanned", "words", null);
  assert.equal(ownNoteToIcs(captured, note.id, REFERENCE), null);
});

test("filenames are deterministic pond-note-<id> files with no separators", async () => {
  const { ownNoteFilename, ownNoteCalendarFilename } = await loadPondOwnNoteLib();
  const note: PondNote = { id: "visitor-note-1", title: "T", text: "x" };
  assert.equal(ownNoteFilename(note), "pond-note-visitor-note-1.md");
  assert.equal(ownNoteCalendarFilename(note.id, "today"), "pond-note-visitor-note-1-today.ics");
  assert.equal(ownNoteCalendarFilename(note.id, "tomorrow"), "pond-note-visitor-note-1-tomorrow.ics");
  const hostile = ownNoteFilename({ id: "a/b c\\d", title: "T", text: "x" });
  assert.ok(hostile.startsWith("pond-note-"));
  assert.ok(hostile.endsWith(".md"));
  assert.ok(!/[\/\\\s]/.test(hostile));
});

test("the component wires both Blob downloads, filenames, tracking and no storage or network", () => {
  const component = read("../src/components/portfolio/PondOwnNote.tsx");
  assert.match(component, /from "@\/lib\/pond-own-note"/);
  assert.match(component, /ownNoteToMarkdown\(/);
  assert.match(component, /ownNoteToIcs\(/);
  assert.match(component, /ownNoteFilename\(/);
  assert.match(component, /ownNoteCalendarFilename\(/);
  assert.match(component, /new Blob\(\[markdown\]/);
  assert.match(component, /text\/markdown/);
  assert.match(component, /new Blob\(\[ics\]/);
  assert.match(component, /text\/calendar/);
  assert.match(component, /URL\.createObjectURL/);
  assert.match(component, /URL\.revokeObjectURL/);
  assert.match(component, /anchor\.download/);
  assert.match(component, /document\.body\.append\(anchor\)/);
  assert.match(component, /anchor\.click\(\)/);
  assert.match(component, /anchor\.remove\(\)/);
  assert.match(component, /trackEvent\("pond_own_note_download", \{ product: "pond" \}\)/);
  assert.match(component, /trackEvent\("pond_own_calendar_download", \{ product: "pond" \}\)/);
  assert.match(component, /Download note \(.md\)/);
  assert.match(component, /Add to calendar \(.ics\)/);
  assert.doesNotMatch(component, /localStorage|sessionStorage/);
  assert.doesNotMatch(component, /fetch\(|XMLHttpRequest|sendBeacon/);
});

test("the server render offers no inert controls and keeps the page-only promise", async () => {
  const { PondOwnNote } = await loadPondOwnNoteComponent();
  const markup = renderToStaticMarkup(createElement(PondOwnNote));
  assert.match(markup, /Your own note/);
  assert.match(markup, /stays on this page only/);
  assert.match(markup, /Nothing captured yet/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.equal(markup.match(/<input/g)?.length ?? 0, 0);
  assert.equal(markup.match(/<textarea/g)?.length ?? 0, 0);
});
