import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  QART_PRINT_WIDTHS_MM,
  QART_VERSION_MODULES,
  QUIET_ZONE_MODULES,
  VERDICT_LABELS,
  evaluateScanCheck,
  formatModuleMm,
  moduleSizeMm,
  totalModules,
  verdictFor,
} from "../src/lib/qart-scan-check.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

let moduleCounter = 0;

type PrintSheetState = {
  readonly versionModules: number;
  readonly printWidthMm: number;
};

type QArtPrintSheetModule = {
  buildQArtPrintSheetSvg: (state: PrintSheetState) => string;
};

type QArtPrintSheetComponentModule = {
  QArtPrintSheet: () => React.ReactNode;
  QArtPrintSheetView: (props: {
    state: PrintSheetState;
    hydrated: boolean;
    onVersion: (modules: number) => void;
    onPrintWidth: (mm: number) => void;
    onDownload: () => void;
  }) => React.ReactNode;
};

function transpile(source: string, fileName: string): string {
  return transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
}

async function stageModule(
  relativeSource: string,
  tag: string,
  replacements: ReadonlyArray<readonly [RegExp, string]>,
): Promise<{ name: string; path: string; url: string }> {
  let source = read(relativeSource);
  for (const [pattern, replacement] of replacements) {
    source = source.replace(pattern, replacement);
  }
  moduleCounter += 1;
  const name = `.${tag}-${process.pid}-${moduleCounter}.mjs`;
  const url = new URL(`./${name}`, import.meta.url);
  const path = fileURLToPath(url);
  writeFileSync(path, transpile(source, `${tag}.tsx`));
  return { name, path, url: url.href };
}

async function loadPrintSheetModule(): Promise<QArtPrintSheetModule> {
  const staged = await stageModule("../src/lib/qart-print-sheet.ts", "qart-print-sheet", [
    [/"@\/lib\/qart-scan-check"/, '"../src/lib/qart-scan-check.ts"'],
  ]);
  try {
    return (await import(staged.url)) as QArtPrintSheetModule;
  } finally {
    rmSync(staged.path, { force: true });
  }
}

async function loadQArtPrintSheetModule(): Promise<QArtPrintSheetComponentModule> {
  const lib = await stageModule("../src/lib/qart-print-sheet.ts", "qart-print-sheet-lib", [
    [/"@\/lib\/qart-scan-check"/, '"../src/lib/qart-scan-check.ts"'],
  ]);
  const component = await stageModule(
    "../src/components/portfolio/QArtPrintSheet.tsx",
    "QArtPrintSheet",
    [
      [/"@\/lib\/qart-print-sheet"/, `"./${lib.name}"`],
      [/"@\/lib\/qart-scan-check"/, '"../src/lib/qart-scan-check.ts"'],
      [/"@\/lib\/track-event"/, '"../src/lib/track-event.ts"'],
    ],
  );
  try {
    await import(lib.url);
    return (await import(component.url)) as QArtPrintSheetComponentModule;
  } finally {
    rmSync(lib.path, { force: true });
    rmSync(component.path, { force: true });
  }
}

function attr(tag: string, name: string): string {
  const match = tag.match(new RegExp(`${name}="([^"]*)"`));
  assert.ok(match, `expected ${name} attribute in ${tag}`);
  return match[1];
}

