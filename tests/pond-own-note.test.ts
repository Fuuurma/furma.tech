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
  searchPondNotes,
  type PondNote,
  type PondPreviewState,
} from "../src/lib/pond-preview.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type OwnNoteModule = {
  OWN_NOTE_TEXT_LIMIT: number;
  captureOwnNote: (
    state: PondPreviewState,
    title: string,
    text: string,
  ) => { state: PondPreviewState; error: string | null };
  composeOwnNoteSummary: (note: PondNote, day: "today" | "tomorrow" | null) => string;
};

async function loadOwnNoteModule(): Promise<OwnNoteModule> {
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
    new URL(`./.pond-own-note-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as OwnNoteModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

test("captureOwnNote rejects whitespace-only titles and texts without touching state", async () => {
  const { captureOwnNote } = await loadOwnNoteModule();
  const start = createPondPreviewState();
  const cases: [string, string][] = [
    ["", "some words"],
    ["   ", "some words"],
    ["\n\t ", "some words"],
    ["A title", ""],
    ["A title", "   "],
    ["A title", "\n\t"],
    [" \n ", " \n "],
  ];
  for (const [title, text] of cases) {
    const result = captureOwnNote(start, title, text);
    assert.equal(result.state, start);
    assert.ok(typeof result.error === "string" && result.error.length > 0);
  }
  assert.deepEqual(start.customNotes, []);
  assert.deepEqual(start.library, []);
});

test("captureOwnNote rejects text past the limit and accepts the boundary", async () => {
  const { OWN_NOTE_TEXT_LIMIT, captureOwnNote } = await loadOwnNoteModule();
  const start = createPondPreviewState();
  const over = captureOwnNote(start, "Long note", "x".repeat(OWN_NOTE_TEXT_LIMIT + 1));
  assert.equal(over.state, start);
  assert.ok(typeof over.error === "string" && over.error.length > 0);
  const padded = captureOwnNote(
    start,
    "Long note",
    `  ${"x".repeat(OWN_NOTE_TEXT_LIMIT)}  `,
  );
  assert.equal(padded.error, null);
  assert.notEqual(padded.state, start);
});

test("a successful capture trims into the library and lands in search results", async () => {
  const { captureOwnNote } = await loadOwnNoteModule();
  const start = createPondPreviewState();
  const result = captureOwnNote(start, "  Market list  ", "  milk\n  and eggs  ");
  assert.equal(result.error, null);
  assert.notEqual(result.state, start);
  assert.deepEqual(result.state.customNotes, [
    { id: "visitor-note-1", title: "Market list", text: "milk\n  and eggs" },
  ]);
  assert.deepEqual(result.state.library, ["visitor-note-1"]);
  assert.deepEqual(
    searchPondNotes(result.state, "EGGS").map((note) => note.id),
    ["visitor-note-1"],
  );
  assert.deepEqual(
    searchPondNotes(result.state, "market").map((note) => note.id),
    ["visitor-note-1"],
  );
  assert.deepEqual(start.customNotes, []);
  assert.deepEqual(start.library, []);
});

test("assigning puts the own note on the chosen day and the summary names it", async () => {
  const { captureOwnNote, composeOwnNoteSummary } = await loadOwnNoteModule();
  const captured = captureOwnNote(
    createPondPreviewState(),
    "Call the bank",
    "Ask about the March statement",
  );
  assert.equal(captured.error, null);
  const note = captured.state.customNotes[0];
  assert.ok(note);
  const planned = assignPondNote(captured.state, note.id, "tomorrow");
  assert.deepEqual(planned.plan.tomorrow, [note.id]);
  assert.deepEqual(planned.plan.today, []);
  assert.deepEqual(planned.library, [note.id]);
  assert.ok(
    searchPondNotes(planned, "statement").some((entry) => entry.id === note.id),
  );
  const summary = composeOwnNoteSummary(note, "tomorrow");
  assert.match(summary, /Call the bank/);
  assert.match(summary, /Tomorrow/);
  assert.match(composeOwnNoteSummary(note, "today"), /Today/);
  assert.match(composeOwnNoteSummary(note, null), /no day yet/);
});

test("a fresh state contains no trace of a captured note", async () => {
  const { captureOwnNote } = await loadOwnNoteModule();
  const used = captureOwnNote(createPondPreviewState(), "Temporary", "Not kept");
  assert.equal(used.error, null);
  const fresh = createPondPreviewState();
  assert.deepEqual(fresh.customNotes, []);
  assert.deepEqual(fresh.library, []);
  assert.deepEqual(fresh.plan, { today: [], tomorrow: [] });
  assert.deepEqual(searchPondNotes(fresh, "Temporary"), []);
});

type PondOwnNoteModule = {
  PondOwnNote: () => React.ReactNode;
};

async function loadPondOwnNoteComponent(): Promise<PondOwnNoteModule> {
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
      new URL(`./.pond-own-note-shim-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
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
    new URL(`./.pond-own-note-view-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as PondOwnNoteModule;
  } finally {
    rmSync(generated, { force: true });
    rmSync(fileURLToPath(ownNoteShim), { force: true });
  }
}

test("the case page mounts the own-note panel right after the sample walkthrough", () => {
  const page = read("../src/app/portfolio/pond/page.tsx");
  assert.match(page, /import \{ PondOwnNote \} from "@\/components\/portfolio\/PondOwnNote";/);
  const previewAt = page.indexOf("<PondPreview />");
  const ownAt = page.indexOf("<PondOwnNote />");
  const continuationAt = page.indexOf("<PortfolioExampleContinuation");
  assert.ok(previewAt !== -1 && ownAt !== -1 && continuationAt !== -1);
  assert.ok(previewAt < ownAt && ownAt < continuationAt);
});

test("the own-note panel wires capture, search, assign, errors and analytics without persisting", () => {
  const component = read("../src/components/portfolio/PondOwnNote.tsx");
  assert.match(component, /from "@\/lib\/pond-own-note"/);
  assert.match(component, /captureOwnNote\(/);
  assert.match(component, /composeOwnNoteSummary\(/);
  assert.match(component, /searchPondNotes\(/);
  assert.match(component, /assignPondNote\(/);
  assert.match(component, /createPondPreviewState/);
  assert.match(component, /trackEvent\("byo_note_captured", \{ product: "pond" \}\)/);
  assert.match(component, /aria-describedby/);
  assert.match(component, /stays on this page only/);
  assert.doesNotMatch(component, /localStorage|sessionStorage/);
  assert.doesNotMatch(component, /fetch\(|XMLHttpRequest|sendBeacon/);
});

test("the server render explains the loop and offers no inert controls", async () => {
  const { PondOwnNote } = await loadPondOwnNoteComponent();
  const markup = renderToStaticMarkup(createElement(PondOwnNote));
  assert.match(markup, /Your own note/);
  assert.match(markup, /stays on this page only/);
  assert.match(markup, /Nothing captured yet/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.equal(markup.match(/<input/g)?.length ?? 0, 0);
  assert.equal(markup.match(/<textarea/g)?.length ?? 0, 0);
});
