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

const { decodeEvaluationRoom } = await import("../src/lib/evaluation-room.ts");
const { buildRenfeEvaluationRoomHref } = await import(
  "../src/lib/renfe-route-brief.ts"
);

const component = readFileSync(
  fileURLToPath(
    new URL("../src/components/portfolio/RenfeMeasurement.tsx", import.meta.url),
  ),
  "utf8",
);

test("the room href decodes to the chosen route, the putarenfe room and neutral fields", () => {
  const href = buildRenfeEvaluationRoomHref("stop-2", "stop-3", 20);
  assert.ok(href);
  assert.match(href, /^\/portfolio#evaluation-room=[A-Za-z0-9_-]+$/);
  const room = decodeEvaluationRoom(href);
  assert.ok(room);
  assert.deepEqual(room.renfe, {
    from: "stop-2",
    to: "stop-3",
    budgetMinutes: 20,
  });
  assert.deepEqual(room.productIds, ["putarenfe"]);
  assert.equal(room.need, "");
  assert.deepEqual(room.pond, { title: "", day: "today" });
  assert.deepEqual(room.qart, { label: "", version: 1 });
  assert.equal(room.gambitNote, "");
});

test("the room href clamps the budget like the shared delay-budget rule", () => {
  const cases: readonly (readonly [number, number])[] = [
    [90, 60],
    [-5, 0],
    [Number.NaN, 15],
    [Number.POSITIVE_INFINITY, 15],
    [12.6, 13],
    [0, 0],
    [60, 60],
  ];
  for (const [budget, expected] of cases) {
    const href = buildRenfeEvaluationRoomHref("stop-1", "stop-2", budget);
    assert.ok(href, String(budget));
    assert.equal(
      decodeEvaluationRoom(href)?.renfe.budgetMinutes,
      expected,
      `budget ${budget} should clamp to ${expected}`,
    );
  }
});

test("the room href is null for blank or identical stop ids", () => {
  assert.equal(buildRenfeEvaluationRoomHref("", "stop-3", 15), null);
  assert.equal(buildRenfeEvaluationRoomHref("stop-1", "", 15), null);
  assert.equal(buildRenfeEvaluationRoomHref("   ", "stop-3", 15), null);
  assert.equal(buildRenfeEvaluationRoomHref("stop-1", "stop-1", 15), null);
  assert.equal(buildRenfeEvaluationRoomHref("stop-2", "stop-2", 30), null);
});

test("the view computes the link from the effective ids and shown budget without new import specifiers", () => {
  assert.match(
    component,
    /buildRenfeEvaluationRoomHref\(\s*effectiveFromId,\s*effectiveToId,\s*shownBudgetMinutes,?\s*\)/,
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

function roomHrefFrom(markup: string): string {
  const href = /<a[^>]+href="([^"]+)"/.exec(markup)?.[1];
  assert.ok(href, "expected an evaluation-room anchor in the route result");
  return href;
}

test("the hydrated route result links the effective sub-route and clamped budget", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    routeFromId: "stop-2",
    routeToId: "stop-3",
    budgetMinutes: 90,
  });
  const room = decodeEvaluationRoom(roomHrefFrom(markup));
  assert.ok(room);
  assert.deepEqual(room.renfe, {
    from: "stop-2",
    to: "stop-3",
    budgetMinutes: 60,
  });
  assert.deepEqual(room.productIds, ["putarenfe"]);
  assert.match(markup, /stores nothing server-side/);
});

test("a rejected route request still links the effective full route", async () => {
  const { RenfeMeasurementView } = await loadView();
  const markup = renderView(RenfeMeasurementView, {
    ...ROUTE_STATE,
    routeFromId: "stop-3",
    routeToId: "stop-1",
  });
  const room = decodeEvaluationRoom(roomHrefFrom(markup));
  assert.ok(room);
  assert.deepEqual(room.renfe, {
    from: "stop-1",
    to: "stop-3",
    budgetMinutes: 15,
  });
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
