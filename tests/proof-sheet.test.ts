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
  HOME_PROJECTS,
  ARCHIVED_PROJECTS,
} from "../src/lib/home-projects.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface ProofEntry {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly exampleAction: string | null;
  readonly caseUrl: string;
}

interface ExampleRecord {
  readonly projectId: string;
  readonly action: string;
  readonly href: string;
}

interface ExamplesLib {
  PORTFOLIO_EXAMPLES: readonly ExampleRecord[];
  portfolioExampleFor: (
    projectId: string,
  ) => ExampleRecord | undefined;
}

interface PacketLib {
  buildTryPacket: (productIds: readonly string[]) => string;
  buildProofSheet: (productIds: readonly string[]) => readonly ProofEntry[];
}

interface PacketComponents {
  TryPacket: () => React.ReactNode;
  TryProofSheet: (props: {
    entries: readonly ProofEntry[];
  }) => React.ReactNode;
}

const ORIGINAL_SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN;
const SHEET_ORIGIN = "https://sheet.example.com";

function withSiteOrigin<T>(origin: string | undefined, run: () => T): T {
  if (origin === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
  } else {
    process.env.NEXT_PUBLIC_SITE_ORIGIN = origin;
  }
  try {
    return run();
  } finally {
    if (ORIGINAL_SITE_ORIGIN === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SITE_ORIGIN = ORIGINAL_SITE_ORIGIN;
    }
  }
}

let moduleCounter = 0;
let loaded:
  | Promise<{
      lib: PacketLib;
      examples: ExamplesLib;
      components: PacketComponents;
    }>
  | undefined;

function transpile(
  source: string,
  fileName: string,
  jsx: boolean,
): string {
  return transpileModule(source, {
    compilerOptions: {
      jsx: jsx ? JsxEmit.ReactJSX : JsxEmit.None,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
}

async function loadModules(): Promise<{
  lib: PacketLib;
  examples: ExamplesLib;
  components: PacketComponents;
}> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const names = {
    examples: `proof-sheet-examples-${suffix}.mjs`,
    lib: `proof-sheet-lib-${suffix}.mjs`,
    view: `proof-sheet-view-${suffix}.mjs`,
    origin: `proof-sheet-origin-${suffix}.mjs`,
  };
  const generated: string[] = [];
  const emit = (
    name: string,
    source: string,
    sourceName: string,
    jsx: boolean,
  ): void => {
    writeFileSync(
      fileURLToPath(new URL(`./${name}`, import.meta.url)),
      transpile(source, sourceName, jsx),
    );
    generated.push(name);
  };
  const importName = async <T>(name: string): Promise<T> =>
    (await import(
      pathToFileURL(fileURLToPath(new URL(`./${name}`, import.meta.url))).href
    )) as T;
  try {
    emit(
      names.examples,
      read("../src/lib/portfolio-examples.ts").replace(
        'from "./home-projects"',
        'from "../src/lib/home-projects.ts"',
      ),
      "portfolio-examples.ts",
      false,
    );
    emit(
      names.origin,
      read("../src/lib/site-origin.ts"),
      "site-origin.ts",
      false,
    );
    emit(
      names.lib,
      read("../src/lib/try-packet.ts")
        .replace(
          'from "./home-projects"',
          'from "../src/lib/home-projects.ts"',
        )
        .replace(
          'from "./portfolio-examples"',
          `from "./${names.examples}"`,
        )
        .replace('from "./site-origin"', `from "./${names.origin}"`),
      "try-packet.ts",
      false,
    );
    emit(
      names.view,
      read("../src/components/portfolio/TryPacket.tsx")
        .replace(
          'from "@/lib/home-projects"',
          'from "../src/lib/home-projects.ts"',
        )
        .replace('from "@/lib/try-packet"', `from "./${names.lib}"`)
        .replace(
          'from "@/lib/track-event"',
          'from "../src/lib/track-event.ts"',
        ),
      "TryPacket.tsx",
      true,
    );
    const [lib, examples, components] = await Promise.all([
      importName<PacketLib>(names.lib),
      importName<ExamplesLib>(names.examples),
      importName<PacketComponents>(names.view),
    ]);
    return { lib, examples, components };
  } finally {
    for (const name of generated) {
      rmSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), {
        force: true,
      });
    }
  }
}

function modules(): Promise<{
  lib: PacketLib;
  examples: ExamplesLib;
  components: PacketComponents;
}> {
  loaded ??= loadModules();
  return loaded;
}

