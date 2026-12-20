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
  evaluateRoute,
  type ObservationSource,
  type RouteStopInput,
} from "../src/lib/renfe-measurement.ts";
import * as delayBudgetModule from "../src/lib/renfe-delay-budget.ts";
import {
  clampDelayBudgetMinutes,
  DEFAULT_DELAY_BUDGET_MINUTES,
  evaluateDelayBudget,
  MAX_DELAY_BUDGET_MINUTES,
  MIN_DELAY_BUDGET_MINUTES,
} from "../src/lib/renfe-delay-budget.ts";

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

function observed(stopId: string, name: string, delayMinutes: number): RouteStopInput {
  const total = 8 * 60 + delayMinutes;
  const hours = String(Math.floor(total / 60)).padStart(2, "0");
  const minutes = String(total % 60).padStart(2, "0");
  return stop({
    stopId,
    name,
    scheduledTime: "08:00",
    observedTime: `${hours}:${minutes}`,
  });
}

test("every observed delay within budget holds, including early arrivals", () => {
  const route = evaluateRoute([
    observed("a", "First", 5),
    observed("b", "Second", 10),
    observed("c", "Third", -4),
  ]);
  const verdict = evaluateDelayBudget(route, 10);
  assert.equal(verdict.kind, "holds");
  assert.equal(verdict.budgetMinutes, 10);
  assert.match(verdict.statement, /10-minute budget/);
  assert.match(verdict.statement, /holds/);
});

test("the verdict names the first stop over budget with delay and overage", () => {
  const route = evaluateRoute([
    observed("a", "First", 5),
    observed("b", "Second", 25),
    observed("c", "Third", 40),
  ]);
  const verdict = evaluateDelayBudget(route, 10);
  assert.equal(verdict.kind, "breaks");
  if (verdict.kind !== "breaks") return;
  assert.equal(verdict.stopId, "b");
  assert.equal(verdict.stopName, "Second");
  assert.equal(verdict.delayMinutes, 25);
  assert.equal(verdict.overageMinutes, 15);
  assert.equal(verdict.budgetMinutes, 10);
  assert.match(verdict.statement, /Second/);
  assert.match(verdict.statement, /25 minutes/);
  assert.match(verdict.statement, /10-minute budget/);
  assert.match(verdict.statement, /15 minutes over/);
});

test("a delay equal to the budget still holds, and budget zero breaks on any lateness", () => {
  const even = evaluateRoute([observed("a", "First", 10)]);
  assert.equal(evaluateDelayBudget(even, 10).kind, "holds");

  const zero = evaluateRoute([
    observed("a", "First", 0),
    observed("b", "Second", 1),
  ]);
  const verdict = evaluateDelayBudget(zero, 0);
  assert.equal(verdict.kind, "breaks");
  if (verdict.kind !== "breaks") return;
  assert.equal(verdict.stopId, "b");
  assert.equal(verdict.delayMinutes, 1);
  assert.equal(verdict.overageMinutes, 1);

  const onTime = evaluateRoute([
    observed("a", "First", 0),
    observed("b", "Second", -6),
  ]);
  assert.equal(evaluateDelayBudget(onTime, 0).kind, "holds");
});

test("budget sixty holds at sixty minutes and breaks at sixty-one", () => {
  const route = evaluateRoute([
    observed("a", "First", 60),
    observed("b", "Second", 61),
  ]);
  const verdict = evaluateDelayBudget(route, 60);
  assert.equal(verdict.kind, "breaks");
  if (verdict.kind !== "breaks") return;
  assert.equal(verdict.stopId, "b");
  assert.equal(verdict.delayMinutes, 61);
  assert.equal(verdict.overageMinutes, 1);

  const holds = evaluateRoute([
    observed("a", "First", 59),
    observed("b", "Second", 60),
  ]);
  assert.equal(evaluateDelayBudget(holds, 60).kind, "holds");
});

test("a carried or unknown stop yields an unknown verdict, never a pass", () => {
  const route = evaluateRoute([
    observed("a", "First", 5),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "08:20",
      observedTime: "08:25",
      source: "missing",
    }),
    observed("c", "Third", 8),
  ]);
  assert.equal(route[1].basis, "carried");
  const verdict = evaluateDelayBudget(route, 10);
  assert.equal(verdict.kind, "unknown");
  if (verdict.kind !== "unknown") return;
  assert.equal(verdict.stopId, "b");
  assert.equal(verdict.stopName, "Second");
  assert.match(verdict.reason, /missing|unknown/i);
  assert.match(verdict.statement, /10-minute budget cannot be judged at Second/);
  assert.doesNotMatch(verdict.statement, /holds/);
});

