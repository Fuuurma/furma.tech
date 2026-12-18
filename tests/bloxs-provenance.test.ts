import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  BLOXS_PROVENANCE_SAMPLES,
  BLOXS_SAMPLE_DISCLAIMER,
  bloxsProvenanceById,
} from "../src/lib/bloxs-provenance.ts";

const FIELDS = [
  "piece",
  "source",
  "licence",
  "mechanics",
  "notTaken",
  "rebuilt",
] as const;

const FIELD_LABELS = [
  "Piece",
  "Named source",
  "Licence",
  "Mechanics studied",
  "Deliberately not taken",
  "Rebuilt note",
] as const;

test("three sample records each carry all six provenance fields", () => {
  assert.equal(BLOXS_PROVENANCE_SAMPLES.length, 3);
  const ids = new Set(BLOXS_PROVENANCE_SAMPLES.map((record) => record.id));
  assert.equal(ids.size, 3);
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    for (const field of FIELDS) {
      assert.equal(typeof record[field], "string", `${record.id} needs ${field}`);
      assert.ok(record[field].trim().length > 0, `${record.id} needs a ${field} value`);
    }
  }
});

test("the selector returns the record by id and undefined for unknown ids", () => {
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    assert.equal(bloxsProvenanceById(record.id), record);
  }
  assert.equal(bloxsProvenanceById("missing-piece"), undefined);
  assert.equal(bloxsProvenanceById(""), undefined);
});

test("the disclaimer constant marks the records as illustrative samples, not catalogue entries", () => {
  assert.match(BLOXS_SAMPLE_DISCLAIMER, /illustrative|sample/i);
  assert.match(BLOXS_SAMPLE_DISCLAIMER, /not catalogue entries/i);
});

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

type BloxsProvenanceModule = {
  BloxsProvenance: () => React.ReactNode;
  BloxsProvenanceView: (props: {
    selectedId: string;
    hydrated: boolean;
    onSelect: (id: string) => void;
  }) => React.ReactNode;
};

let moduleCounter = 0;

async function loadBloxsProvenanceModule(): Promise<BloxsProvenanceModule> {
  const source = read("../src/components/portfolio/BloxsProvenance.tsx").replace(
    /from\s+"@\/lib\/bloxs-provenance"/,
    'from "../src/lib/bloxs-provenance.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "BloxsProvenance.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.bloxs-provenance-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as BloxsProvenanceModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

test("the server render lists every field of the first sample as a definition list", async () => {
  const { BloxsProvenance } = await loadBloxsProvenanceModule();
  const markup = renderToStaticMarkup(createElement(BloxsProvenance));
  const first = BLOXS_PROVENANCE_SAMPLES[0];
  assert.match(markup, /<dl/);
  assert.equal(markup.match(/<dt/g)?.length, FIELD_LABELS.length);
  assert.equal(markup.match(/<dd/g)?.length, FIELD_LABELS.length);
  for (const label of FIELD_LABELS) {
    assert.ok(markup.includes(label), `the record must list ${label}`);
  }
  for (const field of FIELDS) {
    assert.ok(markup.includes(first[field]), `the first record's ${field} must render`);
  }
  assert.match(markup, /aria-live="polite"/);
  assert.match(markup, new RegExp(`Showing the record for “${first.piece}”`));
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
});

test("the hydrated view switches pieces with pressed buttons and announces the selection", async () => {
  const { BloxsProvenanceView } = await loadBloxsProvenanceModule();
  const second = BLOXS_PROVENANCE_SAMPLES[1];
  const markup = renderToStaticMarkup(
    createElement(BloxsProvenanceView, {
      selectedId: second.id,
      hydrated: true,
      onSelect: () => {},
    }),
  );
  assert.equal(markup.match(/<button/g)?.length, BLOXS_PROVENANCE_SAMPLES.length);
  assert.equal(markup.match(/aria-pressed="true"/g)?.length, 1);
  assert.equal(
    markup.match(/aria-pressed="false"/g)?.length,
    BLOXS_PROVENANCE_SAMPLES.length - 1,
  );
  assert.match(markup, /min-h-\[44px\]/);
  assert.match(markup, /focus-visible/);
  assert.match(markup, new RegExp(`Showing the record for “${second.piece}”`));
  for (const field of FIELDS) {
    assert.ok(markup.includes(second[field]), `the selected record's ${field} must render`);
  }
});

test("the production component follows the Pond hydration pattern without persisting", () => {
  const component = read("../src/components/portfolio/BloxsProvenance.tsx");
  assert.match(component, /useSyncExternalStore\(/);
  assert.match(component, /useState/);
  assert.match(component, /aria-pressed/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /focus-visible/);
  assert.match(component, /<dl/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|document\.cookie/);
});

test("the bloxs page slots the inspector between features and state and keeps the rest", () => {
  const page = read("../src/app/portfolio/bloxs/page.tsx");
  assert.match(
    page,
    /import \{ BloxsProvenance \} from "@\/components\/portfolio\/BloxsProvenance";/,
  );
  assert.match(page, /<BloxsProvenance \/>/);
  assert.equal(page.match(/<BloxsProvenance \/>/g)?.length, 1);
  assert.match(page, /<ProjectSection id="example" className="scroll-mt-24">/);
  const featuresAt = page.indexOf("label=\"Method\"");
  const exampleAt = page.indexOf('id="example"');
  const stateAt = page.indexOf('label="State"');
  assert.ok(featuresAt !== -1 && exampleAt > featuresAt && stateAt > exampleAt);
  assert.match(page, /Concept visual — illustrative mock, not a product screenshot/);
  assert.match(page, /primaryLabel="Write about Bloxs"/);
});

test("the bloxs page and the inspector keep the closed door with no http literal", () => {
  assert.doesNotMatch(read("../src/app/portfolio/bloxs/page.tsx"), /https?:\/\//);
  assert.doesNotMatch(
    read("../src/components/portfolio/BloxsProvenance.tsx"),
    /https?:\/\//,
  );
});
