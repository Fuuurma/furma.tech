import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import type {
  OwnArrivalCopyHandoff,
  OwnArrivalCopyOutcome,
  OwnArrivalEvaluation,
  OwnArrivalInput,
} from "../src/lib/renfe-own-times.ts";
import { dayAssumption } from "../src/lib/renfe-measurement.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return {
        url: new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
        shortCircuit: true,
      };
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL !== undefined &&
      !/\.[a-zA-Z]+$/.test(specifier)
    ) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const {
  OWN_ARRIVAL_FOOTER,
  composeOwnArrivalNote,
  createOwnArrivalCopyHandoff,
  evaluateOwnArrival,
} = await import("../src/lib/renfe-own-times.ts");

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const page = read("../src/app/portfolio/putarenfe/page.tsx");
const component = read("../src/components/portfolio/RenfeOwnTimes.tsx");
const calculation = read("../src/lib/renfe-own-times.ts");

test("own times produce late, early and on-time verdicts with real deltas", () => {
  const late = evaluateOwnArrival({
    scheduled: "09:00",
    observed: "09:12",
    nextDay: false,
    source: "available",
  });
  assert.equal(late.kind, "late");
  assert.equal(late.delayMinutes, 12);
  assert.equal(late.scheduledMinutes, 540);
  assert.equal(late.observedMinutes, 552);
  assert.equal(late.reason, null);
  assert.match(late.statement, /Scheduled 09:00, observed 09:12/);
  assert.match(late.statement, /12 minutes late/);

  const early = evaluateOwnArrival({
    scheduled: "09:00",
    observed: "08:47",
    nextDay: false,
    source: "available",
  });
  assert.equal(early.kind, "early");
  assert.equal(early.delayMinutes, -13);
  assert.match(early.statement, /13 minutes early/);

  const onTime = evaluateOwnArrival({
    scheduled: "08:05",
    observed: "08:05",
    nextDay: false,
    source: "available",
  });
  assert.equal(onTime.kind, "on-time");
  assert.equal(onTime.delayMinutes, 0);
  assert.match(onTime.statement, /arrived on time/);
});

test("the next-day choice adds 1440 minutes only when asked", () => {
  const rollover = evaluateOwnArrival({
    scheduled: "23:58",
    observed: "00:04",
    nextDay: true,
    source: "available",
  });
  assert.equal(rollover.kind, "late");
  assert.equal(rollover.delayMinutes, 6);
  assert.equal(rollover.observedMinutes, 4);
  assert.equal(rollover.nextDay, true);
  assert.match(rollover.statement, /observed 00:04 \(next day\)/);
  assert.match(rollover.statement, /6 minutes late/);

  const sameDay = evaluateOwnArrival({
    scheduled: "23:58",
    observed: "00:04",
    nextDay: false,
    source: "available",
  });
  assert.equal(sameDay.kind, "early");
  assert.equal(sameDay.delayMinutes, -1434);
  assert.equal(sameDay.nextDay, false);
  assert.doesNotMatch(sameDay.statement, /next day/);
});

test("missing, unhealthy and invalid entries all yield unknown with a reason", () => {
  const missing = evaluateOwnArrival({
    scheduled: "08:00",
    observed: "08:12",
    nextDay: false,
    source: "missing",
  });
  assert.equal(missing.kind, "unknown");
  assert.equal(missing.delayMinutes, null);
  assert.equal(missing.scheduledMinutes, null);
  assert.equal(missing.observedMinutes, null);
  assert.match(missing.reason ?? "", /observation is missing/);

  const unhealthy = evaluateOwnArrival({
    scheduled: "08:00",
    observed: "08:12",
    nextDay: false,
    source: "unhealthy",
  });
  assert.equal(unhealthy.kind, "unknown");
  assert.equal(unhealthy.delayMinutes, null);
  assert.match(unhealthy.reason ?? "", /feed is unhealthy/);

  for (const bad of ["8:00", "24:00", "12:60", "abc", "", "--:--"]) {
    for (const input of [
      { scheduled: bad, observed: "08:12" },
      { scheduled: "08:00", observed: bad },
    ]) {
      const invalid = evaluateOwnArrival({
        ...input,
        nextDay: false,
        source: "available",
      });
      assert.equal(invalid.kind, "unknown", `${bad} must not guess a delay`);
      assert.equal(invalid.delayMinutes, null);
      assert.match(invalid.reason ?? "", /valid HH:MM/);
      assert.doesNotMatch(invalid.statement, /minutes (early|late)|on time/);
    }
  }
});

