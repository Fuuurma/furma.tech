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
  DEFAULT_PRINT_WIDTH_MM,
  DEFAULT_VERSION_MODULES,
  MODULE_MM_COMFORTABLE,
  MODULE_MM_TIGHT,
  PRINT_DPI,
  QART_PRINT_WIDTHS_MM,
  QART_VERSION_MODULES,
  QUIET_ZONE_MODULES,
  SCAN_VERDICT_BOUNDARIES,
  createScanCheckState,
  evaluateScanCheck,
  moduleSizeMm,
  moduleSizePx,
  resetScanCheckState,
  totalModules,
  verdictFor,
  withPrintWidth,
  withVersion,
} from "../src/lib/qart-scan-check.ts";

test("each version counts a four-module quiet zone on both sides", () => {
  assert.equal(QUIET_ZONE_MODULES, 4);
  assert.deepEqual([...QART_VERSION_MODULES], [21, 29, 37]);
  assert.equal(totalModules(21), 29);
  assert.equal(totalModules(29), 37);
  assert.equal(totalModules(37), 45);
});

test("module size is the print width shared across the quiet-zone-inclusive count", () => {
  assert.equal(moduleSizeMm(29, 29), 1);
  assert.equal(moduleSizeMm(37, 37), 1);
  assert.equal(moduleSizeMm(45, 45), 1);
  assert.equal(moduleSizeMm(30, totalModules(21)), 30 / 29);
  assert.equal(moduleSizeMm(20, totalModules(37)), 20 / 45);
});

test("pixels per module convert millimetres at 300 dpi", () => {
  assert.equal(PRINT_DPI, 300);
  assert.ok(Math.abs(moduleSizePx(25.4) - 300) < 1e-9);
  assert.ok(Math.abs(moduleSizePx(1) - 300 / 25.4) < 1e-9);
  assert.ok(Math.abs(moduleSizePx(1, 600) - 600 / 25.4) < 1e-9);
});

test("the verdict bands break exactly at the named millimetre thresholds", () => {
  assert.equal(MODULE_MM_COMFORTABLE, 1);
  assert.equal(MODULE_MM_TIGHT, 0.75);
  assert.equal(verdictFor(1.4), "comfortable");
  assert.equal(verdictFor(MODULE_MM_COMFORTABLE), "comfortable");
  assert.equal(verdictFor(0.999), "tight");
  assert.equal(verdictFor(MODULE_MM_TIGHT), "tight");
  assert.equal(verdictFor(0.749), "too-small");
  assert.equal(verdictFor(0.1), "too-small");
  for (const boundary of SCAN_VERDICT_BOUNDARIES) {
    assert.equal(
      verdictFor(boundary.moduleMm),
      boundary.verdict,
      `${boundary.moduleMm}mm must read ${boundary.verdict}`,
    );
  }
});

test("the full check turns a version and print width into a stated verdict", () => {
  const check = evaluateScanCheck(21, 30);
  assert.equal(check.versionModules, 21);
  assert.equal(check.totalModules, 29);
  assert.equal(check.printWidthMm, 30);
  assert.equal(check.moduleMm, 30 / 29);
  assert.equal(check.verdict, "comfortable");
  assert.equal(check.verdictLabel, "Comfortable");
  assert.match(check.statement, /Comfortable/);
  assert.match(check.statement, /1\.03 mm/);
  assert.match(check.statement, /12\.2 px/);
  assert.match(check.statement, /29 modules/);
  assert.match(check.statement, /quiet zone included/);

  const tight = evaluateScanCheck(29, 30);
  assert.equal(tight.verdict, "tight");
  assert.match(tight.statement, /Tight/);

  const small = evaluateScanCheck(37, 20);
  assert.equal(small.verdict, "too-small");
  assert.match(small.statement, /Too small/);
});

test("the verdict flips exactly at the boundary print widths", () => {
  assert.equal(evaluateScanCheck(21, 29).verdict, "comfortable");
  assert.equal(evaluateScanCheck(21, 21.75).verdict, "tight");
  assert.equal(evaluateScanCheck(21, 21.74).verdict, "too-small");
  assert.equal(evaluateScanCheck(37, 45).verdict, "comfortable");
  assert.equal(evaluateScanCheck(37, 33.75).verdict, "tight");
  assert.equal(evaluateScanCheck(37, 33.74).verdict, "too-small");
});