test("an observed break later in the route still wins over an earlier gap", () => {
  const route = evaluateRoute([
    observed("a", "First", 5),
    stop({
      stopId: "b",
      name: "Second",
      scheduledTime: "08:20",
      source: "missing",
    }),
    observed("c", "Third", 30),
  ]);
  assert.equal(route[1].basis, "carried");
  assert.equal(route[2].basis, "observed");
  const verdict = evaluateDelayBudget(route, 10);
  assert.equal(verdict.kind, "breaks");
  if (verdict.kind !== "breaks") return;
  assert.equal(verdict.stopId, "c");
  assert.equal(verdict.delayMinutes, 30);
  assert.equal(verdict.overageMinutes, 20);
});

test("a route whose first stop is unobserved cannot be judged at all", () => {
  const route = evaluateRoute([
    stop({
      stopId: "a",
      name: "First",
      scheduledTime: "08:00",
      source: "unhealthy",
    }),
    stop({ stopId: "b", name: "Second", scheduledTime: "08:20" }),
  ]);
  assert.deepEqual(
    route.map((item) => item.basis),
    ["unknown", "unknown"],
  );
  const verdict = evaluateDelayBudget(route, 10);
  assert.equal(verdict.kind, "unknown");
  if (verdict.kind !== "unknown") return;
  assert.equal(verdict.stopId, "a");
  assert.match(verdict.reason, /unhealthy/i);
});

test("the budget clamps to zero through sixty and non-finite input uses the default", () => {
  assert.equal(MIN_DELAY_BUDGET_MINUTES, 0);
  assert.equal(MAX_DELAY_BUDGET_MINUTES, 60);
  assert.equal(DEFAULT_DELAY_BUDGET_MINUTES, 15);
  assert.equal(clampDelayBudgetMinutes(-4), 0);
  assert.equal(clampDelayBudgetMinutes(75), 60);
  assert.equal(clampDelayBudgetMinutes(10.6), 11);
  assert.equal(clampDelayBudgetMinutes(10.4), 10);
  assert.equal(clampDelayBudgetMinutes(Number.NaN), 15);
  assert.equal(clampDelayBudgetMinutes(Infinity), 15);
  assert.equal(clampDelayBudgetMinutes(-Infinity), 15);

  const route = evaluateRoute([observed("a", "First", 20)]);
  const wide = evaluateDelayBudget(route, 500);
  assert.equal(wide.budgetMinutes, 60);
  assert.equal(wide.kind, "holds");
  const fallback = evaluateDelayBudget(route, Number.NaN);
  assert.equal(fallback.budgetMinutes, 15);
  assert.equal(fallback.kind, "breaks");
  if (fallback.kind !== "breaks") return;
  assert.equal(fallback.overageMinutes, 5);
});

test("an empty route holds without inventing a stop", () => {
  const verdict = evaluateDelayBudget([], 10);
  assert.equal(verdict.kind, "holds");
  assert.equal(verdict.budgetMinutes, 10);
});

const component = readFileSync(
  fileURLToPath(
    new URL("../src/components/portfolio/RenfeMeasurement.tsx", import.meta.url),
  ),
  "utf8",
);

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
  budgetMinutes?: number;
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
    onBudget?: (minutes: number) => void;
    delayBudget?: typeof delayBudgetModule | null;
    onStopObserved?: (index: number, value: string) => void;
    onStopSource?: (index: number, source: ObservationSource) => void;
    onRouteFrom?: (stopId: string) => void;
    onRouteTo?: (stopId: string) => void;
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
    new URL(
      `./.renfe-delay-budget-${process.pid}-${moduleCounter}.mjs`,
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
        onBudget?: (minutes: number) => void;
        delayBudget?: typeof delayBudgetModule | null;
        onStopObserved?: (index: number, value: string) => void;
        onStopSource?: (index: number, source: ObservationSource) => void;
        onRouteFrom?: (stopId: string) => void;
        onRouteTo?: (stopId: string) => void;
        onReset: () => void;
      }) => unknown;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: Awaited<ReturnType<typeof loadComponent>>["RenfeMeasurementView"],
  state: MeasurementState,
  delayBudget: typeof delayBudgetModule | null = delayBudgetModule,
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state,
      hydrated: true,
      onScheduled: () => {},
      onObserved: () => {},
      onNextDay: () => {},
      onSource: () => {},
      onBudget: () => {},
      delayBudget,
      onStopObserved: () => {},
      onStopSource: () => {},
      onRouteFrom: () => {},
      onRouteTo: () => {},
      onReset: () => {},
    }),
  );
}

