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

const STOPS: readonly RouteStopInput[] = [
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
  stop({
    stopId: "stop-3",
    name: "Third stop",
    scheduledTime: "08:40",
    observedTime: null,
  }),
];

test("the full-route slice equals the input stops in order", () => {
  const slice = selectRouteStops(STOPS, "stop-1", "stop-3");
  assert.deepEqual(slice, STOPS);
  assert.deepEqual(
    slice?.map((item) => item.stopId),
    ["stop-1", "stop-2", "stop-3"],
  );
});

test("a mid slice excludes stops outside FROM..TO", () => {
  const slice = selectRouteStops(STOPS, "stop-2", "stop-3");
  assert.deepEqual(
    slice?.map((item) => item.stopId),
    ["stop-2", "stop-3"],
  );
  const head = selectRouteStops(STOPS, "stop-1", "stop-2");
  assert.deepEqual(
    head?.map((item) => item.stopId),
    ["stop-1", "stop-2"],
  );
});

test("reversed, identical and unknown ids return null", () => {
  assert.equal(selectRouteStops(STOPS, "stop-3", "stop-1"), null);
  assert.equal(selectRouteStops(STOPS, "stop-2", "stop-2"), null);
  assert.equal(selectRouteStops(STOPS, "stop-1", "stop-1"), null);
  assert.equal(selectRouteStops(STOPS, "nope", "stop-3"), null);
  assert.equal(selectRouteStops(STOPS, "stop-1", "nope"), null);
  assert.equal(selectRouteStops([], "stop-1", "stop-3"), null);
});

test("a missing observation mid-slice leaves the destination unknown", () => {
  const slice = selectRouteStops(STOPS, "stop-2", "stop-3");
  assert.ok(slice !== null);
  const route = evaluateRoute(slice);
  assert.equal(route.length, 2);
  const destination = route[route.length - 1];
  assert.equal(destination.stopId, "stop-3");
  assert.equal(destination.basis, "unknown");
  assert.equal(destination.propagatedDelayMinutes, null);
  assert.equal(destination.arrival.kind, "unknown");
  assert.match(destination.statement, /unknown/i);
  assert.doesNotMatch(destination.statement, /\d+ minutes (early|late)/);
});

const component = readFileSync(
  fileURLToPath(
    new URL("../src/components/portfolio/RenfeMeasurement.tsx", import.meta.url),
  ),
  "utf8",
);

test("the component offers labelled FROM and TO selects over the modelled stops", () => {
  assert.match(component, /selectRouteStops\(/);
  assert.match(component, /<select/);
  assert.match(component, /htmlFor="renfe-route-from"/);
  assert.match(component, /htmlFor="renfe-route-to"/);
  assert.match(component, />\s*From\s*</);
  assert.match(component, />\s*To\s*</);
  assert.match(component, /no live feed, no service claim/);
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
    new URL(`./.renfe-choice-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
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
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state,
      hydrated: true,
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

test("the default rendered route is the full three-stop route with both selects", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, ROUTE_STATE);
  assert.match(markup, /Three-stop route/);
  assert.match(markup, /<select[^>]*id="renfe-route-from"/);
  assert.match(markup, /<select[^>]*id="renfe-route-to"/);
  assert.match(markup, /<option value="stop-1">First stop<\/option>/);
  assert.match(markup, /<option value="stop-3">Third stop<\/option>/);
  assert.equal(markup.match(/<li[ >]/g)?.length, 3);
});

test("a chosen sub-route renders only the stops inside FROM..TO", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    routeFromId: "stop-2",
    routeToId: "stop-3",
  });
  assert.match(markup, /Two-stop route/);
  assert.equal(markup.match(/<li[ >]/g)?.length, 2);
  assert.match(markup, /Basis: Unknown/);
  assert.match(markup, /Delay unknown/);
});
