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
  POND_SAMPLE_NOTES,
  assignPondNote,
  createPondPreviewState,
  resetPondPreviewState,
  savePondNote,
  unplanPondNote,
} from "../src/lib/pond-preview.ts";

const [firstNote, secondNote] = POND_SAMPLE_NOTES;

test("the two studio sample notes are short, distinct and start outside the library", () => {
  assert.equal(POND_SAMPLE_NOTES.length, 2);
  assert.ok(firstNote);
  assert.ok(secondNote);
  assert.notEqual(firstNote.id, secondNote.id);
  assert.notEqual(firstNote.title, secondNote.title);
  assert.notEqual(firstNote.text, secondNote.text);
  for (const note of POND_SAMPLE_NOTES) {
    assert.ok(note.title.length < 60);
    assert.ok(note.text.length < 240);
  }
  const state = createPondPreviewState();
  assert.deepEqual(state.library, []);
  assert.deepEqual(state.plan.today, []);
  assert.deepEqual(state.plan.tomorrow, []);
});

test("saving either note is idempotent and never mutates the prior state", () => {
  const start = createPondPreviewState();
  const saved = savePondNote(start, firstNote.id);
  assert.deepEqual(saved.library, [firstNote.id]);
  assert.deepEqual(start.library, []);
  assert.equal(savePondNote(saved, firstNote.id), saved);
  const both = savePondNote(saved, secondNote.id);
  assert.deepEqual(both.library, [firstNote.id, secondNote.id]);
  assert.equal(savePondNote(both, secondNote.id), both);
});

test("a saved note assigns to a day and repeats never duplicate it", () => {
  const saved = savePondNote(createPondPreviewState(), firstNote.id);
  const planned = assignPondNote(saved, firstNote.id, "today");
  assert.deepEqual(planned.plan.today, [firstNote.id]);
  assert.deepEqual(planned.plan.tomorrow, []);
  assert.equal(assignPondNote(planned, firstNote.id, "today"), planned);
});

test("moving a note clears its old day while both notes can share one day", () => {
  let state = savePondNote(createPondPreviewState(), firstNote.id);
  state = savePondNote(state, secondNote.id);
  state = assignPondNote(state, firstNote.id, "today");
  state = assignPondNote(state, secondNote.id, "today");
  assert.deepEqual(state.plan.today, [firstNote.id, secondNote.id]);

  state = assignPondNote(state, firstNote.id, "tomorrow");
  assert.deepEqual(state.plan.today, [secondNote.id]);
  assert.deepEqual(state.plan.tomorrow, [firstNote.id]);
  assert.deepEqual(state.library, [firstNote.id, secondNote.id]);
});

test("unplanning leaves the readable library copy and reset restores the initial example", () => {
  let state = savePondNote(createPondPreviewState(), firstNote.id);
  state = assignPondNote(state, firstNote.id, "tomorrow");
  const unplanned = unplanPondNote(state, firstNote.id);
  assert.deepEqual(unplanned.plan.tomorrow, []);
  assert.deepEqual(unplanned.library, [firstNote.id]);
  assert.equal(unplanPondNote(unplanned, firstNote.id), unplanned);

  const reset = resetPondPreviewState();
  assert.deepEqual(reset, createPondPreviewState());
  assert.notEqual(reset, state);
});

