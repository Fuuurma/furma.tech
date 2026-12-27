import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const rest = specifier.slice(2);
      const base = new URL(`../src/${rest}`, context.parentURL);
      const href = base.href;
      if (/\.[a-zA-Z]+$/.test(href)) {
        return { url: href, shortCircuit: true };
      }
      const ts = `${href}.ts`;
      return {
        url: existsSync(fileURLToPath(ts)) ? ts : `${href}.tsx`,
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const circuit = await import("../src/lib/showcase-circuit.ts");
const { buildShowcaseItems } = await import("../src/lib/showcase-films.ts");
const { portfolioExampleFor } = await import("../src/lib/portfolio-examples.ts");

interface CircuitStep {
  readonly id: string;
  readonly name: string;
  readonly action: string;
  readonly href: string;
}

const STEPS: readonly CircuitStep[] = circuit.SHOWCASE_CIRCUIT_STEPS;
const STEP_IDS = STEPS.map((step) => step.id);

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const componentSource = read("src/components/showcase/ShowcaseCircuit.tsx");
const doorSource = read("src/components/showcase/ShowcaseRoomDoor.tsx");
const pageSource = read("src/app/showcase/page.tsx");
const libSource = read("src/lib/showcase-circuit.ts");

test("the circuit follows HOME_PROJECTS order through the same example mapping as the showcase", () => {
  const items = buildShowcaseItems(HOME_PROJECTS, portfolioExampleFor);
  assert.equal(STEPS.length, HOME_PROJECTS.length);
  assert.equal(STEPS.length, 6);
  assert.deepEqual(STEP_IDS, HOME_PROJECTS.map((project) => project.id));
  for (const [index, step] of STEPS.entries()) {
    const project = HOME_PROJECTS[index];
    assert.ok(project);
    assert.equal(step.name, project.name);
    const example = portfolioExampleFor(project.id);
    assert.ok(example, `${project.id} must have a portfolio example`);
    assert.equal(step.action, example.action);
    assert.equal(step.href, example.href);
    assert.ok(step.href.endsWith("#example"));
    const item = items.find((entry) => entry.id === project.id);
    assert.ok(item, `no showcase item for ${project.id}`);
    assert.equal(step.href, item.tryHref ?? item.example?.href);
  }
});

test("only products with an example become steps", () => {
  assert.deepEqual(circuit.buildShowcaseCircuitSteps(HOME_PROJECTS, () => undefined), []);
  const pondOnly = circuit.buildShowcaseCircuitSteps(HOME_PROJECTS, (id: string) =>
    id === "pond" ? portfolioExampleFor("pond") : undefined,
  );
  assert.deepEqual(pondOnly.map((step: CircuitStep) => step.id), ["pond"]);
  assert.equal(pondOnly[0].href, portfolioExampleFor("pond")?.href);
});

test("normalizeCircuitProgress keeps known ids in catalogue order and collapses duplicates", () => {
  assert.deepEqual(circuit.normalizeCircuitProgress([...STEP_IDS].reverse()), STEP_IDS);
  assert.deepEqual(
    circuit.normalizeCircuitProgress(["pond", "tic-tac-toe", "pond"]),
    ["tic-tac-toe", "pond"],
  );
  assert.deepEqual(circuit.normalizeCircuitProgress([]), []);
  assert.deepEqual(
    circuit.normalizeCircuitProgress(["bogus", "aitlas", 42, null, undefined, ["pond"]]),
    [],
  );
});

test("parseCircuitProgress reads stored JSON and refuses malformed values", () => {
  assert.deepEqual(circuit.parseCircuitProgress('["pond","tic-tac-toe"]'), [
    "tic-tac-toe",
    "pond",
  ]);
  assert.deepEqual(circuit.parseCircuitProgress('["aitlas","bogus","pond","pond"]'), ["pond"]);
  assert.deepEqual(circuit.parseCircuitProgress("[]"), []);
  for (const raw of [
    "not json",
    "",
    "42",
    "null",
    '{"pond":true}',
    '["pond",42]',
    '[["pond"]]',
    "[null]",
  ]) {
    assert.deepEqual(circuit.parseCircuitProgress(raw), [], `expected [] for ${raw}`);
  }
  assert.deepEqual(circuit.parseCircuitProgress(null), []);
  assert.deepEqual(circuit.parseCircuitProgress(undefined), []);
  assert.deepEqual(circuit.parseCircuitProgress(42), []);
});

test("serializeCircuitProgress writes normalized JSON that round-trips", () => {
  assert.equal(
    circuit.serializeCircuitProgress(["pond", "tic-tac-toe", "bogus"]),
    '["tic-tac-toe","pond"]',
  );
  assert.equal(circuit.serializeCircuitProgress([]), "[]");
  assert.equal(circuit.serializeCircuitProgress(["aitlas"]), "[]");
  const stored = circuit.serializeCircuitProgress([...STEP_IDS].reverse());
  assert.deepEqual(circuit.parseCircuitProgress(stored), STEP_IDS);
});

test("completion is detected at exactly six distinct steps", () => {
  assert.equal(STEP_IDS.length, 6);
  assert.equal(circuit.isCircuitComplete([]), false);
  for (let count = 1; count < STEP_IDS.length; count++) {
    assert.equal(
      circuit.isCircuitComplete(STEP_IDS.slice(0, count)),
      false,
      `${count} steps must not complete the circuit`,
    );
  }
  assert.equal(circuit.isCircuitComplete(STEP_IDS), true);
  assert.equal(circuit.isCircuitComplete([...STEP_IDS, ...STEP_IDS]), true);
  assert.equal(circuit.isCircuitComplete([...STEP_IDS.slice(1), "bogus"]), false);
  assert.equal(circuit.isCircuitComplete(["bogus"]), false);
});

test("the next step is the first unopened one", () => {
  assert.equal(circuit.nextCircuitStepId([]), STEP_IDS[0]);
  assert.equal(
    circuit.nextCircuitStepId([STEP_IDS[0], STEP_IDS[2]]),
    STEP_IDS[1],
  );
  assert.equal(circuit.nextCircuitStepId(STEP_IDS), null);
});

test("progress lives under one namespaced storage key", () => {
  assert.equal(circuit.SHOWCASE_CIRCUIT_STORAGE_KEY, "furma-showcase-circuit");
  assert.match(circuit.SHOWCASE_CIRCUIT_STORAGE_KEY, /^furma-/);
});

test("the circuit lib stays pure: no DOM, window or storage", () => {
  assert.match(libSource, /HOME_PROJECTS/);
  assert.match(libSource, /portfolioExampleFor/);
  assert.match(libSource, /JSON\.parse/);
  assert.match(libSource, /JSON\.stringify/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|console\./,
  );
});

interface CircuitComponents {
  ShowcaseCircuit: () => React.ReactNode;
}

let renderedMarkup: Promise<string> | undefined;

function renderCircuit(): Promise<string> {
  renderedMarkup ??= (async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const generated: string[] = [];
    const emit = (
      sourcePath: string,
      outName: string,
      replacements: readonly (readonly [string, string])[] = [],
    ): string => {
      let source = read(sourcePath).replace(
        /from\s+"@\/lib\/([a-z0-9-]+)"/g,
        (_match, name: string) => `from "../src/lib/${name}.ts"`,
      );
      for (const [from, to] of replacements) {
        source = source.replace(from, to);
      }
      const out = transpileModule(source, {
        compilerOptions: {
          jsx: JsxEmit.ReactJSX,
          module: ModuleKind.ES2022,
          target: ScriptTarget.ES2022,
        },
        fileName: sourcePath,
      }).outputText;
      const file = fileURLToPath(new URL(`./${outName}`, import.meta.url));
      writeFileSync(file, out);
      generated.push(outName);
      return pathToFileURL(file).href;
    };
    try {
      const doorHref = emit(
        "src/components/showcase/ShowcaseRoomDoor.tsx",
        `.showcase-room-door-${suffix}.mjs`,
      );
      const mod = (await import(
        emit(
          "src/components/showcase/ShowcaseCircuit.tsx",
          `.showcase-circuit-${suffix}.mjs`,
          [
            [
              'from "@/components/showcase/ShowcaseRoomDoor"',
              `from "${doorHref}"`,
            ],
          ],
        )
      )) as CircuitComponents;
      return renderToStaticMarkup(createElement(mod.ShowcaseCircuit));
    } finally {
      for (const name of generated) {
        rmSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), { force: true });
      }
    }
  })();
  return renderedMarkup;
}