test("the sheet builder returns every advertised pick in catalogue order", async () => {
  const { lib, examples } = await modules();
  const entries = withSiteOrigin(SHEET_ORIGIN, () =>
    lib.buildProofSheet(HOME_PROJECTS.map((project) => project.id).reverse()),
  );
  assert.equal(entries.length, HOME_PROJECTS.length);
  assert.deepEqual(
    entries.map((entry) => entry.id),
    HOME_PROJECTS.map((project) => project.id),
    "entries follow catalogue order, not selection order",
  );
  const exampleById = new Map(
    examples.PORTFOLIO_EXAMPLES.map((example) => [example.projectId, example]),
  );
  for (const [index, project] of HOME_PROJECTS.entries()) {
    const entry = entries[index];
    assert.equal(entry.name, project.name);
    assert.equal(entry.status, project.status);
    const example = exampleById.get(project.id);
    assert.ok(example, `${project.id} has a portfolio example`);
    assert.equal(entry.exampleAction, example.action);
    assert.equal(entry.caseUrl, `${SHEET_ORIGIN}${project.href}`);
    assert.ok(
      entry.caseUrl.startsWith(`${SHEET_ORIGIN}/`),
      "the case door is an absolute URL on the configured origin",
    );
  }
});

test("empty, unknown and archived selections contribute nothing", async () => {
  const { lib } = await modules();
  assert.deepEqual(lib.buildProofSheet([]), []);
  assert.deepEqual(lib.buildProofSheet(["bogus-id"]), []);
  const archivedIds = ARCHIVED_PROJECTS.map((project) => project.id);
  assert.ok(archivedIds.length > 0);
  assert.deepEqual(lib.buildProofSheet(archivedIds), []);
  assert.deepEqual(lib.buildProofSheet(["aitlas", "not-a-product"]), []);
});

test("duplicate and reversed subsets collapse to unique catalogue entries", async () => {
  const { lib } = await modules();
  const entries = lib.buildProofSheet([
    "putarenfe",
    "tic-tac-toe",
    "tic-tac-toe",
    "bogus-id",
    "aitlas",
    "putarenfe",
  ]);
  assert.deepEqual(
    entries.map((entry) => entry.id),
    ["tic-tac-toe", "putarenfe"],
    "duplicates collapse and catalogue order wins",
  );
  const single = lib.buildProofSheet(["pond", "pond"]);
  assert.equal(single.length, 1);
  assert.equal(single[0].id, "pond");
});

test("the sheet builder stays pure alongside the packet builder", () => {
  const source = read("../src/lib/try-packet.ts");
  assert.match(source, /export function buildProofSheet/);
  assert.match(source, /HOME_PROJECTS/);
  assert.match(source, /portfolioExampleFor/);
  assert.doesNotMatch(
    source,
    /document\.|window\.|new Blob|createObjectURL/,
    "the lib must stay free of DOM and Blob so tests can run it anywhere",
  );
});

test("the picker wires one selection to download and print", () => {
  const source = read("../src/components/portfolio/TryPacket.tsx");
  assert.match(source, /"use client"/);
  assert.match(source, /HOME_PROJECTS\.map/, "lists the catalogue, not a copy");
  assert.match(source, /type="checkbox"/);
  assert.match(source, /buildTryPacket\(selected\)/);
  assert.match(source, /buildProofSheet\(selected\)/);
  assert.equal(
    source.match(/useState<readonly string\[\]>/g)?.length,
    1,
    "one selection state feeds both actions",
  );
  assert.equal(
    source.match(/disabled=\{selected\.length === 0\}/g)?.length,
    2,
    "both actions disable on the same empty selection",
  );
  assert.match(source, /Download try-packet\.md/);
  assert.match(source, /Print proof sheet/);
  assert.match(source, /try_packet_download/);
});