test("the composed note carries the statement, the day line and the honesty footer", () => {
  const evaluation = evaluateOwnArrival({
    scheduled: "09:00",
    observed: "09:12",
    nextDay: false,
    source: "available",
  });
  const note = composeOwnArrivalNote(evaluation);
  const lines = note.split("\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0], evaluation.statement);
  assert.equal(lines[1], dayAssumption(false));
  assert.equal(lines[2], OWN_ARRIVAL_FOOTER);
  assert.match(note, /arrived 12 minutes late/);
  assert.match(note, /Same-day arrival: no rollover applied/);
  assert.equal(
    OWN_ARRIVAL_FOOTER,
    "Local arithmetic only — no live feed claim, nothing saved.",
  );
  assert.doesNotMatch(
    note,
    /booking|ticket|live status|official|guarantee|Renfe (reports|shows|confirms)/i,
  );

  const overnight = evaluateOwnArrival({
    scheduled: "23:58",
    observed: "00:04",
    nextDay: true,
    source: "available",
  });
  const overnightNote = composeOwnArrivalNote(overnight);
  assert.match(overnightNote, /Next-day arrival: 24 hours added/);
  assert.ok(overnightNote.endsWith(OWN_ARRIVAL_FOOTER));
});

test("an unknown verdict still composes an honest note without a delay", () => {
  const evaluation = evaluateOwnArrival({
    scheduled: "08:00",
    observed: "08:12",
    nextDay: false,
    source: "missing",
  });
  const note = composeOwnArrivalNote(evaluation);
  assert.match(note, /observation is missing/);
  assert.match(note, /Same-day arrival/);
  assert.ok(note.endsWith(OWN_ARRIVAL_FOOTER));
  assert.doesNotMatch(note, /\d+ minutes (early|late)|on time/);
});

function controlledCopies() {
  const writes: {
    text: string;
    resolve: () => void;
    reject: (error: unknown) => void;
  }[] = [];
  const outcomes: string[] = [];
  const handoff: OwnArrivalCopyHandoff = createOwnArrivalCopyHandoff(() => ({
    writeText: (text: string) =>
      new Promise<void>((resolve, reject) => {
        writes.push({ text, resolve, reject });
      }),
  }));
  const record = (outcome: OwnArrivalCopyOutcome) => outcomes.push(outcome.kind);
  return { handoff, writes, outcomes, record };
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

test("a copy is acknowledged only when the clipboard promise resolves", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  const note = composeOwnArrivalNote(
    evaluateOwnArrival({
      scheduled: "09:00",
      observed: "09:12",
      nextDay: false,
      source: "available",
    }),
  );
  assert.equal(handoff.copy(note, record), true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].text, note);
  assert.deepEqual(outcomes, [], "copied must not be claimed before resolve");
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
});

test("a rejected clipboard reports manual fallback and frees the guard", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("first note", record), true);
  writes[0].reject(new Error("denied"));
  await flush();
  assert.deepEqual(outcomes, ["manual"]);
  assert.equal(
    handoff.copy("second note", record),
    true,
    "a settled rejection releases the guard for another attempt",
  );
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["manual", "copied"]);
  assert.equal(writes[1].text, "second note");
});

test("missing, throwing and non-promise clipboards fall back without success", async () => {
  const missing: string[] = [];
  const noClipboard = createOwnArrivalCopyHandoff(() => undefined);
  assert.equal(noClipboard.copy("note", (o) => missing.push(o.kind)), false);
  assert.deepEqual(missing, ["manual"]);

  let attempts = 0;
  const thrown: string[] = [];
  const throwing = createOwnArrivalCopyHandoff(() => ({
    writeText: () => {
      attempts += 1;
      throw new Error("blocked");
    },
  }));
  assert.equal(throwing.copy("note", (o) => thrown.push(o.kind)), false);
  assert.equal(throwing.copy("note", (o) => thrown.push(o.kind)), false);
  assert.equal(attempts, 2, "a synchronous throw releases the guard");
  assert.deepEqual(thrown, ["manual", "manual"]);
});

