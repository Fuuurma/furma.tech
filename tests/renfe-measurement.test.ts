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
  evaluateArrival,
  type ArrivalEvaluation,
  type ArrivalInput,
} from "../src/lib/renfe-measurement.ts";

const read = (relative: string): string =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

async function renderRenfeMeasurement(): Promise<string> {
  const source = read("../src/components/portfolio/RenfeMeasurement.tsx").replace(
    /from\s+"@\/lib\/renfe-measurement"/,
    'from "../src/lib/renfe-measurement.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "RenfeMeasurement.tsx",
  }).outputText;
  const generated = fileURLToPath(
    new URL(`./.renfe-measurement-${process.pid}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    const mod = (await import(pathToFileURL(generated).href)) as {
      RenfeMeasurement: () => React.ReactNode;
    };
    return renderToStaticMarkup(createElement(mod.RenfeMeasurement));
  } finally {
    rmSync(generated, { force: true });
  }
}

const check = (
  overrides: Partial<ArrivalInput> = {},
): ArrivalEvaluation =>
  evaluateArrival({
    scheduled: "",
    observed: "",
    nextDayArrival: false,
    source: "available",
    ...overrides,
  });

test("equal scheduled and observed times read as on time", () => {
  const result = check({ scheduled: "08:15", observed: "08:15" });
  assert.equal(result.kind, "measured");
  if (result.kind !== "measured") return;
  assert.equal(result.minutes, 0);
  assert.equal(result.direction, "on-time");
  assert.equal(result.delay, "on time");
  assert.match(result.sentence, /Scheduled 08:15, observed 08:15/);
  assert.match(result.sentence, /on time/);
});

test("a later observed arrival reads late in minutes", () => {
  const result = check({ scheduled: "08:15", observed: "08:21" });
  assert.equal(result.kind, "measured");
  if (result.kind !== "measured") return;
  assert.equal(result.minutes, 6);
  assert.equal(result.direction, "late");
  assert.equal(result.delay, "6 minutes late");
  assert.match(result.sentence, /6 minutes late/);
});

test("an earlier observed arrival reads early in minutes", () => {
  const result = check({ scheduled: "08:15", observed: "08:09" });
  assert.equal(result.kind, "measured");
  if (result.kind !== "measured") return;
  assert.equal(result.minutes, -6);
  assert.equal(result.direction, "early");
  assert.equal(result.delay, "6 minutes early");
  assert.match(result.sentence, /6 minutes early/);
});

test("a delay past the hour reads in hours and minutes", () => {
  const result = check({ scheduled: "08:15", observed: "10:20" });
  assert.equal(result.kind, "measured");
  if (result.kind !== "measured") return;
  assert.equal(result.minutes, 125);
  assert.equal(result.direction, "late");
  assert.equal(result.delay, "2 hours 5 minutes late");
});

test("23:58 to 00:04 without rollover reads as early across the clock", () => {
  const result = check({ scheduled: "23:58", observed: "00:04" });
  assert.equal(result.kind, "measured");
  if (result.kind !== "measured") return;
  assert.equal(result.minutes, -1434);
  assert.equal(result.direction, "early");
  assert.equal(result.delay, "23 hours 54 minutes early");
  assert.match(result.sentence, /Scheduled 23:58, observed 00:04/);
});

test("the explicit next-day choice makes 23:58 to 00:04 six minutes late", () => {
  const result = check({
    scheduled: "23:58",
    observed: "00:04",
    nextDayArrival: true,
  });
  assert.equal(result.kind, "measured");
  if (result.kind !== "measured") return;
  assert.equal(result.minutes, 6);
  assert.equal(result.direction, "late");
  assert.equal(result.delay, "6 minutes late");
  assert.match(result.sentence, /next day/);
});

test("blank times never yield a number", () => {
  for (const pair of [
    { scheduled: "", observed: "08:15" },
    { scheduled: "08:15", observed: "" },
    { scheduled: "", observed: "" },
    { scheduled: "   ", observed: "08:15" },
  ]) {
    const result = check(pair);
    assert.equal(result.kind, "unknown", JSON.stringify(pair));
    assert.equal("minutes" in result, false, JSON.stringify(pair));
    assert.equal("delay" in result, false, JSON.stringify(pair));
    assert.equal(result.reason, "times-incomplete");
    assert.match(result.sentence, /delay is unknown/);
  }
});

test("malformed times never yield a number", () => {
  for (const pair of [
    { scheduled: "8:15", observed: "08:15" },
    { scheduled: "25:00", observed: "08:15" },
    { scheduled: "08:60", observed: "08:15" },
    { scheduled: "noon", observed: "08:15" },
    { scheduled: "08:15:30", observed: "08:15" },
    { scheduled: "08-15", observed: "08:15" },
  ]) {
    const result = check(pair);
    assert.equal(result.kind, "unknown", JSON.stringify(pair));
    assert.equal("minutes" in result, false, JSON.stringify(pair));
    assert.equal(result.reason, "times-unreadable");
    assert.match(result.sentence, /delay is unknown/);
  }
});

test("a missing feed replaces a valid calculation with its reason", () => {
  const result = check({
    scheduled: "08:15",
    observed: "08:21",
    source: "missing",
  });
  assert.equal(result.kind, "unknown");
  assert.equal("minutes" in result, false);
  assert.equal("delay" in result, false);
  assert.equal(result.reason, "feed-missing");
  assert.match(result.sentence, /Scheduled 08:15, observed 08:21/);
  assert.match(result.sentence, /delay is unknown/);
  assert.match(result.sentence, /missing/);
  assert.doesNotMatch(result.sentence, /\b(?:late|early|on time)\b/);
  assert.doesNotMatch(result.sentence, /\d+\s*(?:minutes?|hours?)/);
});

test("an unhealthy feed replaces a valid calculation with its reason", () => {
  const result = check({
    scheduled: "08:15",
    observed: "08:21",
    source: "unhealthy",
  });
  assert.equal(result.kind, "unknown");
  assert.equal("minutes" in result, false);
  assert.equal(result.reason, "feed-unhealthy");
  assert.match(result.sentence, /unhealthy/);
  assert.doesNotMatch(result.sentence, /\b(?:late|early|on time)\b/);
  assert.doesNotMatch(result.sentence, /\d+\s*(?:minutes?|hours?)/);
});

test("the feed state wins over blank times", () => {
  const result = check({ source: "missing" });
  assert.equal(result.kind, "unknown");
  assert.equal(result.reason, "feed-missing");
});

test("restoring the feed restores the measurement from the same inputs", () => {
  const inputs = { scheduled: "08:15", observed: "08:21" };
  const measured = check({ ...inputs });
  const missing = check({ ...inputs, source: "missing" });
  const unhealthy = check({ ...inputs, source: "unhealthy" });
  const restored = check({ ...inputs });
  assert.equal(measured.kind, "measured");
  assert.equal(missing.kind, "unknown");
  assert.equal(unhealthy.kind, "unknown");
  assert.equal(restored.kind, "measured");
  if (measured.kind === "measured" && restored.kind === "measured") {
    assert.equal(restored.minutes, measured.minutes);
    assert.equal(restored.direction, measured.direction);
    assert.equal(restored.sentence, measured.sentence);
  }
});

test("the measurement never reads a clock, a timezone or the network", () => {
  const lib = read("../src/lib/renfe-measurement.ts");
  assert.match(lib, /export function evaluateArrival\(/);
  assert.doesNotMatch(lib, /\bDate\b|Date\.now|new Date|toISOString/);
  assert.doesNotMatch(lib, /fetch\(|localStorage|sessionStorage|XMLHttpRequest/);
  assert.doesNotMatch(lib, /Math\.random/);
});

test("the case page mounts the demonstration and keeps its promises", () => {
  const page = read("../src/app/portfolio/putarenfe/page.tsx");
  assert.match(
    page,
    /import \{ RenfeMeasurement \} from "@\/components\/portfolio\/RenfeMeasurement";/,
  );
  assert.equal(page.match(/<RenfeMeasurement \/>/g)?.length, 1);
  assert.doesNotMatch(page, /ProjectFeatures/);
  assert.doesNotMatch(page, /const features = \[/);
  assert.match(page, /label="Method"/);
  assert.match(page, /Adif/);
  assert.match(page, /planned/i);
  assert.match(page, /projectId="putarenfe"/);
  assert.match(page, /label: "In Development", variant: "soon"/);
  assert.match(page, /operator's own open-data feeds/);
  assert.match(page, /primaryHref="\/#contact\?interest=putarenfe"/);
  assert.match(page, /secondaryHref="\/portfolio"/);
  assert.match(page, /label="State"/);
  assert.match(page, /title="In development"/);
});

test("metadata, open graph and hero all say the dashboard is in development", () => {
  const page = read("../src/app/portfolio/putarenfe/page.tsx");
  const metadata = page.slice(
    page.indexOf("export const metadata"),
    page.indexOf("};", page.indexOf("export const metadata")),
  );
  assert.match(metadata, /in development/i);
  assert.match(metadata, /operator's own open-data feeds/);
  const og = metadata.slice(metadata.indexOf("openGraph"));
  assert.match(og, /in development/i);
  const hero = page.slice(page.indexOf("<ProjectHero"));
  assert.match(hero.slice(0, hero.indexOf("/>") + 2), /in development/i);
  assert.match(hero.slice(0, hero.indexOf("/>") + 2), /operator's own open-data feeds/);
});

test("the component wires the production evaluation into labelled controls", () => {
  const component = read("../src/components/portfolio/RenfeMeasurement.tsx");
  assert.match(component, /"use client"/);
  assert.match(component, /from "@\/lib\/renfe-measurement"/);
  assert.match(component, /evaluateArrival\(/);
  assert.match(component, /useState/);
  assert.equal(component.match(/type="time"/g)?.length, 2);
  assert.equal(component.match(/step=\{60\}/g)?.length, 2);
  assert.match(component, /htmlFor="renfe-scheduled"/);
  assert.match(component, /htmlFor="renfe-observed"/);
  assert.match(component, /Scheduled arrival/);
  assert.match(component, /Observed arrival/);
  assert.match(component, /type="radio"/);
  assert.match(component, /name="renfe-observation"/);
  assert.match(component, /FEED_STATES/);
  assert.equal(component.match(/type="checkbox"/g)?.length, 1);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.equal(component.match(/role="status"/g)?.length, 1);
  assert.match(component, /Reset the example/);
  assert.match(component, /disabled=\{!observing\}/);
  assert.doesNotMatch(
    component,
    /localStorage|sessionStorage|fetch\(|sendBeacon|document\.cookie/,
  );
});

test("the exercise is labelled local and illustrative before the inputs", () => {
  const component = read("../src/components/portfolio/RenfeMeasurement.tsx");
  const labelAt = component.search(/Local example|local example/);
  const firstInput = component.indexOf('type="time"');
  assert.ok(labelAt !== -1, "no local-example label");
  assert.ok(labelAt < firstInput, "the label must precede the inputs");
  assert.match(component, /[Ii]llustrative/);
  assert.match(component, /memory/);
  assert.match(component, /timezone/i);
  assert.match(component, /next day/i);
});

test("server render keeps the disclosure, empty controls and one polite result", async () => {
  const markup = await renderRenfeMeasurement();
  assert.match(markup, /Local example/);
  assert.match(markup, /Illustrative/);
  assert.match(markup, /Scheduled arrival/);
  assert.match(markup, /Observed arrival/);
  assert.equal(markup.match(/type="time"/g)?.length, 2);
  assert.equal(markup.match(/step="60"/g)?.length, 2);
  assert.equal(markup.match(/type="radio"/g)?.length, 3);
  assert.equal(markup.match(/type="checkbox"/g)?.length, 1);
  assert.equal(markup.match(/role="status"/g)?.length, 1);
  assert.match(markup, /aria-live="polite"/);
  assert.match(markup, /delay is unknown/);
  assert.match(markup, /Reset the example/);
  assert.match(markup, /The observed arrival is on the next day/);
  assert.match(markup, /Observation feed/);
  assert.match(markup, /Missing/);
  assert.match(markup, /Unhealthy/);
});