test("the sheet is a standalone svg sized to the chosen print width", async () => {
  const { buildQArtPrintSheetSvg } = await loadPrintSheetModule();
  for (const versionModules of QART_VERSION_MODULES) {
    for (const printWidthMm of QART_PRINT_WIDTHS_MM) {
      const svg = buildQArtPrintSheetSvg({ versionModules, printWidthMm });
      assert.ok(svg.startsWith("<svg "), "svg must open the document");
      assert.match(svg, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.match(svg, new RegExp(` width="${printWidthMm}mm"`));
      assert.match(svg, new RegExp(` height="${printWidthMm}mm"`));
      assert.match(svg, new RegExp(`viewBox="0 0 ${printWidthMm} ${printWidthMm}"`));
      assert.match(svg, /<\/svg>\s*$/);
    }
  }
});

test("the quiet-zone boundary is a true-size rectangle inset by four modules", async () => {
  const { buildQArtPrintSheetSvg } = await loadPrintSheetModule();
  for (const versionModules of QART_VERSION_MODULES) {
    for (const printWidthMm of QART_PRINT_WIDTHS_MM) {
      const svg = buildQArtPrintSheetSvg({ versionModules, printWidthMm });
      const rects = [...svg.matchAll(/<rect\b[^>]*\/>/g)].map((match) => match[0]);
      assert.equal(rects.length, 2, `expected only boundary rects for ${versionModules}@${printWidthMm}`);

      const total = totalModules(versionModules);
      const moduleMm = moduleSizeMm(printWidthMm, total);
      const inset = QUIET_ZONE_MODULES * moduleMm;
      const inner = printWidthMm - inset * 2;

      const outer = rects.find((tag) => attr(tag, "x") === "0");
      const zone = rects.find((tag) => attr(tag, "x") !== "0");
      assert.ok(outer, "label boundary rect missing");
      assert.ok(zone, "quiet-zone boundary rect missing");

      assert.equal(attr(outer, "y"), "0");
      assert.equal(attr(outer, "width"), String(printWidthMm));
      assert.equal(attr(outer, "height"), String(printWidthMm));

      const close = (actual: string, expected: number) =>
        assert.ok(
          Math.abs(Number(actual) - expected) < 1e-9,
          `expected ${expected}, got ${actual}`,
        );
      close(attr(zone, "x"), inset);
      close(attr(zone, "y"), inset);
      close(attr(zone, "width"), inner);
      close(attr(zone, "height"), inner);
      close(attr(zone, "width"), versionModules * moduleMm);
    }
  }
});

test("every text line fits inside the quiet-zone boundary at every size", async () => {
  const { buildQArtPrintSheetSvg } = await loadPrintSheetModule();
  for (const versionModules of QART_VERSION_MODULES) {
    for (const printWidthMm of QART_PRINT_WIDTHS_MM) {
      const svg = buildQArtPrintSheetSvg({ versionModules, printWidthMm });
      const total = totalModules(versionModules);
      const moduleMm = moduleSizeMm(printWidthMm, total);
      const inset = QUIET_ZONE_MODULES * moduleMm;
      const inner = printWidthMm - inset * 2;
      const texts = [
        ...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g),
      ].map((match) => match[0]);
      assert.equal(texts.length, 7, `expected title plus six lines for ${versionModules}@${printWidthMm}`);
      for (const tag of texts) {
        const content = tag.replace(/<[^>]+>/g, "");
        const fontSize = Number(attr(tag, "font-size"));
        const baseline = Number(attr(tag, "y"));
        const advance = 0.65 * fontSize;
        const halfWidth = (content.length * advance) / 2;
        assert.ok(
          printWidthMm / 2 - halfWidth >= inset,
          `text crosses left quiet-zone boundary at ${versionModules}@${printWidthMm}: ${content}`,
        );
        assert.ok(
          printWidthMm / 2 + halfWidth <= inset + inner,
          `text crosses right quiet-zone boundary at ${versionModules}@${printWidthMm}: ${content}`,
        );
        assert.ok(
          baseline - fontSize >= inset - 0.01,
          `text crosses top quiet-zone boundary at ${versionModules}@${printWidthMm}: ${content}`,
        );
        assert.ok(
          baseline <= inset + inner,
          `text crosses bottom quiet-zone boundary at ${versionModules}@${printWidthMm}: ${content}`,
        );
      }
    }
  }
});

test("the sheet states product, version, module count, module size and verdict", async () => {
  const { buildQArtPrintSheetSvg } = await loadPrintSheetModule();
  const cases = [
    { versionModules: 21, printWidthMm: 40, verdict: "comfortable" },
    { versionModules: 29, printWidthMm: 30, verdict: "tight" },
    { versionModules: 37, printWidthMm: 20, verdict: "too-small" },
  ] as const;

  for (const { versionModules, printWidthMm, verdict } of cases) {
    const state = { versionModules, printWidthMm };
    const check = evaluateScanCheck(versionModules, printWidthMm);
    assert.equal(verdictFor(check.moduleMm), verdict);

    const svg = buildQArtPrintSheetSvg(state);
    assert.match(svg, /<text\b[^>]*>QArt<\/text>/);
    assert.ok(svg.includes(`Version ${versionModules} × ${versionModules} modules`));
    assert.ok(
      svg.includes(`${check.totalModules} modules including quiet zone`),
      `total module count missing for ${versionModules}@${printWidthMm}`,
    );
    assert.ok(svg.includes(`Module size: ${formatModuleMm(check.moduleMm)}`));
    assert.ok(svg.includes(`Quiet zone: ${QUIET_ZONE_MODULES} modules per side`));
    assert.ok(svg.includes(`Verdict: ${VERDICT_LABELS[verdict]}`));
    assert.ok(svg.includes(`${printWidthMm} × ${printWidthMm} mm`));
  }
});

