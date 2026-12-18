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
  buildPrintBrief,
  createPrintBriefCopyHandoff,
  createScanCheckState,
  resetScanCheckState,
  withModulesText,
  withPrintWidth,
  withVersion,
  withWidthText,
} from "../src/lib/qart-scan-check.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const component = read("../src/components/portfolio/QArtScanCheck.tsx");

let moduleCounter = 0;

type QArtScanCheckModule = {
  QArtScanCheckView: (props: {
    state: {
      versionModules: number;
      printWidthMm: number;
      modulesText?: string;
      widthText?: string;
    };
    hydrated: boolean;
    onVersion: (modules: number) => void;
    onPrintWidth: (mm: number) => void;
    onReset: () => void;
    onModulesText?: (text: string) => void;
    onWidthText?: (text: string) => void;
  }) => React.ReactNode;
};

async function loadQArtScanCheckModule(): Promise<QArtScanCheckModule> {
  const source = component.replace(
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
    new URL(`./.qart-print-brief-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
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
  state: {
    versionModules: number;
    printWidthMm: number;
    modulesText?: string;
    widthText?: string;
  },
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

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

test("buildPrintBrief accepts the QR side range 21 through 177 in steps of four", () => {
  const smallest = buildPrintBrief("21", "29");
  assert.ok(smallest.ok);
  assert.equal(smallest.check.versionModules, 21);
  assert.equal(smallest.check.totalModules, 29);
  assert.equal(smallest.minimumWidthMm, 29);
  assert.equal(smallest.needsEnlargement, false);
  assert.equal(smallest.adjustmentText, "No enlargement needed");

  for (const side of [25, 33, 45, 101, 177]) {
    const brief = buildPrintBrief(String(side), "500");
    assert.ok(brief.ok, `${side} must be a standard side`);
    assert.equal(brief.check.versionModules, side);
    assert.equal(brief.check.totalModules, side + 8);
    assert.equal(brief.minimumWidthMm, side + 8);
  }

  const largest = buildPrintBrief("177", "10000");
  assert.ok(largest.ok);
  assert.equal(largest.check.totalModules, 185);
  assert.equal(largest.check.verdict, "comfortable");
});

test("buildPrintBrief rejects module counts off the QR grid without snapping", () => {
  for (const bad of ["22", "20", "24", "178", "200", "0", "-21"]) {
    const brief = buildPrintBrief(bad, "30");
    assert.equal(brief.ok, false, `${bad} must fail`);
    if (!brief.ok) {
      assert.ok(brief.errors.modules, `${bad} must name the modules field`);
      assert.equal(brief.errors.width, undefined);
    }
  }
  for (const bad of ["abc", "37.5", "37,5", "3 7", ""]) {
    const brief = buildPrintBrief(bad, "30");
    assert.equal(brief.ok, false, `${JSON.stringify(bad)} must fail`);
    if (!brief.ok) assert.ok(brief.errors.modules);
  }
  const both = buildPrintBrief("22", "abc");
  assert.equal(both.ok, false);
  if (!both.ok) {
    assert.ok(both.errors.modules);
    assert.ok(both.errors.width);
  }
});

test("buildPrintBrief reads decimal comma and point and rejects malformed widths", () => {
  const comma = buildPrintBrief("37", "33,75");
  assert.ok(comma.ok);
  assert.equal(comma.check.printWidthMm, 33.75);
  assert.equal(comma.check.verdict, "tight");

  const point = buildPrintBrief("37", "33.75");
  assert.ok(point.ok);
  assert.equal(point.check.printWidthMm, 33.75);
  assert.deepEqual(point.note, comma.note);

  for (const bad of ["", "abc", "1e3", "1E3", "Infinity", "NaN", "-5", "0", "0.00", "33.755", ".5", "33.", "33,75,1", "10000.01", "10001"]) {
    const brief = buildPrintBrief("37", bad);
    assert.equal(brief.ok, false, `${JSON.stringify(bad)} must fail`);
    if (!brief.ok) {
      assert.ok(brief.errors.width, `${JSON.stringify(bad)} must name the width field`);
      assert.equal(brief.errors.modules, undefined);
    }
  }
  for (const good of ["0.01", "10000", "10000.00", " 33.75 ", "0,5"]) {
    const brief = buildPrintBrief("37", good);
    assert.ok(brief.ok, `${JSON.stringify(good)} must pass`);
  }
});

test("the 37-module label cases land on the exact verdict boundaries", () => {
  const under = buildPrintBrief("37", "33.74");
  assert.ok(under.ok);
  assert.equal(under.check.verdict, "too-small");
  assert.equal(under.pitchText, "< 0.75 mm");
  assert.equal(under.minimumWidthMm, 45);
  assert.ok(Math.abs(under.extraWidthMm - 11.26) < 1e-9);
  assert.equal(under.extraWidthText, "11.26 mm");

  const tight = buildPrintBrief("37", "33.75");
  assert.ok(tight.ok);
  assert.equal(tight.check.verdict, "tight");
  assert.equal(tight.check.moduleMm, 0.75);
  assert.equal(tight.pitchText, "0.75 mm");
  assert.equal(tight.minimumWidthMm, 45);
  assert.equal(tight.extraWidthMm, 11.25);
  assert.equal(tight.extraWidthText, "11.25 mm");
  assert.equal(tight.adjustmentText, "Grow by 11.25 mm");
  assert.equal(tight.needsEnlargement, true);

  const justUnder = buildPrintBrief("37", "44.99");
  assert.ok(justUnder.ok);
  assert.equal(justUnder.check.verdict, "tight");
  assert.equal(justUnder.pitchText, "< 1.00 mm");
  assert.ok(justUnder.extraWidthMm > 0);
  assert.equal(justUnder.extraWidthText, "0.01 mm");
  assert.equal(justUnder.adjustmentText, "Grow by 0.01 mm");

  const exact = buildPrintBrief("37", "45");
  assert.ok(exact.ok);
  assert.equal(exact.check.verdict, "comfortable");
  assert.equal(exact.pitchText, "1.00 mm");
  assert.equal(exact.extraWidthMm, 0);
  assert.equal(exact.needsEnlargement, false);
  assert.equal(exact.adjustmentText, "No enlargement needed");

  const over = buildPrintBrief("37", "50");
  assert.ok(over.ok);
  assert.equal(over.check.verdict, "comfortable");
  assert.equal(over.needsEnlargement, false);
});

test("the note carries every figure a printer needs plus the honest disclaimers", () => {
  const brief = buildPrintBrief("37", "33,75");
  assert.ok(brief.ok);
  const note = brief.note;
  assert.match(note, /37 × 37 modules/);
  assert.match(note, /four-module quiet-zone margin on each side/);
  assert.match(note, /45 modules across the print/);
  assert.match(note, /33\.75 mm printed/);
  assert.match(note, /pitch 0\.75 mm per module/);
  assert.match(note, /Verdict: Tight/);
  assert.match(note, /Studio minimum 45\.00 mm/);
  assert.match(note, /grow by 11\.25 mm/);
  assert.match(note, /studio arithmetic, not a scan guarantee/);
  assert.match(note, /Test a physical proof/);

  const comfortable = buildPrintBrief("21", "40");
  assert.ok(comfortable.ok);
  assert.match(comfortable.note, /Verdict: Comfortable/);
  assert.match(comfortable.note, /no enlargement needed/);
  assert.match(comfortable.note, /29 modules across the print/);
});

test("text edits, preset picks and reset stay synchronized", () => {
  const start = createScanCheckState();
  const typed = withWidthText(start, "33,75");
  assert.equal(typed.widthText, "33,75");
  assert.equal(typed.printWidthMm, 33.75);

  const cleared = withModulesText(typed, "");
  assert.equal(cleared.modulesText, "");
  assert.equal(cleared.versionModules, 21);

  const invalid = withWidthText(cleared, "abc");
  assert.equal(invalid.widthText, "abc");
  assert.equal(invalid.printWidthMm, 33.75);

  const preset = withVersion(invalid, 29);
  assert.equal(preset.modulesText, "29");
  assert.equal(preset.versionModules, 29);
  assert.equal(preset.widthText, "abc");

  const widthPreset = withPrintWidth(preset, 40);
  assert.equal(widthPreset.widthText, "40");
  assert.equal(widthPreset.printWidthMm, 40);

  assert.equal(withModulesText(widthPreset, "29"), widthPreset);
  assert.equal(withWidthText(widthPreset, "40"), widthPreset);
  assert.equal(withVersion(widthPreset, 29), widthPreset);
  assert.equal(withPrintWidth(widthPreset, 40), widthPreset);

  const offGrid = withModulesText(widthPreset, "22");
  assert.notEqual(offGrid, widthPreset);
  assert.equal(offGrid.modulesText, "22");
  assert.equal(offGrid.versionModules, 29);

  assert.deepEqual(resetScanCheckState(), createScanCheckState());
  const reset = resetScanCheckState();
  assert.equal(reset.modulesText, undefined);
  assert.equal(reset.widthText, undefined);
});

test("the hydrated view shows the real inputs, the note and the reset path", async () => {
  const { QArtScanCheckView } = await loadQArtScanCheckModule();
  const state = {
    versionModules: 37,
    printWidthMm: 33.75,
    modulesText: "37",
    widthText: "33,75",
  };
  const markup = renderView(QArtScanCheckView, state);

  assert.match(markup, /value="37"/);
  assert.match(markup, /value="33,75"/);
  assert.match(markup, /Module count/);
  assert.match(markup, /Total width in mm/);
  assert.match(markup, /quiet-zone margin is not part of the count/);
  assert.match(markup, /33\.75 or 33,75 both work/);
  assert.match(markup, /Studio minimum/);
  assert.match(markup, /45\.00 mm/);
  assert.match(markup, /Grow by 11\.25 mm/);
  assert.match(markup, /Sizing note/);
  assert.match(markup, /Copy the note/);
  assert.match(markup, /Reset the check/);
  assert.equal(markup.match(/role="status"/g)?.length, 1);
  assert.match(markup, /aria-pressed="true"/);

  const area = /<textarea[^>]*id="qart-print-note"[^>]*>([\s\S]*?)<\/textarea>/.exec(markup);
  assert.ok(area, "the sizing note must render as a selectable textarea");
  const brief = buildPrintBrief("37", "33,75");
  assert.ok(brief.ok);
  assert.equal(area[1], brief.note, "the displayed note is the brief note verbatim");
});

test("invalid edits suppress the result, the note and the copy control", async () => {
  const { QArtScanCheckView } = await loadQArtScanCheckModule();
  const markup = renderView(QArtScanCheckView, {
    versionModules: 37,
    printWidthMm: 33.75,
    modulesText: "22",
    widthText: "33.755",
  });

  assert.match(markup, /Standard QR sides run 21 to 177 modules in steps of four/);
  assert.match(markup, /at most two decimals/);
  assert.match(markup, /aria-invalid="true"/);
  assert.doesNotMatch(markup, /Sizing note|Copy the note|Studio minimum/);
  assert.doesNotMatch(markup, /<textarea/);
  assert.match(markup, /Reset the check/);
  assert.equal(markup.match(/role="status"/g)?.length, 1);

  const widthOnly = renderView(QArtScanCheckView, {
    versionModules: 21,
    printWidthMm: 30,
    widthText: "",
  });
  assert.match(widthOnly, /Enter the printed width in millimetres/);
  assert.doesNotMatch(widthOnly, /<textarea/);
});

test("preset picks rewrite the inputs and reset restores the default texts", async () => {
  const { QArtScanCheckView } = await loadQArtScanCheckModule();
  const preset = renderView(QArtScanCheckView, {
    ...withVersion(createScanCheckState(), 29),
    widthText: "40",
  });
  assert.match(preset, /value="29"/);
  assert.match(preset, /value="40"/);
  assert.match(preset, /37\.00 mm/);
  assert.match(preset, /Studio minimum/);

  const fresh = renderView(QArtScanCheckView, createScanCheckState());
  assert.match(fresh, /value="21"/);
  assert.match(fresh, /value="30"/);
  assert.doesNotMatch(fresh, /Reset the check/);
});

test("the copy handoff writes the exact note, acknowledges only resolved writes and blocks overlap", async () => {
  const brief = buildPrintBrief("37", "33,75");
  assert.ok(brief.ok);

  const writes: {
    text: string;
    resolve: () => void;
    reject: (error: Error) => void;
  }[] = [];
  const outcomes: string[] = [];
  const handoff = createPrintBriefCopyHandoff(() => ({
    writeText: (text: string) =>
      new Promise<void>((resolve, reject) => {
        writes.push({ text, resolve, reject });
      }),
  }));
  const record = (outcome: { readonly kind: string }) =>
    outcomes.push(outcome.kind);

  assert.equal(handoff.copy(brief.note, record), true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].text, brief.note);
  assert.deepEqual(outcomes, [], "copied is acknowledged only on fulfillment");

  handoff.invalidate();
  assert.equal(
    handoff.copy(brief.note, record),
    false,
    "a second click cannot overlap the pending write",
  );
  assert.equal(writes.length, 1);

  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, [], "an edit while pending suppresses the stale success");

  const second = buildPrintBrief("21", "40");
  assert.ok(second.ok);
  assert.equal(handoff.copy(second.note, record), true);
  assert.equal(writes.length, 2);
  assert.equal(writes[1].text, second.note);
  writes[1].reject(new Error("denied"));
  await flush();
  assert.deepEqual(outcomes, ["manual"], "a rejected write falls back, never claims copied");

  assert.equal(handoff.copy(second.note, record), true, "manual fallback permits retry");
  writes[2].resolve();
  await flush();
  assert.deepEqual(outcomes, ["manual", "copied"]);
  assert.equal(writes[2].text, second.note);
});

test("unavailable and throwing clipboards fall back without locking retry", async () => {
  const brief = buildPrintBrief("37", "33.75");
  assert.ok(brief.ok);

  const manual: string[] = [];
  const noClipboard = createPrintBriefCopyHandoff(() => undefined);
  assert.equal(noClipboard.copy(brief.note, (o) => manual.push(o.kind)), false);
  assert.deepEqual(manual, ["manual"]);
  assert.equal(noClipboard.copy(brief.note, (o) => manual.push(o.kind)), false);
  assert.deepEqual(manual, ["manual", "manual"]);

  let attempts = 0;
  const thrown: string[] = [];
  const throwing = createPrintBriefCopyHandoff(() => ({
    writeText: () => {
      attempts += 1;
      throw new Error("blocked");
    },
  }));
  assert.equal(throwing.copy(brief.note, (o) => thrown.push(o.kind)), false);
  assert.equal(throwing.copy(brief.note, (o) => thrown.push(o.kind)), false);
  assert.equal(attempts, 2);
  assert.deepEqual(thrown, ["manual", "manual"]);
});

test("the copied text is exactly the note the view displays", async () => {
  const { QArtScanCheckView } = await loadQArtScanCheckModule();
  const state = {
    versionModules: 37,
    printWidthMm: 33.75,
    modulesText: "37",
    widthText: "33,75",
  };
  const markup = renderView(QArtScanCheckView, state);
  const area = /<textarea[^>]*id="qart-print-note"[^>]*>([\s\S]*?)<\/textarea>/.exec(markup);
  assert.ok(area);
  const displayed = area[1];

  const brief = buildPrintBrief("37", "33,75");
  assert.ok(brief.ok);
  assert.equal(displayed, brief.note);

  const writes: string[] = [];
  const handoff = createPrintBriefCopyHandoff(() => ({
    writeText: async (text: string) => {
      writes.push(text);
    },
  }));
  handoff.copy(brief.note, () => {});
  await flush();
  assert.deepEqual(writes, [displayed]);

  assert.match(component, /copyHandoff\.copy\(note/);
  assert.match(component, /value=\{brief\.note\}/);
});

test("the component keeps one library import, one status and hydration-gated controls", () => {
  assert.equal(
    component.match(/from "@\/lib\/qart-scan-check"/g)?.length,
    1,
    "the transpilation harness rewrites a single library import path",
  );
  assert.match(component, /buildPrintBrief\(modulesText, widthText\)/);
  assert.match(component, /withModulesText\(current, text\)/);
  assert.match(component, /withWidthText\(current, text\)/);
  assert.match(component, /createPrintBriefCopyHandoff\(\)/);
  assert.match(component, /copyHandoff\.invalidate\(\)/);
  assert.match(component, /inputMode="numeric"/);
  assert.match(component, /inputMode="decimal"/);
  assert.match(component, /<textarea/);
  assert.match(component, /readOnly/);
  assert.match(component, /onFocus=\{\(event\) => event\.currentTarget\.select\(\)\}/);
  assert.equal(component.match(/role="status"/g)?.length, 1);
  assert.equal(component.match(/aria-live="polite"/g)?.length, 1);
  assert.doesNotMatch(component, /localStorage|sessionStorage|fetch\(|XMLHttpRequest|navigator\.clipboard/);
  assert.doesNotMatch(component, /https?:\/\//);
});