test("unsaved and unknown notes cannot enter a day", () => {
  const start = createPondPreviewState();
  assert.equal(assignPondNote(start, firstNote.id, "today"), start);
  assert.equal(savePondNote(start, "missing-note"), start);
  const saved = savePondNote(start, firstNote.id);
  assert.equal(assignPondNote(saved, "missing-note", "today"), saved);
  assert.equal(assignPondNote(saved, firstNote.id, "wednesday" as "today"), saved);
  assert.equal(unplanPondNote(saved, "missing-note"), saved);
});

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type PondPreviewModule = {
  PondPreview: () => React.ReactNode;
  PondPreviewView: (props: {
    state: ReturnType<typeof createPondPreviewState>;
    hydrated: boolean;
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
    new URL(`./.pond-preview-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as PondPreviewModule;
  } finally {
    rmSync(generated, { force: true });
    rmSync(exportGenerated, { force: true });
  }
}

test(
  "the case page mounts the illustrative walkthrough in place of the static feature list",
  () => {
    const page = read("../src/app/portfolio/pond/page.tsx");
    assert.match(page, /import \{ PondPreview \} from "@\/components\/portfolio\/PondPreview";/);
    assert.match(page, /<PondPreview \/>/);
    assert.doesNotMatch(page, /ProjectFeatures/);
    assert.doesNotMatch(page, /CalendarCheck|Inbox|WifiOff/);
    assert.match(page, /label="Shape"/);
    assert.match(page, /Concept visual — illustrative mock, not a product screenshot/);
    assert.match(page, /The capture half is built and in daily use/);
    assert.match(page, /primaryLabel="Write about Pond"/);
    assert.equal(page.match(/<PondPreview \/>/g)?.length, 1);
  },
);

test("the production preview uses the pure transitions and hydration-gated native controls", () => {
  const component = read("../src/components/portfolio/PondPreview.tsx");
  assert.match(component, /from "@\/lib\/pond-preview"/);
  assert.match(component, /savePondNote\(/);
  assert.match(component, /assignPondNote\(/);
  assert.match(component, /unplanPondNote\(/);
  assert.match(component, /resetPondPreviewState\(/);
  assert.match(component, /useSyncExternalStore\(/);
  assert.match(component, /role="status"/);
  assert.match(component, /focus-visible/);
  assert.match(component, /requestAnimationFrame/);
  assert.doesNotMatch(component, /tabIndex=\{0\}/);
});

test("the server render is readable and offers no inert controls", async () => {
  const { PondPreview } = await loadPondPreviewModule();
  const markup = renderToStaticMarkup(createElement(PondPreview));
  assert.match(markup, /Two studio notes wait at capture/);
  assert.match(markup, /Changes in this example disappear when the page reloads/);
  for (const note of POND_SAMPLE_NOTES) {
    assert.match(markup, new RegExp(note.title));
    assert.match(markup, new RegExp(note.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(markup, /Library/);
  assert.match(markup, /Today/);
  assert.match(markup, /Tomorrow/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.doesNotMatch(markup, /Save to library/);
  assert.doesNotMatch(markup, /Reset the Pond example/);
});

test("the populated production view derives library and day output from one state", async () => {
  const { PondPreviewView } = await loadPondPreviewModule();
  let state = savePondNote(createPondPreviewState(), firstNote.id);
  state = savePondNote(state, secondNote.id);
  state = assignPondNote(state, firstNote.id, "today");
  state = assignPondNote(state, secondNote.id, "today");
  state = assignPondNote(state, firstNote.id, "tomorrow");
  const markup = renderToStaticMarkup(createElement(PondPreviewView, {
    state,
    hydrated: true,
    onSave: () => {},
    onAssign: () => {},
    onUnplan: () => {},
    onDownload: () => {},
    onReset: () => {},
  }));
  assert.match(markup, new RegExp(`Remove “${firstNote.title}” from Tomorrow`));
  assert.match(markup, new RegExp(`Remove “${secondNote.title}” from Today`));
  assert.match(markup, new RegExp(`Move “${firstNote.title}” to Today`));
  assert.match(markup, new RegExp(`Move “${secondNote.title}” to Tomorrow`));
  assert.match(markup, /Reset the Pond example/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 7);
  assert.ok(markup.indexOf(firstNote.title) !== -1);
  assert.ok(markup.indexOf(firstNote.text) !== -1);
  assert.ok(markup.indexOf(secondNote.text) !== -1);
  const tomorrowMarkup = markup.slice(markup.indexOf('aria-labelledby="pond-preview-tomorrow"'));
  assert.match(tomorrowMarkup, new RegExp(firstNote.title));
  assert.doesNotMatch(tomorrowMarkup, new RegExp(secondNote.title));
});
