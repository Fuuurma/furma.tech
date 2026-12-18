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
  type PondNote,
} from "../src/lib/pond-preview.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type PondExportModule = {
  pondNoteToMarkdown: (
    state: ReturnType<typeof createPondPreviewState>,
    noteId: string,
  ) => string | null;
  pondNoteFilename: (note: PondNote) => string;
};

async function loadPondExportModule(): Promise<PondExportModule> {
  const source = read("../src/lib/pond-export.ts").replace(
    /from\s+"@\/lib\/pond-preview"/g,
    'from "../src/lib/pond-preview.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "pond-export.ts",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.pond-export-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as PondExportModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

test("a captured note exports its heading, verbatim text and state metadata", async () => {
  const { pondNoteToMarkdown } = await loadPondExportModule();
  const state = capturePondNote(createPondPreviewState(), "Market list", "milk\neggs");
  const note = state.customNotes[0];
  assert.ok(note);
  const markdown = pondNoteToMarkdown(state, note.id);
  assert.equal(
    markdown,
    `# Market list\n\nmilk\neggs\n\nSaved: yes\nPlanned: not planned\n`,
  );
});

test("planned day metadata follows assignPondNote transitions", async () => {
  const { pondNoteToMarkdown } = await loadPondExportModule();
  const noteId = POND_SAMPLE_NOTES[0].id;
  let state = savePondNote(createPondPreviewState(), noteId);
  assert.ok(pondNoteToMarkdown(state, noteId)?.includes("Saved: yes"));
  assert.ok(pondNoteToMarkdown(state, noteId)?.includes("Planned: not planned"));
  state = assignPondNote(state, noteId, "today");
  assert.ok(pondNoteToMarkdown(state, noteId)?.includes("Planned: today"));
  state = assignPondNote(state, noteId, "tomorrow");
  assert.ok(pondNoteToMarkdown(state, noteId)?.includes("Planned: tomorrow"));
  assert.ok(pondNoteToMarkdown(state, noteId)?.includes("Saved: yes"));
});

test("a resolvable note outside the library reports its real saved state", async () => {
  const { pondNoteToMarkdown } = await loadPondExportModule();
  const note = POND_SAMPLE_NOTES[1];
  const markdown = pondNoteToMarkdown(createPondPreviewState(), note.id);
  assert.ok(markdown !== null);
  assert.ok(markdown.startsWith(`# ${note.title}\n`));
  assert.ok(markdown.includes(note.text));
  assert.ok(markdown.includes("Saved: no"));
  assert.ok(markdown.includes("Planned: not planned"));
});

test("an unknown note id returns null instead of inventing a file", async () => {
  const { pondNoteToMarkdown } = await loadPondExportModule();
  const state = capturePondNote(createPondPreviewState(), "Kept", "words");
  assert.equal(pondNoteToMarkdown(state, "missing-note"), null);
  assert.equal(pondNoteToMarkdown(createPondPreviewState(), "missing-note"), null);
});

test("filenames are pond-note-<id>.md with no path separators or spaces", async () => {
  const { pondNoteFilename } = await loadPondExportModule();
  const [sample] = POND_SAMPLE_NOTES;
  assert.ok(sample);
  assert.equal(pondNoteFilename(sample), `pond-note-${sample.id}.md`);
  const state = capturePondNote(createPondPreviewState(), "T", "x");
  const custom = state.customNotes[0];
  assert.ok(custom);
  assert.equal(pondNoteFilename(custom), `pond-note-${custom.id}.md`);
  const hostile = pondNoteFilename({ id: "a/b c\\d", title: "T", text: "x" });
  assert.ok(hostile.startsWith("pond-note-"));
  assert.ok(hostile.endsWith(".md"));
  assert.ok(!/[\/\\\s]/.test(hostile));
});