test("a second copy cannot overlap and invalidation silences stale outcomes", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("first", record), true);
  assert.equal(writes.length, 1);
  assert.equal(
    handoff.copy("second", record),
    false,
    "a rapid second copy must not start an overlapping write",
  );
  assert.equal(writes.length, 1);
  handoff.invalidate();
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, [], "an invalidated settlement announces nothing");
  assert.equal(handoff.copy("second", record), true);
  assert.equal(writes[1].text, "second");
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
});

const pageSource = page;
const componentSource = component;

test("the case page mounts the own-times check right after the fixed example", () => {
  assert.match(
    pageSource,
    /import \{ RenfeOwnTimes \} from "@\/components\/portfolio\/RenfeOwnTimes";/,
  );
  assert.equal(pageSource.match(/<RenfeOwnTimes \/>/g)?.length, 1);
  const measurementIndex = pageSource.indexOf("<RenfeMeasurement />");
  const ownTimesIndex = pageSource.indexOf("<RenfeOwnTimes />");
  const continuationIndex = pageSource.indexOf("<PortfolioExampleContinuation");
  assert.notEqual(measurementIndex, -1);
  assert.ok(
    measurementIndex < ownTimesIndex && ownTimesIndex < continuationIndex,
    "RenfeOwnTimes must render immediately after RenfeMeasurement",
  );
});