test("one activation prints once and records intent without blocking", () => {
  const source = read("../src/components/portfolio/TryPacket.tsx");
  assert.equal(
    source.match(/window\.print\(\)/g)?.length,
    1,
    "exactly one print request per activation",
  );
  const eventAt = source.indexOf('"proof_sheet_print"');
  assert.ok(eventAt >= 0, "the print event must be recorded");
  const call = source.slice(eventAt, eventAt + 400);
  assert.match(call, /count:/, "the event carries the entry count");
  assert.match(call, /ids:/, "the event carries the catalogue ids");
  assert.match(
    source,
    /try\s*\{[\s\S]*?trackEvent\(\s*["']proof_sheet_print[\s\S]*?\}\s*catch[\s\S]*?window\.print\(\)/,
    "analytics failure must not prevent the print request",
  );
});

test("the print sheet markup is gated on a nonempty selection", () => {
  const source = read("../src/components/portfolio/TryPacket.tsx");
  assert.match(source, /try-proof-sheet/, "the sheet carries its print class");
  assert.match(
    source,
    /entries\.length === 0\)\s*return null/,
    "an empty selection renders no sheet at all",
  );
  assert.match(source, /aria-hidden="true"/);
  assert.doesNotMatch(
    source,
    /import[^;]*\.css/,
    "the picker stays free of stylesheet imports",
  );
});

test("the portfolio page imports the scoped print stylesheet", () => {
  const page = read("../src/app/portfolio/page.tsx");
  assert.match(
    page,
    /import\s+["']@\/components\/portfolio\/proof-sheet\.css["']/,
    "the route owns the print styles, not the transpiled picker",
  );
});

test("the stylesheet isolates print to a nonempty sheet on this route", () => {
  const css = read("../src/components/portfolio/proof-sheet.css");
  assert.match(css, /@media print/);
  assert.match(
    css,
    /\.try-proof-sheet\s*\{[^}]*display:\s*none/,
    "the sheet stays hidden on screen",
  );
  assert.match(css, /body:has\(\.try-proof-sheet\)/);
  assert.match(css, /:not\(:has\(\.try-proof-sheet\)\)/);
  assert.match(css, /display:\s*none\s*!important/);
  assert.match(css, /break-inside:\s*avoid/);
  assert.doesNotMatch(
    css,
    /@page/,
    "no page rule may leak into ordinary printing",
  );
  assert.doesNotMatch(
    css,
    /visibility\s*:\s*hidden/,
    "visibility isolation leaves blank trailing pages; display does not",
  );
});

test("the rendered picker lists six checkboxes and gates both actions", async () => {
  const { components, lib } = await modules();
  const markup = renderToStaticMarkup(createElement(components.TryPacket));
  assert.equal(
    markup.match(/type="checkbox"/g)?.length,
    HOME_PROJECTS.length,
    "one checkbox per advertised product",
  );
  const buttons = markup.match(/<button\b[^>]*>/g) ?? [];
  assert.equal(buttons.length, 2, "download and print share the control row");
  for (const button of buttons) {
    assert.match(button, /disabled/, "nothing selected means disabled");
    assert.match(button, /type="button"/);
  }
  assert.ok(markup.includes("Download try-packet.md"));
  assert.ok(markup.includes("Print proof sheet"));
  assert.ok(
    !markup.includes("try-proof-sheet"),
    "no sheet markup without a selection",
  );
  assert.ok(
    lib.buildProofSheet([]).length === 0,
    "the empty selection yields no entries",
  );
});

test("the print sheet renders names, status, action and absolute case URLs", async () => {
  const { components, lib, examples } = await modules();
  const entries = withSiteOrigin(SHEET_ORIGIN, () =>
    lib.buildProofSheet(["putarenfe", "tic-tac-toe"]),
  );
  const markup = renderToStaticMarkup(
    createElement(components.TryProofSheet, { entries }),
  );
  assert.ok(markup.includes("try-proof-sheet"));
  assert.ok(markup.includes('aria-hidden="true"'));
  const exampleById = new Map(
    examples.PORTFOLIO_EXAMPLES.map((example) => [example.projectId, example]),
  );
  for (const entry of entries) {
    assert.ok(markup.includes(entry.name), `prints ${entry.name}`);
    assert.ok(markup.includes(entry.status), `prints ${entry.status}`);
    const example = exampleById.get(entry.id);
    assert.ok(example);
    assert.ok(
      markup.includes(example.action),
      `prints the example action for ${entry.name}`,
    );
    assert.ok(
      markup.includes(entry.caseUrl),
      `prints the readable case URL for ${entry.name}`,
    );
  }
  assert.ok(
    markup.indexOf("Tic-Tac-Toe") < markup.indexOf("Renfe"),
    "the sheet keeps catalogue order",
  );
});

test("an empty entry list renders no sheet markup", async () => {
  const { components } = await modules();
  const markup = renderToStaticMarkup(
    createElement(components.TryProofSheet, { entries: [] }),
  );
  assert.equal(markup, "", "empty selections render nothing");
});
