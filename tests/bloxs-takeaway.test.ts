import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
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
  BLOXS_PROVENANCE_SAMPLES,
  BLOXS_SAMPLE_DISCLAIMER,
  bloxsProvenanceById,
  type BloxsProvenanceRecord,
} from "../src/lib/bloxs-provenance.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface TakeawayLib {
  buildBloxsTakeaway: (record: unknown) => string;
}

interface TakeawayComponent {
  BloxsTakeaway: () => React.ReactNode;
}

let moduleCounter = 0;

function transpileToTempModule(
  source: string,
  fileName: string,
  replacements: readonly (readonly [string, string])[],
): string {
  let rewritten = source;
  for (const [from, to] of replacements) {
    assert.ok(
      rewritten.includes(from),
      `${fileName} must keep the import specifier ${from}`,
    );
    rewritten = rewritten.replaceAll(from, to);
  }
  const transpiled = transpileModule(rewritten, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(
      `./.bloxs-takeaway-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  return generated;
}

async function loadTakeawayModules(): Promise<{
  lib: TakeawayLib;
  component: TakeawayComponent;
}> {
  const libFile = transpileToTempModule(
    read("../src/lib/bloxs-takeaway.ts"),
    "bloxs-takeaway.ts",
    [['from "./bloxs-provenance"', 'from "../src/lib/bloxs-provenance.ts"']],
  );
  const libBase = basename(libFile);
  const componentFile = transpileToTempModule(
    read("../src/components/portfolio/BloxsTakeaway.tsx"),
    "BloxsTakeaway.tsx",
    [
      [
        'from "@/lib/bloxs-provenance"',
        'from "../src/lib/bloxs-provenance.ts"',
      ],
      ['from "@/lib/bloxs-takeaway"', `from "./${libBase}"`],
      ['from "@/lib/track-event"', 'from "../src/lib/track-event.ts"'],
    ],
  );
  try {
    const lib = (await import(pathToFileURL(libFile).href)) as TakeawayLib;
    const component = (await import(
      pathToFileURL(componentFile).href
    )) as TakeawayComponent;
    return { lib, component };
  } finally {
    rmSync(libFile, { force: true });
    rmSync(componentFile, { force: true });
  }
}

test("a known record builds a markdown brief with piece, source, study, rebuild and disclaimer", async () => {
  const { lib } = await loadTakeawayModules();
  const record = bloxsProvenanceById("dialog-focus");
  assert.ok(record);
  const brief = lib.buildBloxsTakeaway(record);
  assert.equal(typeof brief, "string");
  assert.match(brief, /^# /m);
  assert.ok(brief.includes(record.piece));
  assert.ok(brief.includes(record.source));
  assert.ok(brief.includes(record.licence));
  assert.ok(brief.includes(record.mechanics));
  assert.ok(brief.includes(record.notTaken));
  assert.ok(brief.includes(record.rebuilt));
  assert.ok(brief.includes(BLOXS_SAMPLE_DISCLAIMER));
});

test("every sample record produces its own brief carrying the shared disclaimer", async () => {
  const { lib } = await loadTakeawayModules();
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    const brief = lib.buildBloxsTakeaway(record);
    assert.ok(brief.includes(record.piece), `${record.id} names its piece`);
    assert.ok(brief.includes(record.source), `${record.id} names its source`);
    assert.ok(brief.includes(record.rebuilt), `${record.id} keeps the rebuild`);
    assert.ok(
      brief.includes(BLOXS_SAMPLE_DISCLAIMER),
      `${record.id} keeps the disclaimer`,
    );
  }
});

test("unknown and empty records fall back to a minimal honest brief and never throw", async () => {
  const { lib } = await loadTakeawayModules();
  const empties: unknown[] = [
    undefined,
    null,
    {},
    { piece: "   " },
    "not-a-record",
    42,
  ];
  for (const empty of empties) {
    const brief = lib.buildBloxsTakeaway(empty);
    assert.equal(typeof brief, "string");
    assert.match(brief, /Bloxs/);
    assert.ok(brief.includes(BLOXS_SAMPLE_DISCLAIMER));
    for (const record of BLOXS_PROVENANCE_SAMPLES) {
      assert.ok(
        !brief.includes(record.piece),
        `fallback must not invent the piece ${record.piece}`,
      );
    }
  }
});

test("the rendered component offers a copy button and previews the first piece's brief", async () => {
  const { component } = await loadTakeawayModules();
  const markup = renderToStaticMarkup(createElement(component.BloxsTakeaway));
  const first = BLOXS_PROVENANCE_SAMPLES[0] as BloxsProvenanceRecord;
  assert.match(markup, /<button/);
  assert.match(markup, /Copy/);
  assert.ok(markup.includes(first.piece));
  assert.ok(markup.includes(first.source));
  assert.ok(markup.includes(BLOXS_SAMPLE_DISCLAIMER));
  assert.match(markup, /<pre/);
  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-live="polite"/);
});

test("the component copies through the clipboard API, acknowledges only after it resolves, and tracks the event", () => {
  const source = read("../src/components/portfolio/BloxsTakeaway.tsx");
  assert.match(source, /navigator\.clipboard\.writeText/);
  assert.match(source, /await\s+navigator\.clipboard\.writeText/);
  assert.match(source, /trackEvent\(\s*"bloxs_takeaway_copy"/);
  assert.match(source, /product:\s*"bloxs"/);
  const writeAt = source.indexOf("writeText");
  const trackAt = source.indexOf("trackEvent(");
  assert.ok(writeAt !== -1 && trackAt !== -1 && writeAt < trackAt);
  assert.match(source, /catch/);
  assert.match(source, /role="status"/);
  assert.match(source, /aria-live="polite"/);
});

test("the brief follows the piece pressed in the provenance inspector without duplicating sample data", () => {
  const source = read("../src/components/portfolio/BloxsTakeaway.tsx");
  assert.match(source, /MutationObserver/);
  assert.match(source, /aria-pressed/);
  assert.match(source, /bloxsProvenanceById/);
  assert.match(source, /BLOXS_PROVENANCE_SAMPLES/);
  assert.match(source, /buildBloxsTakeaway/);
  assert.doesNotMatch(source, /Radix Primitives|cmdk|Sonner/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|document\.cookie/);
});

test("the bloxs page mounts the takeaway once, directly below the provenance inspector", () => {
  const page = read("../src/app/portfolio/bloxs/page.tsx");
  assert.match(
    page,
    /import \{ BloxsTakeaway \} from "@\/components\/portfolio\/BloxsTakeaway";/,
  );
  assert.equal(page.match(/<BloxsTakeaway \/>/g)?.length, 1);
  const exampleAt = page.indexOf('id="example"');
  const provenanceAt = page.indexOf("<BloxsProvenance />");
  const takeawayAt = page.indexOf("<BloxsTakeaway />");
  const continuationAt = page.indexOf("<PortfolioExampleContinuation");
  assert.ok(exampleAt !== -1 && provenanceAt > exampleAt);
  assert.ok(takeawayAt > provenanceAt);
  assert.ok(continuationAt === -1 || continuationAt > takeawayAt);
});

test("the copy acknowledgement follows only the clipboard outcome and never revives stale state", () => {
  const source = read("../src/components/portfolio/BloxsTakeaway.tsx");
  const writeAt = source.indexOf("await navigator.clipboard.writeText");
  const catchAt = source.indexOf("catch");
  const failureAt = source.indexOf("ok: false");
  const returnAt = source.indexOf("return;", failureAt);
  const successAt = source.indexOf("ok: true");
  const trackAt = source.indexOf('trackEvent("bloxs_takeaway_copy"');
  assert.ok(
    writeAt !== -1 && writeAt < catchAt,
    "the clipboard write is awaited inside the try",
  );
  assert.ok(catchAt < failureAt, "the failure state is set from the catch path");
  assert.ok(
    failureAt < returnAt && returnAt < successAt,
    "a failed copy returns before any success can be recorded",
  );
  assert.ok(
    catchAt < trackAt && successAt < trackAt,
    "tracking fires only on the success path, outside the try/catch",
  );
  const syncAt = source.indexOf("const sync = () =>");
  const clearAt = source.indexOf("setCopyResult(null)", syncAt);
  const selectAt = source.indexOf("setSelectedId(record.id)", syncAt);
  assert.ok(
    syncAt !== -1 && clearAt !== -1 && selectAt !== -1 && clearAt < selectAt,
    "changing the inspected piece clears the acknowledgement before the selection updates",
  );
});