test("the component wires the pure evaluation, tracking and the guarded handoff", () => {
  assert.match(componentSource, /from "@\/lib\/renfe-own-times"/);
  assert.match(componentSource, /evaluateOwnArrival\(/);
  assert.match(componentSource, /composeOwnArrivalNote\(/);
  assert.match(componentSource, /createOwnArrivalCopyHandoff\(/);
  assert.match(
    componentSource,
    /trackEvent\("byo_times_checked", \{ product: "putarenfe", kind: evaluation\.kind \}\)/,
  );
  assert.match(componentSource, /type="time"/);
  assert.match(componentSource, /type="checkbox"/);
  assert.match(componentSource, /<select/);
  assert.match(componentSource, /<option value="available">/);
  assert.match(componentSource, /<option value="missing">/);
  assert.match(componentSource, /<option value="unhealthy">/);
  assert.match(componentSource, /type="submit"/);
  assert.match(componentSource, /role="status"/);
  assert.match(componentSource, /aria-live="polite"/);
  assert.match(componentSource, /useSyncExternalStore\(/);
  assert.match(componentSource, /Copy note/);
  assert.match(componentSource, /No live feed, no service claim/);
  assert.doesNotMatch(
    componentSource,
    /navigator\.clipboard|writeText|execCommand|localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|console\.|\bany\b|\bDate\b/,
    "inputs must stay local and clipboard access must go through the handoff",
  );
  assert.doesNotMatch(calculation, /localStorage|sessionStorage|indexedDB|console\.|fetch\(|sendBeacon|XMLHttpRequest/);
});

let moduleCounter = 0;

interface OwnTimesViewProps {
  state: OwnArrivalInput;
  hydrated: boolean;
  result: OwnArrivalEvaluation | null;
  copyState: "idle" | "copied" | "manual";
  onScheduled: (value: string) => void;
  onObserved: (value: string) => void;
  onNextDay: (checked: boolean) => void;
  onSource: (source: OwnArrivalInput["source"]) => void;
  onSubmit: () => void;
  onCopyNote: () => void;
}

async function loadComponent(): Promise<{
  RenfeOwnTimes: () => React.ReactNode;
  RenfeOwnTimesView: (props: OwnTimesViewProps) => React.ReactNode;
}> {
  const source = component;
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "RenfeOwnTimes.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.renfe-own-times-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      RenfeOwnTimes: () => React.ReactNode;
      RenfeOwnTimesView: (props: OwnTimesViewProps) => React.ReactNode;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: (props: OwnTimesViewProps) => React.ReactNode,
  props: Partial<OwnTimesViewProps> = {},
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state: { scheduled: "", observed: "", nextDay: false, source: "available" },
      hydrated: true,
      result: null,
      copyState: "idle",
      onScheduled: () => {},
      onObserved: () => {},
      onNextDay: () => {},
      onSource: () => {},
      onSubmit: () => {},
      onCopyNote: () => {},
      ...props,
    }),
  );
}

test("the server render offers the explanation and no inert controls", async () => {
  const { RenfeOwnTimes } = await loadComponent();
  const markup = renderToStaticMarkup(createElement(RenfeOwnTimes));
  assert.match(markup, /Check your own arrival/);
  assert.match(markup, /No live feed, no service claim, nothing stored or sent/);
  assert.doesNotMatch(markup, /<input|<button|<select|<textarea|<form/);
});

test("the populated view shows labelled inputs, the select and a submit", async () => {
  const { RenfeOwnTimesView } = await loadComponent();
  const markup = renderView(RenfeOwnTimesView, {
    state: {
      scheduled: "09:00",
      observed: "09:12",
      nextDay: false,
      source: "available",
    },
    result: evaluateOwnArrival({
      scheduled: "09:00",
      observed: "09:12",
      nextDay: false,
      source: "available",
    }),
  });
  assert.match(markup, /<form/);
  assert.match(markup, /type="submit"/);
  assert.match(componentSource, /htmlFor="renfe-own-scheduled"/);
  assert.match(componentSource, /htmlFor="renfe-own-observed"/);
  assert.match(componentSource, /htmlFor="renfe-own-next-day"/);
  assert.match(componentSource, /htmlFor="renfe-own-source"/);
  assert.match(markup, /for="renfe-own-scheduled"/);
  assert.match(markup, /for="renfe-own-observed"/);
  assert.match(markup, /for="renfe-own-next-day"/);
  assert.match(markup, /for="renfe-own-source"/);
  assert.match(markup, /<select[^>]*id="renfe-own-source"/);
  assert.match(markup, /value="09:00"/);
  assert.match(markup, /value="09:12"/);
  assert.match(markup, /Scheduled 09:00, observed 09:12/);
  assert.match(markup, /arrived 12 minutes late/);
  assert.match(markup, /Same-day arrival: no rollover applied/);
  assert.match(markup, /Local arithmetic only — no live feed claim, nothing saved\./);
  assert.match(markup, /Copy note/);
  assert.doesNotMatch(markup, /<textarea/);
  assert.doesNotMatch(markup, /Note copied\.|Copy failed/);
});

test("before the first submit no verdict is rendered", async () => {
  const { RenfeOwnTimesView } = await loadComponent();
  const markup = renderView(RenfeOwnTimesView, {
    state: {
      scheduled: "09:00",
      observed: "09:12",
      nextDay: false,
      source: "available",
    },
  });
  assert.doesNotMatch(markup, /arrived|unknown because|Copy note|Same-day arrival/);
});

test("an unavailable observation renders the honest unknown and disables the observed controls", async () => {
  const { RenfeOwnTimesView } = await loadComponent();
  const markup = renderView(RenfeOwnTimesView, {
    state: {
      scheduled: "09:00",
      observed: "09:12",
      nextDay: true,
      source: "missing",
    },
    result: evaluateOwnArrival({
      scheduled: "09:00",
      observed: "09:12",
      nextDay: true,
      source: "missing",
    }),
  });
  assert.match(markup, /The observation is missing/);
  assert.doesNotMatch(markup, /minutes (early|late)|on time/);
  assert.match(markup, /Next-day arrival: 24 hours added/);
  assert.equal(markup.match(/disabled=""/g)?.length, 2);
});

test("the manual fallback exposes the composed note for selection", async () => {
  const { RenfeOwnTimesView } = await loadComponent();
  const result = evaluateOwnArrival({
    scheduled: "09:00",
    observed: "09:12",
    nextDay: false,
    source: "available",
  });
  const note = composeOwnArrivalNote(result);
  const manual = renderView(RenfeOwnTimesView, {
    state: {
      scheduled: "09:00",
      observed: "09:12",
      nextDay: false,
      source: "available",
    },
    result,
    copyState: "manual",
  });
  assert.match(manual, /<textarea/);
  assert.match(manual, /Copy failed/);
  assert.match(manual, /readOnly/);
  assert.ok(manual.includes(note.split("\n")[0]));

  const copied = renderView(RenfeOwnTimesView, {
    state: {
      scheduled: "09:00",
      observed: "09:12",
      nextDay: false,
      source: "available",
    },
    result,
    copyState: "copied",
  });
  assert.match(copied, /Note copied\./);
  assert.doesNotMatch(copied, /<textarea/);
});