const ROUTE_STATE: MeasurementState = {
  scheduled: "08:00",
  observed: "08:12",
  nextDay: false,
  source: "available",
  stops: [
    { observed: "", source: "available" },
    { observed: "", source: "available" },
  ],
};

test("the route result offers a labelled range budget control beside the verdict", async () => {
  const { RenfeMeasurementView } = await loadComponent();
  const markup = renderView(RenfeMeasurementView, ROUTE_STATE);
  assert.match(markup, /<label[^>]*for="renfe-delay-budget"[^>]*>\s*Delay budget/);
  assert.match(markup, /<input[^>]*id="renfe-delay-budget"[^>]*type="range"/);
  assert.match(
    markup,
    new RegExp(
      `<input[^>]*min="${MIN_DELAY_BUDGET_MINUTES}"[^>]*max="${MAX_DELAY_BUDGET_MINUTES}"[^>]*step="1"`,
    ),
  );
  assert.match(markup, new RegExp(`>${DEFAULT_DELAY_BUDGET_MINUTES} min<`));
  assert.match(markup, /aria-live="polite"/);
});

test("the component consumes the pure budget module instead of mirroring its rule", () => {
  assert.match(component, /import\("@\/lib\/renfe-delay-budget"\)/);
  assert.match(component, /delayBudget\.evaluateDelayBudget\(route, requestedBudget\)/);
  assert.doesNotMatch(component, /budgetVerdictFor|clampBudgetMinutes/);
  assert.doesNotMatch(component, /#renfe-delay-budget/);
});

test("before the budget module resolves the slider renders with an empty verdict line", async () => {
  const { RenfeMeasurementView } = await loadComponent();
  const markup = renderView(RenfeMeasurementView, ROUTE_STATE, null);
  assert.match(markup, /<input[^>]*id="renfe-delay-budget"[^>]*type="range"/);
  assert.match(markup, />15 min</);
  assert.doesNotMatch(markup, /route holds|cannot be judged|over budget/);
});

test("the rendered budget verdict names the breaking stop or the unknown gap", async () => {
  const { RenfeMeasurementView } = await loadComponent();
  const unknownGap = renderView(RenfeMeasurementView, ROUTE_STATE);
  assert.match(unknownGap, /15-minute budget cannot be judged at Second stop/);

  const breaking = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    budgetMinutes: 10,
  });
  assert.match(breaking, /First over budget at First stop/);
  assert.match(breaking, /12 minutes/);
  assert.match(breaking, /10-minute budget/);
  assert.match(breaking, /2 minutes over/);
  assert.doesNotMatch(breaking, /cannot be judged/);
});

test("the rendered verdict matches the pure module for the same route and budget", async () => {
  const { RenfeMeasurementView } = await loadComponent();
  const inputs: readonly RouteStopInput[] = [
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
      observedTime: null,
    }),
    stop({
      stopId: "stop-3",
      name: "Third stop",
      scheduledTime: "08:40",
      observedTime: null,
    }),
  ];
  const route = evaluateRoute(inputs);
  for (const budget of [5, 10, 15, 60]) {
    const expected = evaluateDelayBudget(route, budget);
    const markup = renderView(RenfeMeasurementView, {
      ...ROUTE_STATE,
      budgetMinutes: budget,
    });
    assert.ok(
      markup.includes(expected.statement),
      `budget ${budget} should render "${expected.statement}"`,
    );
    assert.ok(markup.includes(`${expected.budgetMinutes} min`));
  }
});

test("the budget control adds no buttons, list items or status regions", async () => {
  const { RenfeMeasurementView } = await loadComponent();
  const markup = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    budgetMinutes: 10,
  });
  assert.equal(markup.match(/<button/g)?.length, 7);
  assert.equal(markup.match(/<li[ >]/g)?.length, 3);
  assert.equal(markup.match(/role="status"/g)?.length, 2);
});
