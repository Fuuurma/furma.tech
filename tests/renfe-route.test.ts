import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  evaluateRoute,
  type ObservationSource,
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

interface StopState {
  observed: string;
  source: ObservationSource;
}

interface MeasurementState {
  scheduled: string;
  observed: string;
  nextDay: boolean;
  source: ObservationSource;
  stops?: readonly StopState[];
}

let moduleCounter = 0;

async function loadComponent(): Promise<{
  RenfeMeasurementView: (props: {
    state: MeasurementState;
    hydrated: boolean;
    onScheduled: (value: string) => void;
    onObserved: (value: string) => void;
    onNextDay: (checked: boolean) => void;
    onSource: (source: ObservationSource) => void;
    onStopObserved?: (index: number, value: string) => void;
    onStopSource?: (index: number, source: ObservationSource) => void;
    onReset: () => void;
  }) => unknown;
}> {
  const component = readFileSync(
    fileURLToPath(
      new URL("../src/components/portfolio/RenfeMeasurement.tsx", import.meta.url),
    ),
    "utf8",
  );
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
    new URL(
      `./.renfe-route-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      RenfeMeasurementView: (props: {
        state: MeasurementState;
        hydrated: boolean;
        onScheduled: (value: string) => void;
        onObserved: (value: string) => void;
        onNextDay: (checked: boolean) => void;
        onSource: (source: ObservationSource) => void;
        onStopObserved?: (index: number, value: string) => void;
        onStopSource?: (index: number, source: ObservationSource) => void;
        onReset: () => void;
      }) => unknown;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderRouteView(
  view: Awaited<ReturnType<typeof loadComponent>>["RenfeMeasurementView"],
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
      onStopObserved: () => {},
      onStopSource: () => {},
      onReset: () => {},
    }),
  );
}

test("an all-observed route reports each stop's own delay in input order", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "08:00",
      observedTime: "08:12",
    }),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "08:20",
      observedTime: "08:27",
    }),
    stop({
      stopId: "c",
      name: "Third",
      scheduledTime: "08:40",
      observedTime: "08:40",
    }),
  ]);
  assert.equal(route.length, 3);
  assert.deepEqual(
    route.map((item) => item.stopId),
    ["a", "b", "c"],
  );
  assert.deepEqual(
    route.map((item) => item.name),
    ["First", "Second", "Third"],
  );
  assert.deepEqual(
    route.map((item) => item.basis),
    ["observed", "observed", "observed"],
  );
  assert.deepEqual(
    route.map((item) => item.propagatedDelayMinutes),
    [12, 7, 0],
  );
  assert.equal(route[0].arrival.kind, "late");
  assert.equal(route[1].arrival.kind, "late");
  assert.equal(route[2].arrival.kind, "on-time");
  for (const item of route) {
    assert.equal(item.propagatedDelayMinutes, item.arrival.delayMinutes);
    assert.equal(item.statement, item.arrival.statement);
  }
});

test("a withdrawn middle stop carries the previous observed delay and a later unobserved stop is unknown", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "08:00",
      observedTime: "08:12",
    }),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "08:20",
      observedTime: "08:32",
      source: "missing",
    }),
    stop({
      stopId: "c",
      name: "Third",
      scheduledTime: "08:40",
      observedTime: null,
    }),
  ]);
  assert.deepEqual(
    route.map((item) => item.basis),
    ["observed", "carried", "unknown"],
  );
  assert.deepEqual(
    route.map((item) => item.propagatedDelayMinutes),
    [12, 12, null],
  );
  assert.equal(route[1].arrival.kind, "unknown");
  assert.equal(route[1].arrival.delayMinutes, null);
  assert.match(route[1].statement, /expected/i);
  assert.match(route[1].statement, /previous stop/i);
  assert.match(route[1].statement, /not observed/i);
  assert.match(route[1].statement, /12 minutes late/);
  assert.match(route[2].statement, /unknown/i);
  assert.doesNotMatch(route[2].statement, /minutes late|minutes early|on time|arrived/i);
  assert.equal(route[2].arrival.kind, "unknown");
});

test("a last stop observed after a carried middle reports its own delay", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "08:00",
      observedTime: "08:18",
    }),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "08:20",
      observedTime: null,
      source: "missing",
    }),
    stop({
      stopId: "c",
      name: "Third",
      scheduledTime: "08:40",
      observedTime: "08:43",
    }),
  ]);
  assert.deepEqual(
    route.map((item) => item.basis),
    ["observed", "carried", "observed"],
  );
  assert.deepEqual(
    route.map((item) => item.propagatedDelayMinutes),
    [18, 18, 3],
  );
  assert.equal(route[2].arrival.kind, "late");
  assert.equal(route[2].arrival.delayMinutes, 3);
  assert.equal(route[2].propagatedDelayMinutes, 3);
  assert.doesNotMatch(route[2].statement, /carried|not observed/i);
});

test("an unhealthy first stop stays unknown and the next stop carries nothing", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "08:00",
      observedTime: "08:12",
      source: "unhealthy",
    }),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "08:20",
      observedTime: null,
    }),
  ]);
  assert.equal(route[0].basis, "unknown");
  assert.equal(route[0].propagatedDelayMinutes, null);
  assert.equal(route[0].arrival.kind, "unknown");
  assert.match(route[0].arrival.reason ?? "", /unhealthy/i);
  assert.match(route[0].statement, /unknown/i);
  assert.equal(route[1].basis, "unknown");
  assert.equal(route[1].propagatedDelayMinutes, null);
  assert.equal(route[1].arrival.kind, "unknown");
  assert.match(route[1].statement, /unknown/i);
  assert.doesNotMatch(route[1].statement, /carried|12 minutes|on time/i);
});

test("an early arrival propagates its negative delay as a carried expectation", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "09:00",
      observedTime: "08:47",
    }),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "09:10",
      observedTime: null,
    }),
  ]);
  assert.equal(route[0].basis, "observed");
  assert.equal(route[0].propagatedDelayMinutes, -13);
  assert.equal(route[0].arrival.kind, "early");
  assert.equal(route[1].basis, "carried");
  assert.equal(route[1].propagatedDelayMinutes, -13);
  assert.equal(route[1].arrival.kind, "unknown");
  assert.equal(route[1].arrival.delayMinutes, null);
  assert.match(route[1].statement, /13 minutes early/);
  assert.match(route[1].statement, /expected/i);
  assert.match(route[1].statement, /previous stop/i);
  assert.match(route[1].statement, /not observed/i);
});

test("a carried zero delay is expected from the previous stop, not observed", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "08:00",
      observedTime: "08:00",
    }),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "08:20",
      observedTime: null,
    }),
  ]);
  assert.equal(route[0].basis, "observed");
  assert.equal(route[0].propagatedDelayMinutes, 0);
  assert.equal(route[1].basis, "carried");
  assert.equal(route[1].propagatedDelayMinutes, 0);
  assert.match(route[1].statement, /0-minute delay/);
  assert.match(route[1].statement, /previous stop/i);
  assert.match(route[1].statement, /not observed/i);
  assert.doesNotMatch(route[1].statement, /on time/i);
});

test("invalid times and null observations are unusable, and rollover follows nextDay", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "23:58",
      observedTime: "00:04",
      nextDay: true,
    }),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "00:10",
      observedTime: "24:10",
    }),
    stop({
      stopId: "c",
      name: "Third",
      scheduledTime: "00:20",
      observedTime: null,
      source: "available",
    }),
  ]);
  assert.equal(route[0].basis, "observed");
  assert.equal(route[0].propagatedDelayMinutes, 6);
  assert.equal(route[1].basis, "carried");
  assert.equal(route[1].propagatedDelayMinutes, 6);
  assert.equal(route[1].arrival.kind, "unknown");
  assert.equal(route[2].basis, "unknown");
  assert.equal(route[2].propagatedDelayMinutes, null);
});

test("an empty route is empty and duplicate stopIds are evaluated independently in order", () => {
  assert.deepEqual(evaluateRoute([]), []);
  const route = evaluateRoute([
    stop({
      stopId: "same",
      name: "First",
      scheduledTime: "08:00",
      observedTime: "08:05",
    }),
    stop({
      stopId: "same",
      name: "Second",
      scheduledTime: "08:10",
      observedTime: "08:12",
    }),
    stop({
      stopId: "same",
      name: "Third",
      scheduledTime: "08:20",
      observedTime: null,
    }),
  ]);
  assert.equal(route.length, 3);
  assert.deepEqual(
    route.map((item) => item.stopId),
    ["same", "same", "same"],
  );
  assert.deepEqual(
    route.map((item) => item.basis),
    ["observed", "observed", "carried"],
  );
  assert.deepEqual(
    route.map((item) => item.propagatedDelayMinutes),
    [5, 2, 2],
  );
  assert.deepEqual(
    route.map((item) => item.name),
    ["First", "Second", "Third"],
  );
});

test("the populated view shows three stops, per-stop basis text and toggle controls", async () => {
  const { RenfeMeasurementView } = await loadComponent();
  const markup = renderRouteView(RenfeMeasurementView, {
    scheduled: "08:00",
    observed: "08:12",
    nextDay: false,
    source: "available",
    stops: [
      { observed: "", source: "available" },
      { observed: "", source: "available" },
    ],
  });
  assert.match(markup, /Three-stop route/);
  assert.match(markup, /<ul[^>]*aria-label="Route stop evaluation"/);
  assert.match(markup, /<li/);
  assert.match(markup, /First stop/);
  assert.match(markup, /Second stop/);
  assert.match(markup, /Third stop/);
  assert.match(markup, /Basis: Observed/);
  assert.match(markup, /Basis: Carried expectation/);
  assert.match(markup, /Basis: Unknown/);
  assert.match(markup, /Observed delay: 12 min/);
  assert.match(markup, /Expected delay: 12 min/);
  assert.match(markup, /Delay unknown/);
  assert.match(markup, /Expected 12 minutes late from the previous stop — carried, not observed/);
  assert.match(markup, /id="renfe-scheduled"/);
  assert.match(markup, /id="renfe-observed"/);
  assert.match(markup, /id="renfe-stop-2-observed"/);
  assert.match(markup, /id="renfe-stop-3-observed"/);
  assert.match(markup, /Observed local time for Second stop/);
  assert.match(markup, /Observed local time for Third stop/);
  assert.match(markup, /scheduled 08:20/);
  assert.match(markup, /scheduled 08:40/);
  assert.equal(markup.match(/Withdraw observation/g)?.length, 2);
  assert.equal(markup.match(/<button/g)?.length, 7);
  assert.equal(markup.match(/role="status"/g)?.length, 2);
});

test("a withdrawn route stop disables its observed input and offers restore", async () => {
  const { RenfeMeasurementView } = await loadComponent();
  const markup = renderRouteView(RenfeMeasurementView, {
    scheduled: "08:00",
    observed: "08:12",
    nextDay: false,
    source: "available",
    stops: [
      { observed: "08:25", source: "missing" },
      { observed: "08:45", source: "available" },
    ],
  });
  assert.match(markup, /<input[^>]*id="renfe-stop-2-observed"[^>]*disabled/);
  assert.match(markup, /Restore observation/);
  assert.equal(markup.match(/Withdraw observation/g)?.length, 1);
  assert.match(markup, /value="08:25"/);
  assert.match(markup, /Basis: Carried expectation/);
  assert.match(markup, /Basis: Observed/);
});
