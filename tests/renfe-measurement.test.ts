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
  dayAssumption,
  evaluateArrival,
  type ObservationSource,
} from "../src/lib/renfe-measurement.ts";

interface MeasurementState {
  scheduled: string;
  observed: string;
  nextDay: boolean;
  source: ObservationSource;
}

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const page = read("../src/app/portfolio/putarenfe/page.tsx");
const component = read("../src/components/portfolio/RenfeMeasurement.tsx");
const calculation = read("../src/lib/renfe-measurement.ts");

let moduleCounter = 0;

async function loadRenfeMeasurementModule(): Promise<{
  RenfeMeasurement: () => React.ReactNode;
  RenfeMeasurementView: (props: {
    state: MeasurementState;
    hydrated: boolean;
    onScheduled: (value: string) => void;
    onObserved: (value: string) => void;
    onNextDay: (checked: boolean) => void;
    onSource: (source: ObservationSource) => void;
    onReset: () => void;
  }) => React.ReactNode;
}> {
  const source = component
    .replace(
      /from\s+"@\/lib\/renfe-measurement"/,
      'from "../src/lib/renfe-measurement.ts"',
    )
    .replace(
      /from\s+"@\/lib\/renfe-route-brief"/,
      'from "../src/lib/renfe-route-brief.ts"',
    )
    .replace(/from\s+"@\/lib\/track-event"/, 'from "../src/lib/track-event.ts"');
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "RenfeMeasurement.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.renfe-measurement-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      RenfeMeasurement: () => React.ReactNode;
      RenfeMeasurementView: (props: {
        state: MeasurementState;
        hydrated: boolean;
        onScheduled: (value: string) => void;
        onObserved: (value: string) => void;
        onNextDay: (checked: boolean) => void;
        onSource: (source: ObservationSource) => void;
        onReset: () => void;
      }) => React.ReactNode;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: (props: {
    state: MeasurementState;
    hydrated: boolean;
    onScheduled: (value: string) => void;
    onObserved: (value: string) => void;
    onNextDay: (checked: boolean) => void;
    onSource: (source: ObservationSource) => void;
    onReset: () => void;
  }) => React.ReactNode,
  state: MeasurementState,
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state,
      hydrated: true,
      onScheduled: () => {},
      onObserved: () => {},
      onNextDay: () => {},
      onSource: () => {},
      onReset: () => {},
    }),
  );
}

const exampleState: MeasurementState = {
  scheduled: "08:00",
  observed: "08:12",
  nextDay: false,
  source: "available",
};

test("equal local times with available observation read as on time", () => {
  const result = evaluateArrival("08:05", "08:05", false, "available");
  assert.equal(result.kind, "on-time");
  assert.equal(result.delayMinutes, 0);
  assert.equal(result.scheduledMinutes, 485);
  assert.equal(result.observedMinutes, 485);
  assert.equal(result.reason, null);
  assert.match(result.statement, /Scheduled 08:05, observed 08:05/);
  assert.match(result.statement, /arrived on time/);
});

test("early and late arrivals show both operands and a signed delay in words", () => {
  const early = evaluateArrival("09:00", "08:47", false, "available");
  assert.equal(early.kind, "early");
  assert.equal(early.delayMinutes, -13);
  assert.match(early.statement, /Scheduled 09:00, observed 08:47/);
  assert.match(early.statement, /13 minutes early/);

  const late = evaluateArrival("09:00", "09:12", false, "available");
  assert.equal(late.kind, "late");
  assert.equal(late.delayMinutes, 12);
  assert.match(late.statement, /Scheduled 09:00, observed 09:12/);
  assert.match(late.statement, /12 minutes late/);
});

test("an overnight trip only rolls over when the visitor explicitly asks", () => {
  const sameDay = evaluateArrival("23:58", "00:04", false, "available");
  assert.equal(sameDay.kind, "early");
  assert.equal(sameDay.delayMinutes, -1434);
  assert.doesNotMatch(sameDay.statement, /next day/);

  const nextDay = evaluateArrival("23:58", "00:04", true, "available");
  assert.equal(nextDay.kind, "late");
  assert.equal(nextDay.delayMinutes, 6);
  assert.match(nextDay.statement, /observed 00:04 \(next day\)/);
  assert.match(nextDay.statement, /6 minutes late/);
  assert.match(dayAssumption(false), /no rollover/);
  assert.match(dayAssumption(true), /24 hours added/);
});

test("blank and malformed local times never produce a number", () => {
  for (const value of ["", "9:3", "8:00", "24:00", "12:60", "abc", "--:--"]) {
    const badStart = evaluateArrival(value, "08:12", false, "available");
    const badEnd = evaluateArrival("08:00", value, false, "available");
    for (const result of [badStart, badEnd]) {
      assert.equal(result.kind, "unknown");
      assert.equal(result.delayMinutes, null);
      assert.equal(result.scheduledMinutes, null);
      assert.equal(result.observedMinutes, null);
      assert.match(result.reason ?? "", /both local times must be valid/);
      assert.doesNotMatch(result.statement, /minutes (early|late)|on time/);
    }
  }
});

