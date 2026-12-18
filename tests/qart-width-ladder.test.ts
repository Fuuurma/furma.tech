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
  DEFAULT_VERSION_MODULES,
  QART_PRINT_WIDTHS_MM,
  evaluateScanCheck,
  isQrModulesCount,
  type ScanCheck,
  type ScanCheckState,
} from "../src/lib/qart-scan-check.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface WidthLadder {
  readonly rows: readonly ScanCheck[];
  readonly firstComfortableWidthMm: number | null;
}

interface WidthLadderModule {
  evaluateWidthLadder: (versionModules: number) => WidthLadder;
}

let moduleCounter = 0;
let loadedLadder: Promise<WidthLadderModule> | undefined;

async function loadWidthLadderModule(): Promise<WidthLadderModule> {
  const source = read("../src/lib/qart-width-ladder.ts").replace(
    /from\s+"\.\/qart-scan-check"/,
    'from "../src/lib/qart-scan-check.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "qart-width-ladder.ts",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(
      `./.qart-width-ladder-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as WidthLadderModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

function ladder(): Promise<WidthLadderModule> {
  loadedLadder ??= loadWidthLadderModule();
  return loadedLadder;
}

interface QArtScanCheckModule {
  QArtScanCheckView: (props: {
    state: ScanCheckState;
    hydrated: boolean;
    onVersion: (modules: number) => void;
    onPrintWidth: (mm: number) => void;
    onReset: () => void;
  }) => React.ReactNode;
}

async function loadQArtScanCheckModule(): Promise<QArtScanCheckModule> {
  const source = read("../src/components/portfolio/QArtScanCheck.tsx").replace(
    /from\s+"@\/lib\/qart-scan-check"/,
    'from "../src/lib/qart-scan-check.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "QArtScanCheck.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(
      `./.qart-scan-check-ladder-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as QArtScanCheckModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: QArtScanCheckModule["QArtScanCheckView"],
  state: ScanCheckState,
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state,
      hydrated: true,
      onVersion: () => {},
      onPrintWidth: () => {},
      onReset: () => {},
    }),
  );
}

