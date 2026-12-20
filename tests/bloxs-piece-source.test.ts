import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  BLOXS_PROVENANCE_SAMPLES,
  BLOXS_SAMPLE_DISCLAIMER,
} from "../src/lib/bloxs-provenance.ts";

const PROVENANCE_FIELDS = [
  "piece",
  "source",
  "licence",
  "mechanics",
  "notTaken",
  "rebuilt",
] as const;

const EXPORT_NAMES: Record<string, string> = {
  "dialog-focus": "Dialog",
  "command-list": "CommandMenu",
  "toast-stack": "Toast",
};

interface BloxsPieceSourceModule {
  buildBloxsPieceSource: (recordId: string) => string | null;
}

let moduleCounter = 0;

async function loadBloxsPieceSourceModule(): Promise<BloxsPieceSourceModule> {
  const source = readFileSync(
    fileURLToPath(new URL("../src/lib/bloxs-piece-source.ts", import.meta.url)),
    "utf8",
  ).replace(
    /from\s+"@\/lib\/bloxs-provenance"/,
    'from "../src/lib/bloxs-provenance.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "bloxs-piece-source.ts",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(
      `./.bloxs-piece-source-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as BloxsPieceSourceModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

test("unknown record ids return null", async () => {
  const { buildBloxsPieceSource } = await loadBloxsPieceSourceModule();
  assert.equal(buildBloxsPieceSource("missing-piece"), null);
  assert.equal(buildBloxsPieceSource(""), null);
});

test("every sample record generates a .tsx source carrying its full provenance header", async () => {
  const { buildBloxsPieceSource } = await loadBloxsPieceSourceModule();
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    const source = buildBloxsPieceSource(record.id);
    assert.ok(source !== null, `${record.id} must produce source`);
    assert.ok(
      source.startsWith("/*"),
      `${record.id} source must begin with a header comment`,
    );
    assert.ok(
      source.includes(BLOXS_SAMPLE_DISCLAIMER),
      `${record.id} header must carry the sample disclaimer verbatim`,
    );
    for (const field of PROVENANCE_FIELDS) {
      assert.ok(
        source.includes(record[field]),
        `${record.id} header must carry the ${field} value`,
      );
    }
  }
});

test("the body is a labelled illustrative skeleton with a stub export named from the piece", async () => {
  const { buildBloxsPieceSource } = await loadBloxsPieceSourceModule();
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    const source = buildBloxsPieceSource(record.id);
    assert.ok(source !== null);
    const exportName = EXPORT_NAMES[record.id];
    assert.ok(exportName, `test needs an expected export name for ${record.id}`);
    assert.match(
      source,
      new RegExp(`export function ${exportName}\\b`),
      `${record.id} must export a stub named from its piece`,
    );
    assert.match(source, /illustrative/i);
    assert.match(source, /not the named source|not .*code/i);
    assert.match(source, /return null;/);
  }
});

test("the generated source never imports the named source libraries", async () => {
  const { buildBloxsPieceSource } = await loadBloxsPieceSourceModule();
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    const source = buildBloxsPieceSource(record.id);
    assert.ok(source !== null);
    assert.doesNotMatch(
      source,
      /import\s+[^"']*["'][^"']*(radix|cmdk|sonner)/i,
      `${record.id} must not import a named source library`,
    );
    assert.doesNotMatch(
      source,
      /from\s+["'][^"']*(radix|cmdk|sonner)/i,
      `${record.id} must not import a named source library`,
    );
    assert.doesNotMatch(
      source,
      /require\s*\([^)]*(radix|cmdk|sonner)/i,
      `${record.id} must not require a named source library`,
    );
  }
});

test("the generated source is built only from record fields and stays a minimal stub", async () => {
  const { buildBloxsPieceSource } = await loadBloxsPieceSourceModule();
  const first = BLOXS_PROVENANCE_SAMPLES[0];
  const second = BLOXS_PROVENANCE_SAMPLES[1];
  const firstSource = buildBloxsPieceSource(first.id);
  const secondSource = buildBloxsPieceSource(second.id);
  assert.ok(firstSource !== null && secondSource !== null);
  assert.notEqual(firstSource, secondSource);
  assert.ok(firstSource.includes(first.piece));
  assert.ok(!firstSource.includes(second.piece));
  assert.ok(secondSource.includes(second.piece));
  assert.ok(!secondSource.includes(first.piece));
});

test("the download control reports the event and names the file by record id", () => {
  const component = read("../src/components/portfolio/BloxsPieceSource.tsx");
  assert.match(component, /"use client"/);
  assert.match(component, /buildBloxsPieceSource/);
  assert.match(component, /createObjectURL/);
  assert.match(component, /\.tsx/);
  assert.match(component, /download\s*=/);
  assert.match(
    component,
    /trackEvent\(\s*["']bloxs_piece_source_download["']/,
  );
  assert.match(component, /product:\s*["']bloxs["']/);
  assert.match(component, /piece:\s*record\.piece/);
  assert.match(component, /BLOXS_PROVENANCE_SAMPLES\.map/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|document\.cookie/);
});

test("the bloxs page mounts the source download once after the provenance inspector", () => {
  const page = read("../src/app/portfolio/bloxs/page.tsx");
  assert.match(
    page,
    /import \{ BloxsPieceSource \} from "@\/components\/portfolio\/BloxsPieceSource";/,
  );
  assert.equal(page.match(/<BloxsPieceSource \/>/g)?.length, 1);
  const provenanceAt = page.indexOf("<BloxsProvenance />");
  const sourceAt = page.indexOf("<BloxsPieceSource />");
  assert.ok(
    provenanceAt !== -1 && sourceAt > provenanceAt,
    "the source download must stay after the provenance inspector",
  );
});