test("either unavailable state replaces a valid result without leaking a delay, then restores from retained inputs", () => {
  const valid = evaluateArrival("08:00", "08:12", false, "available");
  assert.equal(valid.delayMinutes, 12);

  const missing = evaluateArrival("08:00", "08:12", false, "missing");
  assert.equal(missing.kind, "unknown");
  assert.equal(missing.delayMinutes, null);
  assert.match(missing.reason ?? "", /observation is missing/);
  assert.doesNotMatch(missing.statement, /minutes (early|late)|on time|\b12\b/);

  const unhealthy = evaluateArrival("08:00", "08:12", false, "unhealthy");
  assert.equal(unhealthy.kind, "unknown");
  assert.equal(unhealthy.delayMinutes, null);
  assert.match(unhealthy.reason ?? "", /feed is unhealthy/);
  assert.doesNotMatch(unhealthy.statement, /minutes (early|late)|on time|\b12\b/);

  assert.deepEqual(
    evaluateArrival("08:00", "08:12", false, "available"),
    valid,
  );
});

test("the calculation compares clock minutes without Date, timezone or inferred cancellation", () => {
  assert.doesNotMatch(calculation, /\bDate\b|getTimezoneOffset|toISOString/);
  assert.doesNotMatch(calculation, /cancel|skipped stop|fetch|localStorage/i);
  assert.equal(calculation.match(/export function evaluateArrival/g)?.length, 1);
});

test("the case page mounts the local demonstration in place of the static feature grid", () => {
  assert.match(page, /import \{ RenfeMeasurement \} from "@\/components\/portfolio\/RenfeMeasurement";/);
  assert.equal(page.match(/<RenfeMeasurement \/>/g)?.length, 1);
  assert.doesNotMatch(page, /ProjectFeatures|const features/);
  assert.doesNotMatch(page, /Activity|Clock|Radio/);
  assert.match(page, /label="Method"/);
  assert.match(page, /Local and illustrative/);
  assert.match(page, /operator's own open-data feeds and Adif infrastructure data/);
  assert.match(page, /projectId="putarenfe"/);
  assert.doesNotMatch(page, /RenfeHero|visual=|Concept visual/);
  assert.match(page, /label="State"/);
  assert.match(page, /title="In development"/);
  assert.match(page, /primaryHref="\/#contact\?interest=putarenfe"/);
  assert.match(page, /primaryLabel="Write about Puta Renfe"/);
  assert.match(page, /secondaryHref="\/portfolio"/);
});

test("metadata, Open Graph and hero agree the dashboard is still being built", () => {
  const metadata = page.slice(
    page.indexOf("export const metadata"),
    page.indexOf("};", page.indexOf("export const metadata")),
  );
  assert.doesNotMatch(metadata, /&apos;/);
  assert.match(metadata, /operator's own open-data feeds/);
  assert.match(metadata, /being built/);
  assert.match(metadata, /In development/);
  assert.match(page, /being built from the operator&apos;s own open-data feeds/);
});

test("the production component wires every outcome through the pure calculation", () => {
  assert.match(component, /from "@\/lib\/renfe-measurement"/);
  assert.match(component, /evaluateArrival\(/);
  assert.match(component, /type="time"/);
  assert.match(component, /type="checkbox"/);
  assert.match(component, /type="button"/);
  assert.match(component, /aria-pressed/);
  assert.match(component, /disabled=\{observationOff\}/);
  assert.match(component, /role="status" aria-live="polite"/);
  assert.match(component, /useSyncExternalStore\(/);
  assert.match(component, /focus-visible/);
  assert.match(component, /requestAnimationFrame/);
  assert.match(component, /Reset the example/);
  assert.doesNotMatch(component, /tabIndex=\{0\}/);
  assert.doesNotMatch(component, /\bany\b|console\.|localStorage|fetch\(|\bDate\b/);
});

test("the server-rendered explanation is readable and offers no inert controls", async () => {
  const { RenfeMeasurement } = await loadRenfeMeasurementModule();
  const markup = renderToStaticMarkup(createElement(RenfeMeasurement));
  assert.match(markup, /Local, illustrative example/);
  assert.match(markup, /no live feed, no service claim/);
  assert.match(markup, /Scheduled arrival/);
  assert.match(markup, /Observed arrival/);
  assert.match(markup, /both local times must be valid HH:MM entries/);
  assert.match(markup, /Same-day arrival: no rollover applied/);
  assert.doesNotMatch(markup, /<input/);
  assert.doesNotMatch(markup, /<button/);
  assert.doesNotMatch(markup, /Reset the example|Available|Missing|Unhealthy/);
});

test("the populated view shows operands and result, and unavailable states show only the reason", async () => {
  const { RenfeMeasurementView } = await loadRenfeMeasurementModule();

  const available = renderView(RenfeMeasurementView, exampleState);
  assert.match(available, /Scheduled 08:00, observed 08:12/);
  assert.match(available, /arrived 12 minutes late/);
  assert.match(available, /value="08:00"/);
  assert.match(available, /value="08:12"/);
  assert.match(available, /Same-day arrival/);
  assert.equal(available.match(/role="status"/g)?.length, 1);
  assert.equal(available.match(/<button/g)?.length, 4);
  assert.match(available, /Reset the example/);

  for (const [source, reason] of [
    ["missing", /The observation is missing/],
    ["unhealthy", /The feed is unhealthy/],
  ] as const) {
    const unavailable = renderView(RenfeMeasurementView, {
      ...exampleState,
      nextDay: true,
      source,
    });
    assert.match(unavailable, reason);
    assert.doesNotMatch(unavailable, /minutes (early|late)|on time/);
    assert.match(unavailable, /value="08:00"/);
    assert.match(unavailable, /Next-day arrival/);
    assert.match(unavailable, /disabled/);
    assert.equal(unavailable.match(/role="status"/g)?.length, 1);
  }
});
