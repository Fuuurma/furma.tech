import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import type { ObservationSource } from "../src/lib/renfe-measurement.ts";
import * as delayBudgetModule from "../src/lib/renfe-delay-budget.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});


const component = readFileSync(
  fileURLToPath(
    new URL("../src/components/portfolio/RenfeMeasurement.tsx", import.meta.url),
  ),
  "utf8",
);

test("the room href decodes to the chosen route, the putarenfe room and neutral fields", () => {
  const lib = readFileSync(fileURLToPath(new URL("../src/lib/renfe-route-brief.ts", import.meta.url)), "utf8");
  assert.doesNotMatch(lib, /buildRenfeEvaluationRoomHref/);
  assert.doesNotMatch(lib, /evaluation-room/);
  assert.match(lib, /export function buildRenfeRouteBrief/);
});

test("the room href clamps the budget like the shared delay-budget rule", () => {
  const lib = readFileSync(fileURLToPath(new URL("../src/lib/renfe-route-brief.ts", import.meta.url)), "utf8");
  assert.doesNotMatch(lib, /buildRenfeEvaluationRoomHref/);
  assert.doesNotMatch(lib, /EVALUATION_ROOM/);
  assert.doesNotMatch(lib, /roomBudgetMinutes/);
});

test("the room href is null for blank or identical stop ids", () => {
  const lib = readFileSync(fileURLToPath(new URL("../src/lib/renfe-route-brief.ts", import.meta.url)), "utf8");
  assert.doesNotMatch(lib, /buildRenfeEvaluationRoomHref/);
  assert.match(lib, /export function buildRenfeRouteBrief/);
});

test("the view keeps the route brief without the evaluation-room door or new import specifiers", () => {
  assert.match(component, /buildRenfeRouteBrief\(/);
  assert.doesNotMatch(component, /buildRenfeEvaluationRoomHref/);
  assert.doesNotMatch(component, /Open the evaluation room/);
  assert.doesNotMatch(component, /evaluationHref/);
  assert.doesNotMatch(
    component,
    /The room opens on \/portfolio and stores nothing server-side\./,
  );
  const specifiers = [
    ...new Set(
      [...component.matchAll(/from "([^"]+)"/g)].map((match) => match[1]),
    ),
  ].sort();
  assert.deepEqual(specifiers, [
    "@/lib/renfe-measurement",
    "@/lib/renfe-route-brief",
    "@/lib/track-event",
    "react",
  ]);
  const dynamicSpecifiers = [
    ...new Set(
      [...component.matchAll(/import\("([^"]+)"\)/g)].map((match) => match[1]),
    ),
  ];
  assert.deepEqual(dynamicSpecifiers, ["@/lib/renfe-delay-budget"]);
});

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
  routeFromId?: string;
  routeToId?: string;
  budgetMinutes?: number;
}

interface ViewProps {
  state: MeasurementState;
  hydrated: boolean;
  onScheduled: (value: string) => void;
  onObserved: (value: string) => void;
  onNextDay: (checked: boolean) => void;
  onSource: (source: ObservationSource) => void;
  onRouteFrom?: (stopId: string) => void;
  onRouteTo?: (stopId: string) => void;
  onBudget?: (minutes: number) => void;
  delayBudget?: typeof delayBudgetModule | null;
  onStopObserved?: (index: number, value: string) => void;
  onStopSource?: (index: number, source: ObservationSource) => void;
  onReset: () => void;
}

let moduleCounter = 0;

async function loadView(): Promise<{
  RenfeMeasurementView: (props: ViewProps) => unknown;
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
    new URL(`./.renfe-room-link-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      RenfeMeasurementView: (props: ViewProps) => unknown;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: Awaited<ReturnType<typeof loadView>>["RenfeMeasurementView"],
  state: MeasurementState,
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
      onBudget: () => {},
      delayBudget: delayBudgetModule,
      onStopObserved: () => {},
      onStopSource: () => {},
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

test("the rendered route result has no evaluation-room door", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    routeFromId: "stop-2",
    routeToId: "stop-3",
    budgetMinutes: 90,
  });
  assert.doesNotMatch(markup, /evaluation-room=/);
  assert.doesNotMatch(markup, /Open the evaluation room/);
  assert.doesNotMatch(markup, /stores nothing server-side/);
  assert.match(markup, /Copy route brief/);
});

test("a rejected route request renders without the evaluation-room door", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    routeFromId: "stop-3",
    routeToId: "stop-1",
  });
  assert.doesNotMatch(markup, /evaluation-room=/);
  assert.doesNotMatch(markup, /Open the evaluation room/);
});

test("the room link stays out of server markup and route-less states", async () => {
  const { RenfeMeasurementView } = await loadView();
  const server = renderView(RenfeMeasurementView, ROUTE_STATE, false);
  assert.doesNotMatch(server, /evaluation-room=/);
  assert.doesNotMatch(server, /Open the evaluation room/);
  assert.doesNotMatch(server, /stores nothing server-side/);
  const noRoute = renderView(RenfeMeasurementView, {
    scheduled: "08:00",
    observed: "08:12",
    nextDay: false,
    source: "available",
  });
  assert.doesNotMatch(noRoute, /evaluation-room=/);
  assert.doesNotMatch(noRoute, /Open the evaluation room/);
});