function ladderRows(markup: string): string[] {
  return [...markup.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(
    (match) => match[1] ?? "",
  );
}

test("the ladder carries one evaluateScanCheck row per catalogue width, in order", async () => {
  const { evaluateWidthLadder } = await ladder();
  assert.deepEqual([...QART_PRINT_WIDTHS_MM], [20, 30, 40, 50]);
  const result = evaluateWidthLadder(21);
  assert.deepEqual(
    result.rows.map((row) => row.printWidthMm),
    [...QART_PRINT_WIDTHS_MM],
  );
  for (const [index, widthMm] of QART_PRINT_WIDTHS_MM.entries()) {
    const row = result.rows[index];
    assert.ok(row, `row ${index} must exist`);
    const expected = evaluateScanCheck(21, widthMm);
    assert.equal(row.versionModules, expected.versionModules);
    assert.equal(row.totalModules, expected.totalModules);
    assert.equal(row.printWidthMm, expected.printWidthMm);
    assert.equal(row.moduleMm, expected.moduleMm);
    assert.equal(row.modulePx, expected.modulePx);
    assert.equal(row.verdict, expected.verdict);
    assert.equal(row.verdictLabel, expected.verdictLabel);
  }
});

test("the per-width verdicts land on the hand-checked bands for each version", async () => {
  const { evaluateWidthLadder } = await ladder();
  const verdicts = (versionModules: number): string[] =>
    evaluateWidthLadder(versionModules).rows.map((row) => row.verdict);
  assert.deepEqual(verdicts(21), [
    "too-small",
    "comfortable",
    "comfortable",
    "comfortable",
  ]);
  assert.deepEqual(verdicts(29), [
    "too-small",
    "tight",
    "comfortable",
    "comfortable",
  ]);
  assert.deepEqual(verdicts(37), [
    "too-small",
    "too-small",
    "tight",
    "comfortable",
  ]);
  assert.deepEqual(verdicts(25), [
    "too-small",
    "tight",
    "comfortable",
    "comfortable",
  ]);
  assert.deepEqual(verdicts(45), [
    "too-small",
    "too-small",
    "tight",
    "tight",
  ]);
});

test("firstComfortableWidthMm is the smallest comfortable catalogue width", async () => {
  const { evaluateWidthLadder } = await ladder();
  assert.equal(evaluateWidthLadder(21).firstComfortableWidthMm, 30);
  assert.equal(evaluateWidthLadder(29).firstComfortableWidthMm, 40);
  assert.equal(evaluateWidthLadder(37).firstComfortableWidthMm, 50);
  assert.equal(evaluateWidthLadder(25).firstComfortableWidthMm, 40);
  assert.equal(evaluateWidthLadder(41).firstComfortableWidthMm, 50);
  const ladder37 = evaluateWidthLadder(37);
  assert.equal(ladder37.rows.filter((row) => row.verdict === "comfortable").length, 1);
  assert.equal(ladder37.rows[3]?.printWidthMm, 50);
});

test("firstComfortableWidthMm is null when no catalogue width qualifies", async () => {
  const { evaluateWidthLadder } = await ladder();
  for (const versionModules of [45, 49, 53, 101, 177]) {
    const result = evaluateWidthLadder(versionModules);
    assert.equal(
      result.firstComfortableWidthMm,
      null,
      `${versionModules} modules leaves every catalogue width below the bar`,
    );
    assert.ok(
      result.rows.every((row) => row.verdict !== "comfortable"),
      `${versionModules} must not mark any row comfortable`,
    );
  }
});

test("invalid version input falls back to the default version's ladder", async () => {
  const { evaluateWidthLadder } = await ladder();
  const fallback = evaluateWidthLadder(DEFAULT_VERSION_MODULES);
  assert.equal(DEFAULT_VERSION_MODULES, 21);
  assert.equal(fallback.firstComfortableWidthMm, 30);
  for (const bad of [
    Number.NaN,
    Infinity,
    -Infinity,
    0,
    -21,
    20,
    22,
    178,
    200,
    21.5,
    37.5,
  ]) {
    assert.deepEqual(
      evaluateWidthLadder(bad),
      fallback,
      `${String(bad)} is not a QR side and must fall back`,
    );
  }
});

test("every QR side the module field accepts keeps its own ladder", async () => {
  const { evaluateWidthLadder } = await ladder();
  for (const versionModules of [21, 25, 29, 33, 37, 41, 45, 101, 177]) {
    assert.ok(isQrModulesCount(versionModules));
    const result = evaluateWidthLadder(versionModules);
    assert.ok(
      result.rows.every((row) => row.versionModules === versionModules),
      `${versionModules} must evaluate its own rows, not the presets`,
    );
  }
});

test("the hydrated view lists the ladder under the verdict and marks the first comfortable width", async () => {
  const { QArtScanCheckView } = await loadQArtScanCheckModule();
  const markup = renderView(QArtScanCheckView, {
    versionModules: 21,
    printWidthMm: 30,
  });

  const verdictAt = markup.indexOf(">Verdict<");
  const ladderAt = markup.indexOf("Every catalogue width");
  const noteAt = markup.indexOf("Sizing note");
  assert.ok(verdictAt > -1, "the single-width verdict must still render");
  assert.ok(ladderAt > verdictAt, "the ladder sits under the verdict");
  assert.ok(noteAt > ladderAt, "the ladder sits above the sizing note");

  const rows = ladderRows(markup);
  assert.equal(rows.length, 5, "one header row plus four width rows");
  assert.match(rows[0] ?? "", /Width/);
  assert.match(rows[0] ?? "", /Module size/);
  assert.match(rows[0] ?? "", /Verdict/);
  const body = rows.slice(1);
  assert.deepEqual(
    body.map((row) => />(\d+) mm</.exec(row)?.[1]),
    ["20", "30", "40", "50"],
  );
  assert.match(body[0] ?? "", /Too small/);
  assert.match(body[1] ?? "", /Comfortable/);
  assert.match(body[2] ?? "", /Comfortable/);
  assert.match(body[3] ?? "", /Comfortable/);

  const marked = body.filter((row) => row.includes("first comfortable width"));
  assert.equal(marked.length, 1, "exactly one row carries the marker");
  assert.ok(marked[0]?.includes("30 mm"));
  assert.match(markup, /First comfortable width: 30 mm\./);

  const ladderBlock = markup.slice(ladderAt, noteAt);
  assert.doesNotMatch(ladderBlock, /<button|<input|<select|<textarea/);
});

test("the ladder follows the chosen version and reports when nothing qualifies", async () => {
  const { QArtScanCheckView } = await loadQArtScanCheckModule();
  const render = (state: ScanCheckState): string => renderView(QArtScanCheckView, state);

  const v37 = render({ versionModules: 37, printWidthMm: 50 });
  assert.match(v37, /First comfortable width: 50 mm\./);
  const marked37 = ladderRows(v37)
    .slice(1)
    .filter((row) => row.includes("first comfortable width"));
  assert.equal(marked37.length, 1);
  assert.ok(marked37[0]?.includes("50 mm"));
  assert.match(v37, /Tight/);

  const v45 = render({ versionModules: 45, printWidthMm: 50 });
  assert.match(v45, /None of the catalogue widths is comfortable for this version\./);
  assert.doesNotMatch(v45, /first comfortable width/);
  const body45 = ladderRows(v45).slice(1);
  assert.equal(body45.length, 4);
  assert.ok(body45.every((row) => !row.includes("Comfortable")));

  const invalid = render({
    versionModules: 37,
    printWidthMm: 33.75,
    modulesText: "22",
    widthText: "33.75",
  });
  assert.doesNotMatch(invalid, /Every catalogue width/);
});
