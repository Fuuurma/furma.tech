import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  POND_SAMPLE_NOTES,
  assignPondNote,
  capturePondNote,
  createPondPreviewState,
  pondNoteInState,
  resetPondPreviewState,
  savePondNote,
  searchPondNotes,
  unplanPondNote,
} from "../src/lib/pond-preview.ts";

test("capturing trims a title and text into the library without mutating the prior state", () => {
  const start = createPondPreviewState();
  assert.deepEqual(start.customNotes, []);
  const captured = capturePondNote(start, "  Grocery run  ", "  milk\n  and bread  ");
  assert.deepEqual(captured.customNotes, [
    { id: "visitor-note-1", title: "Grocery run", text: "milk\n  and bread" },
  ]);
  assert.deepEqual(captured.library, ["visitor-note-1"]);
  assert.deepEqual(start.customNotes, []);
  assert.deepEqual(start.library, []);
});

test("an empty title or text after trimming is rejected untouched", () => {
  const start = createPondPreviewState();
  assert.equal(capturePondNote(start, "", "some words"), start);
  assert.equal(capturePondNote(start, "A title", "   "), start);
  assert.equal(capturePondNote(start, " \n ", "some words"), start);
  assert.equal(capturePondNote(start, "A title", "\n\t"), start);
});

test("captured ids count upward and each note joins the library once", () => {
  let state = createPondPreviewState();
  state = capturePondNote(state, "First", "one");
  state = capturePondNote(state, "Second", "two");
  assert.deepEqual(state.customNotes.map((note) => note.id), [
    "visitor-note-1",
    "visitor-note-2",
  ]);
  assert.deepEqual(state.library, ["visitor-note-1", "visitor-note-2"]);
});

test("search matches title or text case-insensitively in library order", () => {
  let state = createPondPreviewState();
  state = capturePondNote(state, "Deep work", "Phone away");
  state = savePondNote(state, POND_SAMPLE_NOTES[0].id);
  state = capturePondNote(state, "Errand", "pick up the phone");
  assert.deepEqual(
    searchPondNotes(state, "PHONE").map((note) => note.title),
    ["Deep work", "Errand"],
  );
  assert.deepEqual(
    searchPondNotes(state, "filing").map((note) => note.title),
    [POND_SAMPLE_NOTES[0].title],
  );
  assert.deepEqual(
    searchPondNotes(state, "  ").map((note) => note.id),
    state.library,
  );
});

test("search skips unknown library ids instead of throwing", () => {
  const state = {
    ...createPondPreviewState(),
    library: ["missing-note", POND_SAMPLE_NOTES[0].id],
  };
  assert.deepEqual(
    searchPondNotes(state, "").map((note) => note.id),
    [POND_SAMPLE_NOTES[0].id],
  );
  assert.doesNotThrow(() => searchPondNotes(state, "note"));
});

test("a note resolves from state: custom first, then sample, else null", () => {
  const state = capturePondNote(createPondPreviewState(), "Call back", "Ask about the invoice");
  const custom = state.customNotes[0];
  assert.deepEqual(pondNoteInState(state, custom.id), custom);
  assert.deepEqual(pondNoteInState(state, POND_SAMPLE_NOTES[0].id), POND_SAMPLE_NOTES[0]);
  assert.equal(pondNoteInState(state, "missing-note"), null);
});

test("a custom note saves once, moves between days without duplication, and unplans", () => {
  let state = capturePondNote(createPondPreviewState(), "Call back", "Ask about the invoice");
  const custom = state.customNotes[0];
  assert.equal(savePondNote(state, custom.id), state);
  state = assignPondNote(state, custom.id, "today");
  assert.deepEqual(state.plan.today, [custom.id]);
  state = assignPondNote(state, custom.id, "tomorrow");
  assert.deepEqual(state.plan.today, []);
  assert.deepEqual(state.plan.tomorrow, [custom.id]);
  assert.deepEqual(state.library, [custom.id]);
  assert.deepEqual(state.customNotes, [custom]);
  state = unplanPondNote(state, custom.id);
  assert.deepEqual(state.plan.tomorrow, []);
  assert.deepEqual(state.library, [custom.id]);
  assert.deepEqual(state.customNotes, [custom]);
});