test("the first render is SSR-safe and lists six steps in catalogue order with one next door", async () => {
  const markup = await renderCircuit();
  assert.equal(markup.match(/data-state="/g)?.length, STEP_IDS.length);
  assert.equal(markup.match(/data-state="current"/g)?.length, 1);
  assert.equal(markup.match(/data-state="unvisited"/g)?.length, STEP_IDS.length - 1);
  assert.equal(markup.match(/data-state="done"/g), null);
  assert.equal(markup.match(/aria-current="step"/g)?.length, 1);
  assert.ok(markup.includes("Open next"));
  assert.ok(markup.includes("No doors opened yet."));
  assert.doesNotMatch(markup, /proofs opened/);
  let lastAt = -1;
  for (const step of STEPS) {
    const at = markup.indexOf(`href="${step.href}"`);
    assert.ok(at > lastAt, `${step.id} must render in catalogue order`);
    lastAt = at;
    assert.ok(markup.includes(step.name));
    assert.ok(markup.includes(step.action));
  }
});

test("the component restores from the namespaced key and persists each opened step", () => {
  assert.match(componentSource, /^"use client";/);
  assert.match(componentSource, /useSyncExternalStore\(/);
  assert.match(
    componentSource,
    /parseCircuitProgress\(\s*window\.localStorage\.getItem\(SHOWCASE_CIRCUIT_STORAGE_KEY\)/,
  );
  assert.match(
    componentSource,
    /window\.localStorage\.setItem\(\s*SHOWCASE_CIRCUIT_STORAGE_KEY,\s*serializeCircuitProgress\(/,
  );
  assert.match(componentSource, /import \{ trackEvent \} from "@\/lib\/track-event";/);
});

test("opening a step fires one event, re-opening fires none, completion fires once", () => {
  assert.match(componentSource, /if \(current\.includes\(id\)\) return;/);
  const stepTrackAt = componentSource.indexOf(
    'trackEvent("showcase_circuit_step_open"',
  );
  const completeGuardAt = componentSource.indexOf("isCircuitComplete(next)");
  const completeTrackAt = componentSource.indexOf(
    'trackEvent("showcase_circuit_complete"',
  );
  assert.ok(stepTrackAt > 0, "the step-open event must fire");
  assert.ok(completeGuardAt > stepTrackAt, "completion is checked after recording the step");
  assert.ok(completeTrackAt > completeGuardAt, "the completion event fires behind the guard");
  assert.match(
    componentSource,
    /trackEvent\("showcase_circuit_step_open", \{ product: id \}\)/,
  );
  assert.match(
    componentSource,
    /trackEvent\("showcase_circuit_complete", \{ product: id \}\)/,
  );
});

test("the completion line names the six proofs and links onward to the shortlist", () => {
  assert.match(componentSource, /All \{SHOWCASE_CIRCUIT_STEPS\.length\} proofs opened\./);
  assert.match(componentSource, /href="\/portfolio"/);
  assert.match(componentSource, /See the shortlist/);
  assert.doesNotMatch(componentSource, /score|badge|streak|share/i);
});

test("a copy that never settles times out into manual fallback instead of staying pending", () => {
  assert.match(doorSource, /COPY_TIMEOUT_MS/);
  assert.match(doorSource, /setTimeout\(/);
  assert.match(
    doorSource,
    /handoff\.invalidate\(\);\s*setHandoff\(createTryLinkCopyHandoff\(browserClipboard\)\);/,
  );
  const timeoutAt = doorSource.indexOf("setTimeout(");
  const manualAt = doorSource.indexOf('setState("manual")', timeoutAt);
  assert.ok(timeoutAt > 0, "the door must bound the pending copy");
  assert.ok(manualAt > timeoutAt, "the timeout must switch to the manual link");
  assert.match(doorSource, /clearTimeout\(copyTimer\.current\)/);
});

test("the showcase page mounts the circuit above the film list without changing its doors", () => {
  assert.match(
    pageSource,
    /import \{ ShowcaseCircuit \} from "@\/components\/showcase\/ShowcaseCircuit";/,
  );
  assert.equal(pageSource.match(/<ShowcaseCircuit \/>/g)?.length, 1);
  const circuitAt = pageSource.indexOf("<ShowcaseCircuit />");
  const productsAt = pageSource.indexOf('<section aria-label="Products">');
  assert.ok(circuitAt >= 0, "the circuit must be mounted");
  assert.ok(productsAt > circuitAt, "the circuit sits above the film list");
  assert.match(pageSource, /<ProjectFilm\b/);
  assert.match(pageSource, /Try the example/);
  assert.match(pageSource, /Case study/);
});
