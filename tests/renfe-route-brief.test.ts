import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  evaluateRoute,
  selectRouteStops,
  type RouteStopInput,
} from "../src/lib/renfe-measurement.ts";
import { buildRenfeRouteBrief } from "../src/lib/renfe-route-brief.ts";

function stop(
  overrides: Partial<RouteStopInput> & { stopId: string; name: string },
): RouteStopInput {
  return {
    scheduledTime: "08:00",
    observedTime: null,
    nextDay: false,
    source: "available",
    ...overrides,
  };
}

const KNOWN_STOPS: readonly RouteStopInput[] = [
  stop({
    stopId: "stop-1",
    name: "First stop",
    scheduledTime: "08:00",
    observedTime: "08:12",
  }),
  stop({
    stopId: "stop-2",
    name: "Second stop",
    scheduledTime: "08:20",
    observedTime: "08:32",
  }),
  stop({
    stopId: "stop-3",
    name: "Third stop",
    scheduledTime: "08:40",
    observedTime: "08:52",
  }),
];

const WITHDRAWN_STOPS: readonly RouteStopInput[] = [
  stop({
    stopId: "stop-1",
    name: "First stop",
    scheduledTime: "08:00",
    observedTime: "08:12",
    source: "missing",
  }),
  stop({
    stopId: "stop-2",
    name: "Second stop",
    scheduledTime: "08:20",
    observedTime: null,
  }),
  stop({
    stopId: "stop-3",
    name: "Third stop",
    scheduledTime: "08:40",
    observedTime: null,
  }),
];