test("savePondNote accepts a custom id that is only in customNotes", () => {
  const note = { id: "visitor-note-1", title: "Kept", text: "Somewhere safe" };
  const state = { ...createPondPreviewState(), customNotes: [note] };
  assert.deepEqual(savePondNote(state, note.id).library, [note.id]);
});

test("reset clears captured notes, their plans and the library", () => {
  let state = capturePondNote(createPondPreviewState(), "Temporary", "Not kept");
  state = assignPondNote(state, state.customNotes[0].id, "today");
  const reset = resetPondPreviewState();
  assert.deepEqual(reset.customNotes, []);
  assert.deepEqual(reset.library, []);
  assert.deepEqual(reset.plan, { today: [], tomorrow: [] });
  assert.notEqual(reset, state);
});

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type PondPreviewModule = {
  PondPreviewView: (props: {
    state: ReturnType<typeof createPondPreviewState>;
    hydrated: boolean;
    capture?: {
      title: string;
      text: string;
      onTitle: (value: string) => void;
      onText: (value: string) => void;
      onSave: () => void;
    };
    search?: { query: string; onChange: (value: string) => void };
    onSave: (noteId: string) => void;
    onAssign: (noteId: string, day: "today" | "tomorrow") => void;
    onUnplan: (noteId: string) => void;
    onDownload: (noteId: string) => void;
    onReset: () => void;
  }) => React.ReactNode;
};

async function loadPondPreviewModule(): Promise<PondPreviewModule> {
  moduleCounter += 1;
  const exportName = `.pond-export-shim-${process.pid}-${moduleCounter}.mjs`;
  const exportSource = read("../src/lib/pond-export.ts").replace(
    /from\s+"@\/lib\/pond-preview"/g,
    'from "../src/lib/pond-preview.ts"',
  );
  const exportGenerated = fileURLToPath(new URL(`./${exportName}`, import.meta.url));
  writeFileSync(
    exportGenerated,
    transpileModule(exportSource, {
      compilerOptions: {
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName: "pond-export.ts",
    }).outputText,
  );
  const source = read("../src/components/portfolio/PondPreview.tsx")
    .replace(/from\s+"@\/lib\/pond-preview"/g, 'from "../src/lib/pond-preview.ts"')
    .replace(/from\s+"@\/lib\/pond-export"/g, `from "./${exportName}"`);
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "PondPreview.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.pond-capture-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as PondPreviewModule;
  } finally {
    rmSync(generated, { force: true });
    rmSync(exportGenerated, { force: true });
  }
}

const noop = () => {};

function renderPreview(
  preview: PondPreviewModule,
  state: ReturnType<typeof createPondPreviewState>,
  query: string,
): string {
  return renderToStaticMarkup(createElement(preview.PondPreviewView, {
    state,
    hydrated: true,
    capture: { title: "", text: "", onTitle: noop, onText: noop, onSave: noop },
    search: { query, onChange: noop },
    onSave: noop,
    onAssign: noop,
    onUnplan: noop,
    onDownload: noop,
    onReset: noop,
  }));
}

test("the preview offers capture and search controls and filters the library by words", async () => {
  const preview = await loadPondPreviewModule();
  let state = capturePondNote(createPondPreviewState(), "Invoice", "Ask about the March bill");
  state = capturePondNote(state, "Groceries", "milk and bread");
  const markup = renderPreview(preview, state, "MILK");
  assert.match(markup, /<form/);
  assert.match(markup, /id="pond-capture-title"/);
  assert.match(markup, /id="pond-capture-text"/);
  assert.match(markup, /id="pond-library-search"/);
  assert.match(markup, /Groceries/);
  assert.doesNotMatch(markup, /Invoice/);
});

test("an unmatched search shows the accessible empty state, not an error", async () => {
  const preview = await loadPondPreviewModule();
  const state = capturePondNote(createPondPreviewState(), "Invoice", "Ask about the March bill");
  const markup = renderPreview(preview, state, "zzz");
  assert.match(markup, /role="status"/);
  assert.match(markup, /No saved note matches “zzz”./);
  assert.doesNotMatch(markup, /Invoice/);
});
