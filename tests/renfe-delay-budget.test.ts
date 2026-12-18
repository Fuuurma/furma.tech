import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  evaluateArrival,
  evaluateRoute,
  type RouteStopEvaluation,
  type RouteStopInput,
} from "../src/lib/renfe-measurement.ts";
import {
  DEFAULT_DELAY_BUDGET_MINUTES,
  delayBudgetStatement,
  evaluateDelayBudget,
  normalizeDelayBudget,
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

const OBSERVED_12_CHAIN: readonly RouteStopInput[] = [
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

const LATE_12_CHAIN: readonly RouteStopInput[] = [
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

function evaluation(
  stopId: string,
  name: string,
  propagatedDelayMinutes: number | null,
  basis: RouteStopEvaluation["basis"] = "observed",
): RouteStopEvaluation {
  return {
    stopId,
    name,
    arrival: evaluateArrival("08:00", "08:12", false, "available"),
    basis,
    propagatedDelayMinutes,
    statement: "test evaluation",
  };
}

test("the route holds when every stop is within the budget, including exactly at it", () => {
  const route = evaluateRoute(OBSERVED_12_CHAIN);
  const result = evaluateDelayBudget(route, 12);
  assert.deepEqual(result, { verdict: "holds", budgetMinutes: 12 });
  assert.match(delayBudgetStatement(result), /12-minute delay budget/);
  assert.match(delayBudgetStatement(result), /route holds/);
});

test("the verdict breaks at the first stop over budget with its delay and overage", () => {
  const route = evaluateRoute(OBSERVED_12_CHAIN);
  const result = evaluateDelayBudget(route, 10);
  assert.deepEqual(result, {
    verdict: "broken",
    budgetMinutes: 10,
    stopId: "stop-1",
    stopName: "First stop",
    delayMinutes: 12,
    overageMinutes: 2,
  });
  const statement = delayBudgetStatement(result);
  assert.match(statement, /10-minute delay budget/);
  assert.match(statement, /breaks at First stop/);
  assert.match(statement, /12 minutes of delay is 2 minutes over budget/);
});

test("only the first over-budget stop breaks the route, never a later one first", () => {
  const route = [
    evaluation("stop-1", "First stop", 4),
    evaluation("stop-2", "Second stop", 20),
    evaluation("stop-3", "Third stop", 30),
  ];
  const result = evaluateDelayBudget(route, 15);
  assert.equal(result.verdict, "broken");
  if (result.verdict === "broken") {
    assert.equal(result.stopId, "stop-2");
    assert.equal(result.stopName, "Second stop");
    assert.equal(result.delayMinutes, 20);
    assert.equal(result.overageMinutes, 5);
  }
});

test("a missing or unknown observation yields an unknown verdict, never a pass", () => {
  const route = evaluateRoute([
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
  ]);
  assert.equal(route[0].basis, "unknown");
  const result = evaluateDelayBudget(route, 60);
  assert.deepEqual(result, {
    verdict: "unknown",
    budgetMinutes: 60,
    stopId: "stop-1",
    stopName: "First stop",
  });
  assert.match(
    delayBudgetStatement(result),
    /budget cannot be judged at First stop/,
  );
  assert.match(delayBudgetStatement(result), /delay there is unknown/);
});

test("the first failing stop in chain order decides between unknown and broken", () => {
  const unknownFirst = [
    evaluation("stop-1", "First stop", null, "unknown"),
    evaluation("stop-2", "Second stop", 45),
  ];
  const unknownResult = evaluateDelayBudget(unknownFirst, 10);
  assert.equal(unknownResult.verdict, "unknown");
  if (unknownResult.verdict === "unknown") {
    assert.equal(unknownResult.stopId, "stop-1");
  }

  const brokenFirst = [
    evaluation("stop-1", "First stop", 45),
    evaluation("stop-2", "Second stop", null, "unknown"),
  ];
  const brokenResult = evaluateDelayBudget(brokenFirst, 10);
  assert.equal(brokenResult.verdict, "broken");
  if (brokenResult.verdict === "broken") {
    assert.equal(brokenResult.stopId, "stop-1");
    assert.equal(brokenResult.overageMinutes, 35);
  }
});

test("a carried stop is judged on the delay carried from the previous stop", () => {
  const route = evaluateRoute(LATE_12_CHAIN);
  assert.equal(route[1].basis, "carried");
  assert.equal(route[1].propagatedDelayMinutes, 12);
  const result = evaluateDelayBudget(route.slice(1), 10);
  assert.equal(result.verdict, "broken");
  if (result.verdict === "broken") {
    assert.equal(result.stopId, "stop-2");
    assert.equal(result.delayMinutes, 12);
  }
});

test("budget 0 holds only at zero delay and breaks on a single late minute", () => {
  assert.deepEqual(evaluateDelayBudget([evaluation("s", "Stop", 0)], 0), {
    verdict: "holds",
    budgetMinutes: 0,
  });
  const broken = evaluateDelayBudget([evaluation("s", "Stop", 1)], 0);
  assert.equal(broken.verdict, "broken");
  if (broken.verdict === "broken") {
    assert.equal(broken.delayMinutes, 1);
    assert.equal(broken.overageMinutes, 1);
  }
});

test("budget 60 holds at 60 minutes of delay and breaks at 61", () => {
  assert.equal(
    evaluateDelayBudget([evaluation("s", "Stop", 60)], 60).verdict,
    "holds",
  );
  const broken = evaluateDelayBudget([evaluation("s", "Stop", 61)], 60);
  assert.equal(broken.verdict, "broken");
  if (broken.verdict === "broken") {
    assert.equal(broken.overageMinutes, 1);
  }
});

test("early arrivals are within every budget, including zero", () => {
  const route = [
    evaluation("stop-1", "First stop", -13),
    evaluation("stop-2", "Second stop", -13, "carried"),
  ];
  assert.deepEqual(evaluateDelayBudget(route, 0), {
    verdict: "holds",
    budgetMinutes: 0,
  });
});

test("an empty route holds vacuously within the budget", () => {
  assert.deepEqual(evaluateDelayBudget([], 5), {
    verdict: "holds",
    budgetMinutes: 5,
  });
});

test("the budget is clamped to 0..60 integer minutes", () => {
  assert.equal(normalizeDelayBudget(-5), 0);
  assert.equal(normalizeDelayBudget(90), 60);
  assert.equal(normalizeDelayBudget(12.6), 13);
  assert.equal(normalizeDelayBudget(12.4), 12);
  assert.equal(normalizeDelayBudget(0), 0);
  assert.equal(normalizeDelayBudget(60), 60);
  assert.equal(evaluateDelayBudget([], -5).budgetMinutes, 0);
  assert.equal(evaluateDelayBudget([], 90).budgetMinutes, 60);
});

test("a non-finite budget falls back to the documented default of 15 minutes", () => {
  assert.equal(DEFAULT_DELAY_BUDGET_MINUTES, 15);
  for (const value of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.equal(normalizeDelayBudget(value), 15);
    assert.equal(evaluateDelayBudget([], value).budgetMinutes, 15);
  }
});

const componentSource = readFileSync(
  fileURLToPath(
    new URL("../src/components/portfolio/RenfeMeasurement.tsx", import.meta.url),
  ),
  "utf8",
);

test("the component wires the budget control beside the route verdict", () => {
  assert.match(componentSource, /from "#renfe-delay-budget"/);
  assert.match(componentSource, /evaluateDelayBudget\(route/);
  assert.match(componentSource, /htmlFor="renfe-delay-budget"/);
  assert.match(componentSource, /type="range"/);
  assert.match(componentSource, /min=\{0\}/);
  assert.match(componentSource, /max=\{60\}/);
  assert.match(componentSource, /min-h-\[44px\]/);
  assert.match(componentSource, /no live feed, no service claim/);
  assert.doesNotMatch(componentSource, /localStorage|fetch\(/);
});

let moduleCounter = 0;

interface ViewState {
  scheduled: string;
  observed: string;
  nextDay: boolean;
  source: "available" | "missing" | "unhealthy";
  stops?: readonly { observed: string; source: "available" | "missing" | "unhealthy" }[];
  routeFromId?: string;
  routeToId?: string;
  budgetMinutes?: number;
}

async function loadView(): Promise<{
  RenfeMeasurementView: (props: {
    state: ViewState;
    hydrated: boolean;
    onScheduled: (value: string) => void;
    onObserved: (value: string) => void;
    onNextDay: (checked: boolean) => void;
    onSource: (source: ViewState["source"]) => void;
    onBudgetMinutes?: (value: number) => void;
    onReset: () => void;
  }) => unknown;
}> {
  const source = componentSource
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
    new URL(`./.renfe-delay-budget-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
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
  state: ViewState,
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state,
      hydrated: true,
      onScheduled: () => {},
      onObserved: () => {},
      onNextDay: () => {},
      onSource: () => {},
      onBudgetMinutes: () => {},
      onReset: () => {},
    }),
  );
}

const ROUTE_STATE: ViewState = {
  scheduled: "08:00",
  observed: "08:12",
  nextDay: false,
  source: "available",
  stops: [
    { observed: "08:32", source: "available" },
    { observed: "08:52", source: "available" },
  ],
};

test("the rendered route shows a labelled budget control and a holds verdict", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, { ...ROUTE_STATE, budgetMinutes: 15 });
  assert.match(markup, /Acceptable delay budget/);
  assert.match(markup, /<input[^>]*id="renfe-delay-budget"[^>]*type="range"/);
  assert.match(markup, /15-minute delay budget, the route holds/);
  assert.match(markup, /no live feed, no service claim/);
});

test("a tighter budget shows the breaking stop, delay and overage in the verdict", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, { ...ROUTE_STATE, budgetMinutes: 10 });
  assert.match(
    markup,
    /10-minute delay budget, the route breaks at First stop: 12 minutes of delay is 2 minutes over budget/,
  );
});

test("an unknown delay shows that the budget cannot be judged at that stop", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    budgetMinutes: 15,
    source: "missing",
  });
  assert.match(markup, /budget cannot be judged at First stop/);
  assert.doesNotMatch(markup, /route holds/);
});