test("the sheet draws only boundaries and makes no decode claim", async () => {
  const { buildQArtPrintSheetSvg } = await loadPrintSheetModule();
  const svg = buildQArtPrintSheetSvg({ versionModules: 21, printWidthMm: 30 });
  assert.equal((svg.match(/<rect\b/g) ?? []).length, 2);
  assert.equal((svg.match(/<text\b/g) ?? []).length, 7);
  assert.doesNotMatch(svg, /<path\b|<image\b|<use\b|<pattern\b|data:image|base64/i);
  const text = svg.replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(
    text,
    /qr code|qr\b|scannable|scan verified|decod|will scan|reads correctly|encod/i,
  );
});

test("the builder reuses the scan-check arithmetic instead of duplicating it", () => {
  const lib = read("../src/lib/qart-print-sheet.ts");
  assert.match(lib, /from "@\/lib\/qart-scan-check"/);
  assert.match(lib, /evaluateScanCheck|totalModules|verdictFor/);
  assert.match(lib, /export function buildQArtPrintSheetSvg/);
  assert.doesNotMatch(lib, /QUIET_ZONE_MODULES\s*=/);
  assert.doesNotMatch(lib, /PRINT_DPI\s*=|MODULE_MM_\w+\s*=/);
});

test("the component is a client island with the same choices and a blob download", () => {
  const component = read("../src/components/portfolio/QArtPrintSheet.tsx");
  assert.match(component, /^"use client";/m);
  assert.match(component, /from "@\/lib\/qart-print-sheet"/);
  assert.match(component, /from "@\/lib\/qart-scan-check"/);
  assert.match(component, /from "@\/lib\/track-event"/);
  assert.match(component, /QART_VERSION_MODULES/);
  assert.match(component, /QART_PRINT_WIDTHS_MM/);
  assert.match(component, /DEFAULT_VERSION_MODULES/);
  assert.match(component, /DEFAULT_PRINT_WIDTH_MM/);
  assert.match(component, /createScanCheckState/);
  assert.match(component, /withVersion/);
  assert.match(component, /withPrintWidth/);
  assert.match(component, /new Blob\(/);
  assert.match(component, /createObjectURL/);
  assert.match(component, /qart-print-spec\.svg/);
  assert.match(component, /trackEvent\(/);
  assert.match(component, /qart_print_sheet_download/);
  assert.match(component, /printWidthMm/);
  assert.match(component, /verdict/);
  assert.match(component, /type="button"/);
  assert.match(component, /aria-pressed=/);
  assert.match(component, /min-h-\[44px\]/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|fetch\(|XMLHttpRequest/);
  assert.doesNotMatch(component, /https?:\/\//);
});

test("the server render states the default spec without inert controls", async () => {
  const { QArtPrintSheet } = await loadQArtPrintSheetModule();
  const markup = renderToStaticMarkup(createElement(QArtPrintSheet));
  assert.match(markup, /QArt/);
  assert.match(markup, /Print spec/);
  assert.match(markup, /29 modules/);
  assert.match(markup, /Comfortable/);
  assert.match(markup, /role="status"/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
});

test("the hydrated view offers the choices and the download control", async () => {
  const { QArtPrintSheetView } = await loadQArtPrintSheetModule();
  const markup = renderToStaticMarkup(
    createElement(QArtPrintSheetView, {
      state: { versionModules: 37, printWidthMm: 20 },
      hydrated: true,
      onVersion: () => {},
      onPrintWidth: () => {},
      onDownload: () => {},
    }),
  );
  assert.match(markup, /Too small/);
  assert.match(markup, /0\.44 mm/);
  assert.match(markup, /45 modules/);
  assert.match(markup, /aria-pressed="true"/);
  assert.match(markup, />\s*Download SVG spec\s*</);
  assert.match(markup, /type="button"/);
});

test("the qart page mounts the print sheet immediately after the scan check", () => {
  const page = read("../src/app/portfolio/qart/page.tsx");
  assert.match(
    page,
    /import \{ QArtPrintSheet \} from "@\/components\/portfolio\/QArtPrintSheet";/,
  );
  assert.equal(page.match(/<QArtPrintSheet \/>/g)?.length, 1);
  const scan = page.indexOf("<QArtScanCheck />");
  const sheet = page.indexOf("<QArtPrintSheet />");
  const continuation = page.indexOf("<PortfolioExampleContinuation");
  assert.ok(scan > -1, "scan check mount missing");
  assert.ok(sheet > scan, "print sheet must mount after the scan check");
  assert.ok(continuation > sheet, "print sheet must mount before the continuation");
});