test("selection transitions are idempotent and reset restores the defaults", () => {
  assert.deepEqual([...QART_PRINT_WIDTHS_MM], [20, 30, 40, 50]);
  const start = createScanCheckState();
  assert.deepEqual(start, {
    versionModules: DEFAULT_VERSION_MODULES,
    printWidthMm: DEFAULT_PRINT_WIDTH_MM,
  });
  assert.deepEqual(resetScanCheckState(), start);

  const versioned = withVersion(start, 37);
  assert.equal(versioned.versionModules, 37);
  assert.equal(withVersion(versioned, 37), versioned);
  assert.equal(withVersion(start, 25), start);

  const widened = withPrintWidth(versioned, 50);
  assert.equal(widened.printWidthMm, 50);
  assert.equal(withPrintWidth(widened, 50), widened);
  assert.equal(withPrintWidth(widened, 12), widened);
  assert.equal(withPrintWidth(widened, Number.NaN), widened);
});

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type QArtScanCheckModule = {
  QArtScanCheck: () => React.ReactNode;
  QArtScanCheckView: (props: {
    state: ReturnType<typeof createScanCheckState>;
    hydrated: boolean;
    onVersion: (modules: number) => void;
    onPrintWidth: (mm: number) => void;
    onReset: () => void;
  }) => React.ReactNode;
};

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
    new URL(`./.qart-scan-check-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as QArtScanCheckModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

test("the checker is a hydration-gated client component with keyboard-sized native controls", () => {
  const component = read("../src/components/portfolio/QArtScanCheck.tsx");
  assert.match(component, /^"use client";/m);
  assert.match(component, /from "@\/lib\/qart-scan-check"/);
  assert.match(component, /useSyncExternalStore\(/);
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /focus-visible/);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /aria-pressed=/);
  assert.match(component, /type="button"/);
  assert.match(component, /Reset the check/);
  assert.match(component, /not public yet/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|fetch\(|XMLHttpRequest/);
  assert.doesNotMatch(component, /https?:\/\//);
  assert.doesNotMatch(component, /<svg|<canvas/);
});

test("the server render states the default check without offering inert controls", async () => {
  const { QArtScanCheck } = await loadQArtScanCheckModule();
  const markup = renderToStaticMarkup(createElement(QArtScanCheck));
  assert.match(markup, /Arithmetic, not a decode/);
  assert.match(markup, /QArt is not public yet/);
  assert.match(markup, /Comfortable: 1\.03 mm per module/);
  assert.match(markup, /12\.2 px at 300 dpi/);
  assert.match(markup, /role="status"/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.doesNotMatch(markup, /Reset the check/);
});

test("the hydrated view names the verdict, the module size and the pixel size", async () => {
  const { QArtScanCheckView } = await loadQArtScanCheckModule();
  const render = (state: ReturnType<typeof createScanCheckState>): string =>
    renderToStaticMarkup(
      createElement(QArtScanCheckView, {
        state,
        hydrated: true,
        onVersion: () => {},
        onPrintWidth: () => {},
        onReset: () => {},
      }),
    );

  const comfortable = render({ versionModules: 21, printWidthMm: 40 });
  assert.match(comfortable, /Comfortable/);
  assert.match(comfortable, /1\.38 mm/);
  assert.match(comfortable, /16\.3 px/);
  assert.match(comfortable, /29 modules/);
  assert.match(comfortable, /aria-pressed="true"/);
  assert.match(comfortable, /Reset the check/);
  assert.equal(comfortable.match(/role="status"/g)?.length, 1);

  const tight = render({ versionModules: 29, printWidthMm: 30 });
  assert.match(tight, /Tight/);
  assert.match(tight, /0\.81 mm/);

  const small = render({ versionModules: 37, printWidthMm: 20 });
  assert.match(small, /Too small/);
  assert.match(small, /0\.44 mm/);

  assert.doesNotMatch(render(createScanCheckState()), /Reset the check/);
});

test("the qart page mounts the checker in an example section between features and state", () => {
  const page = read("../src/app/portfolio/qart/page.tsx");
  assert.match(page, /import \{ QArtScanCheck \} from "@\/components\/portfolio\/QArtScanCheck";/);
  assert.equal(page.match(/<QArtScanCheck \/>/g)?.length, 1);
  assert.match(page, /<ProjectSection id="example" className="scroll-mt-24">/);
  const example = page.indexOf('<ProjectSection id="example"');
  assert.ok(example > page.indexOf("<ProjectFeatures"));
  assert.ok(example < page.indexOf('variant="muted"'));
  assert.match(page, /<ProjectHero/);
  assert.match(page, /<ProjectCTA/);
  assert.match(page, /label="State"/);
  assert.doesNotMatch(page, /https?:\/\//);
});