test("a known-delay brief states the chosen stops, scheduled and observed times, and delays", () => {
  const slice = selectRouteStops(KNOWN_STOPS, "stop-1", "stop-3");
  assert.ok(slice !== null);
  const brief = buildRenfeRouteBrief(slice, evaluateRoute(slice));
  assert.match(brief, /^# Renfe route brief$/m);
  assert.match(brief, /From First stop to Third stop\./);
  assert.match(brief, /\| First stop \| 08:00 \| 08:12 \| observed \| 12 minutes late \|/);
  assert.match(brief, /\| Second stop \| 08:20 \| 08:32 \| observed \| 12 minutes late \|/);
  assert.match(brief, /\| Third stop \| 08:40 \| 08:52 \| observed \| 12 minutes late \|/);
  assert.match(brief, /The delay chain holds across all chosen stops/);
});

test("every brief states plainly that it uses no live feed, makes no service claim, and persists nothing", () => {
  const slice = selectRouteStops(KNOWN_STOPS, "stop-1", "stop-2");
  assert.ok(slice !== null);
  const brief = buildRenfeRouteBrief(slice, evaluateRoute(slice));
  assert.match(brief, /no live feed/);
  assert.match(brief, /no service claim/);
  assert.match(brief, /persists nothing/);
  assert.match(
    brief,
    /This example uses no live feed, makes no service claim, and persists nothing\./,
  );
});

test("an unknown-delay brief says the delay is unknown and why, and invents no delay number", () => {
  const slice = selectRouteStops(WITHDRAWN_STOPS, "stop-1", "stop-3");
  assert.ok(slice !== null);
  const route = evaluateRoute(slice);
  assert.equal(route[0].basis, "unknown");
  assert.equal(route[0].propagatedDelayMinutes, null);
  const brief = buildRenfeRouteBrief(slice, route);
  assert.match(brief, /From First stop to Third stop\./);
  assert.match(brief, /the delay is unknown/i);
  assert.match(brief, /no arrival was recorded/);
  assert.match(brief, /The delay chain breaks at First stop/);
  assert.match(brief, /\| First stop \| 08:00 \| not observed \| unknown \| unknown —/);
  assert.doesNotMatch(brief, /\d+ minutes (late|early)/);
  assert.doesNotMatch(brief, /expected \d+/);
  assert.match(brief, /no live feed, makes no service claim, and persists nothing/);
});

test("a withdrawn mid-route slice brief breaks where the chain becomes unknown", () => {
  const slice = selectRouteStops(WITHDRAWN_STOPS, "stop-2", "stop-3");
  assert.ok(slice !== null);
  const brief = buildRenfeRouteBrief(slice, evaluateRoute(slice));
  assert.match(brief, /From Second stop to Third stop\./);
  assert.match(brief, /The delay chain breaks at Second stop/);
  assert.match(brief, /Delay unknown|the delay is unknown/i);
  assert.doesNotMatch(brief, /\d+ minutes (late|early)/);
});

test("a carried stop is labelled expected and carried, not observed", () => {
  const stops: readonly RouteStopInput[] = [
    stop({
      stopId: "stop-1",
      name: "First stop",
      scheduledTime: "08:00",
      observedTime: "08:12",
    }),
    stop({
      stopId: "stop-2",
      name: "Second stop",
      scheduledTime: "08:20",
      observedTime: "08:32",
      source: "missing",
    }),
  ];
  const brief = buildRenfeRouteBrief(stops, evaluateRoute(stops));
  assert.match(
    brief,
    /\| Second stop \| 08:20 \| not observed \| carried expectation \| expected 12 minutes late \(carried, not observed\) \|/,
  );
});

const component = readFileSync(
  fileURLToPath(
    new URL("../src/components/portfolio/RenfeMeasurement.tsx", import.meta.url),
  ),
  "utf8",
);

test("the copy action uses the rendered brief, acknowledges only after the write resolves, and tracks on success", () => {
  assert.match(component, /from "@\/lib\/renfe-route-brief"/);
  assert.match(component, /from "@\/lib\/track-event"/);
  assert.match(component, /buildRenfeRouteBrief\(displayedStops, route\)/);
  assert.match(component, /Copy route brief/);
  const awaitIndex = component.indexOf("await navigator.clipboard.writeText(brief)");
  assert.notEqual(awaitIndex, -1, "the clipboard write must be awaited");
  const copiedIndex = component.indexOf('setBriefCopyStatus("copied")');
  assert.ok(copiedIndex > awaitIndex, "acknowledgement must follow the resolved write");
  const trackIndex = component.indexOf(
    'trackEvent("renfe_route_brief_copy", { product: "putarenfe" })',
  );
  assert.notEqual(trackIndex, -1, "copy success must track renfe_route_brief_copy");
  assert.ok(trackIndex > awaitIndex, "tracking must follow the resolved write");
  assert.match(component, /Copied — paste the route brief/);
});

test("a rejected clipboard write shows a visible failure state and does not claim success", () => {
  const catchIndex = component.indexOf("catch");
  assert.notEqual(catchIndex, -1, "a rejected clipboard write must be handled");
  const failedIndex = component.indexOf('setBriefCopyStatus("failed")', catchIndex);
  assert.ok(failedIndex > catchIndex, "failure must surface in the catch path");
  assert.match(component, /Copy failed — try copying the route brief again\./);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
});

test("the copy action sits in the route-choice result with no duplicate stop selects", () => {
  const routeSectionIndex = component.indexOf('aria-label="Route stop evaluation"');
  const copyIndex = component.indexOf("Copy route brief");
  assert.ok(routeSectionIndex !== -1 && copyIndex > routeSectionIndex);
  assert.equal(component.match(/htmlFor="renfe-route-from"/g)?.length, 1);
  assert.equal(component.match(/htmlFor="renfe-route-to"/g)?.length, 1);
  assert.equal(component.match(/<select\b/g)?.length, 2);
});

test("the brief lib is pure: no fetch, storage, or Date dependence", () => {
  const lib = readFileSync(
    fileURLToPath(new URL("../src/lib/renfe-route-brief.ts", import.meta.url)),
    "utf8",
  );
  assert.doesNotMatch(lib, /fetch\(|localStorage|sessionStorage|navigator\./);
  assert.match(lib, /export function buildRenfeRouteBrief/);
});

let moduleCounter = 0;

async function loadView(): Promise<{
  RenfeMeasurementView: (props: {
    state: {
      scheduled: string;
      observed: string;
      nextDay: boolean;
      source: "available" | "missing" | "unhealthy";
      stops?: readonly { observed: string; source: "available" | "missing" | "unhealthy" }[];
      routeFromId?: string;
      routeToId?: string;
    };
    hydrated: boolean;
    onScheduled: (value: string) => void;
    onObserved: (value: string) => void;
    onNextDay: (checked: boolean) => void;
    onSource: (source: "available" | "missing" | "unhealthy") => void;
    onRouteFrom?: (stopId: string) => void;
    onRouteTo?: (stopId: string) => void;
    onStopObserved?: (index: number, value: string) => void;
    onStopSource?: (index: number, source: "available" | "missing" | "unhealthy") => void;
    onReset: () => void;
  }) => unknown;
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
    new URL(`./.renfe-brief-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as Awaited<
      ReturnType<typeof loadView>
    >;
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: Awaited<ReturnType<typeof loadView>>["RenfeMeasurementView"],
  state: Parameters<typeof loadView> extends never ? never : {
    scheduled: string;
    observed: string;
    nextDay: boolean;
    source: "available" | "missing" | "unhealthy";
    stops?: readonly { observed: string; source: "available" | "missing" | "unhealthy" }[];
    routeFromId?: string;
    routeToId?: string;
  },
  hydrated = true,
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state,
      hydrated,
      onScheduled: () => {},
      onObserved: () => {},
      onNextDay: () => {},
      onSource: () => {},
      onRouteFrom: () => {},
      onRouteTo: () => {},
      onStopObserved: () => {},
      onStopSource: () => {},
      onReset: () => {},
    }),
  );
}

const ROUTE_STATE = {
  scheduled: "08:00",
  observed: "08:12",
  nextDay: false,
  source: "available" as const,
  stops: [
    { observed: "", source: "available" as const },
    { observed: "", source: "available" as const },
  ],
};

test("the rendered route result offers the copy action only when hydrated with a route", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, ROUTE_STATE);
  assert.match(markup, /Copy route brief/);
  assert.doesNotMatch(markup, /Copied — paste the route brief/);
  const noRoute = renderView(RenfeMeasurementView, {
    scheduled: "08:00",
    observed: "08:12",
    nextDay: false,
    source: "available" as const,
  });
  assert.doesNotMatch(noRoute, /Copy route brief/);
  const server = renderView(RenfeMeasurementView, ROUTE_STATE, false);
  assert.doesNotMatch(server, /Copy route brief/);
});
