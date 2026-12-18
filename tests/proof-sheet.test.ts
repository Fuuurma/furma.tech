import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  HOME_PROJECTS,
  ARCHIVED_PROJECTS,
} from "../src/lib/home-projects.ts";
interface ProofEntry {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly action: string;
  readonly path: string;
}

interface ProofSheetModule {
  buildProofSheet: (
    selectedSlugs: readonly string[],
  ) => { entries: readonly ProofEntry[] } | null;
  portfolioExampleFor: (
    projectId: string,
  ) => { action: string } | undefined;
}

const suffix = `${process.pid}`;
const generated: string[] = [];

function readSource(relativePath: string): string {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), "utf8");
}

function transpile(source: string, fileName: string): string {
  return transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
}

function writeModule(name: string, source: string): string {
  const file = fileURLToPath(
    new URL(`./.proof-sheet-${name}-${suffix}.mjs`, import.meta.url),
  );
  writeFileSync(file, source);
  generated.push(file);
  return file;
}

test.after(() => {
  for (const file of generated.splice(0)) rmSync(file, { force: true });
});

let loaded: Promise<ProofSheetModule> | undefined;

function loadProofSheet(): Promise<ProofSheetModule> {
  loaded ??= (async () => {
    const homeFile = writeModule(
      "home-projects",
      transpile(readSource("src/lib/home-projects.ts"), "home-projects.ts"),
    );
    const homeUrl = pathToFileURL(homeFile).href;
    const examplesFile = writeModule(
      "portfolio-examples",
      transpile(
        readSource("src/lib/portfolio-examples.ts").replace(
          /from\s+"\.\/home-projects"/,
          `from "${homeUrl}"`,
        ),
        "portfolio-examples.ts",
      ),
    );
    const examplesUrl = pathToFileURL(examplesFile).href;
    const proofFile = writeModule(
      "proof-sheet",
      transpile(
        readSource("src/lib/proof-sheet.ts")
          .replace(/from\s+"\.\/home-projects"/, `from "${homeUrl}"`)
          .replace(
            /from\s+"\.\/portfolio-examples"/,
            `from "${examplesUrl}"`,
          ),
        "proof-sheet.ts",
      ),
    );
    const [proof, examples] = await Promise.all([
      import(pathToFileURL(proofFile).href),
      import(examplesUrl),
    ]);
    return {
      buildProofSheet: proof.buildProofSheet,
      portfolioExampleFor: examples.portfolioExampleFor,
    } as Promise<ProofSheetModule>;
  })();
  return loaded;
}

test("empty selection returns null", async () => {
  const { buildProofSheet } = await loadProofSheet();
  assert.equal(buildProofSheet([]), null);
});

test("selection with no advertised product returns null", async () => {
  const { buildProofSheet } = await loadProofSheet();
  assert.equal(buildProofSheet(["not-a-product"]), null);
});

test("archived-only selection returns null", async () => {
  const { buildProofSheet } = await loadProofSheet();
  const archivedIds = ARCHIVED_PROJECTS.map((project) => project.id);
  assert.ok(archivedIds.includes("aitlas"));
  assert.equal(buildProofSheet(archivedIds), null);
});

test("mixed selection excludes archived products", async () => {
  const { buildProofSheet } = await loadProofSheet();
  const sheet = buildProofSheet(["aitlas", "pond", "guidetours"]);
  assert.ok(sheet);
  assert.deepEqual(
    sheet.entries.map((entry) => entry.id),
    ["pond"],
  );
});

test("entries follow catalogue order regardless of tick order", async () => {
  const { buildProofSheet } = await loadProofSheet();
  const reversed = [...HOME_PROJECTS].reverse().map((p) => p.id);
  const sheet = buildProofSheet(reversed);
  assert.ok(sheet);
  assert.deepEqual(
    sheet.entries.map((entry) => entry.id),
    HOME_PROJECTS.map((project) => project.id),
  );
});

test("duplicate selections collapse to one entry", async () => {
  const { buildProofSheet } = await loadProofSheet();
  const sheet = buildProofSheet(["qart", "qart", "pond", "qart"]);
  assert.ok(sheet);
  assert.deepEqual(
    sheet.entries.map((entry) => entry.id),
    ["pond", "qart"],
  );
});

test("every advertised product resolves with name, status, action and case path", async () => {
  const { buildProofSheet, portfolioExampleFor } =
    await loadProofSheet();
  const sheet = buildProofSheet(HOME_PROJECTS.map((p) => p.id));
  assert.ok(sheet);
  assert.equal(sheet.entries.length, HOME_PROJECTS.length);
  for (const [index, project] of HOME_PROJECTS.entries()) {
    const entry = sheet.entries[index];
    assert.equal(entry.id, project.id);
    assert.equal(entry.name, project.name);
    assert.equal(entry.status, project.status);
    assert.equal(entry.path, project.href);
    assert.match(entry.path, /^\/portfolio\/[^/]+$/);
    const example = portfolioExampleFor(project.id);
    assert.ok(example, `${project.id} must carry an example action`);
    assert.equal(entry.action, example.action);
  }
});

test("proof-sheet module resolves only through the catalogue", () => {
  const source = readSource("src/lib/proof-sheet.ts");
  assert.match(source, /from "\.\/home-projects"/);
  assert.match(source, /HOME_PROJECTS/);
  for (const project of HOME_PROJECTS) {
    assert.ok(
      !source.includes(`"${project.name}"`),
      `proof-sheet.ts must not hardcode ${project.name}`,
    );
  }
});

test("ProofSheet is a client component tracking the print", () => {
  const source = readSource("src/components/portfolio/ProofSheet.tsx");
  assert.match(source, /^"use client";/);
  assert.match(source, /proof-sheet\.css/);
  assert.match(source, /trackEvent\("proof_sheet_print", \{ count/);
  assert.match(source, /window\.print\(\)/);
  assert.match(source, /type="checkbox"/);
  assert.match(source, /disabled=\{!sheet\}/);
  assert.match(source, /furma\.tech\/portfolio/);
});

test("screen text stays at or above 60% of the foreground", () => {
  const source = readSource("src/components/portfolio/ProofSheet.tsx");
  for (const match of source.matchAll(/text-(?:foreground|background)\/(\d+)/g)) {
    assert.ok(
      Number(match[1]) >= 60,
      `text opacity /${match[1]} falls below the DESIGN.md 60% floor`,
    );
  }
  assert.match(source, /disabled:text-foreground\/70/);
});

test("portfolio page mounts the proof sheet below the list", () => {
  const source = readSource("src/app/portfolio/page.tsx");
  assert.match(source, /ProofSheet/);
  const listIndex = source.indexOf("PortfolioListView");
  const proofIndex = source.indexOf("<ProofSheet");
  assert.ok(listIndex >= 0 && proofIndex > listIndex);
});

test("print stylesheet shows only the sheet in monochrome", () => {
  const css = readSource("src/components/portfolio/proof-sheet.css");
  assert.match(css, /@media print/);
  assert.match(css, /\.proof-sheet-screen\s*\{[^}]*display:\s*none/);
  assert.match(css, /\.proof-sheet-sheet[^{]*\{[^}]*display:\s*block/);
  assert.match(css, /#000/);
  assert.match(css, /#fff/);
  assert.doesNotMatch(css, /sessionStorage|localStorage/);
});
