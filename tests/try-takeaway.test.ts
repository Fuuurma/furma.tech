import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { registerHooks } from "node:module";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
  liveUrlFor,
} from "../src/lib/home-projects.ts";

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

const { briefFor, createTryTakeawayCopyHandoff } = await import(
  "../src/lib/try-takeaway.ts"
);
const { PORTFOLIO_EXAMPLES } = await import(
  "../src/lib/portfolio-examples.ts"
);

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const takeawaySource = read("src/lib/try-takeaway.ts");
const componentSource = read("src/components/portfolio/TryTakeaway.tsx");
const navSource = read("src/components/portfolio/PortfolioExamples.tsx");

const EXACT_BRIEFS: Record<string, string> = {
  "tic-tac-toe": [
    "Tic-Tac-Toe — Beta",
    "Furma.tech local example — make the fourth move",
    "Case page: /portfolio/tic-tac-toe-disappear#example",
    "Live product: https://tic-tac-toe-1ou.pages.dev",
    "Contact: /#contact",
  ].join("\n"),
  "gambit-deck": [
    "Gambit Deck — Beta",
    "Furma.tech local example — play a card",
    "Case page: /portfolio/gambit-deck#example",
    "Live product: https://gambit-deck.pages.dev",
    "Contact: /#contact",
  ].join("\n"),
  burned: [
    "Burned — In Development",
    "Furma.tech local example — burn a word",
    "Case page: /portfolio/burned#example",
    "Contact: /#contact",
  ].join("\n"),
  benxer: [
    "Benxer — In Development",
    "Furma.tech local example — choose what matters",
    "Case page: /portfolio/benxer#example",
    "Contact: /#contact",
  ].join("\n"),
  triail: [
    "Triail — In Development",
    "Furma.tech local example — pick the right answer",
    "Case page: /portfolio/triail#example",
    "Contact: /#contact",
  ].join("\n"),
  qart: [
    "QArt — In Development",
    "Furma.tech local example — scan a painting",
    "Case page: /portfolio/qart#example",
    "Live product: https://qart.sergiformatjer1999.workers.dev",
    "Contact: /#contact",
  ].join("\n"),
  bloxs: [
    "Bloxs — Prototype",
    "Furma.tech local example — approve a change",
    "Case page: /portfolio/bloxs#example",
    "Contact: /#contact",
  ].join("\n"),
  linkup: [
    "LinkUp — In Development",
    "Furma.tech local example — meet a stranger",
    "Case page: /portfolio/linkup#example",
    "Contact: /#contact",
  ].join("\n"),
  putarenfe: [
    "Puta Renfe — In Development",
    "Furma.tech local example — send a train",
    "Case page: /portfolio/putarenfe#example",
    "Live product: https://puta-renfe.sergiformatjer1999.workers.dev",
    "Contact: /#contact",
  ].join("\n"),
};

function liveUrlOrNull(projectId: string): string | null {
  try {
    return liveUrlFor(projectId);
  } catch {
    return null;
  }
}

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

function controlledCopies() {
  const writes: {
    text: string;
    resolve: () => void;
    reject: (error: Error) => void;
  }[] = [];
  const outcomes: string[] = [];
  const handoff = createTryTakeawayCopyHandoff(() => ({
    writeText: (text: string) =>
      new Promise<void>((resolve, reject) => {
        writes.push({ text, resolve, reject });
      }),
  }));
  const record = (outcome: { kind: string }) => outcomes.push(outcome.kind);
  return { handoff, writes, outcomes, record };
}

test("briefFor returns the exact brief text for each of the nine examples", () => {
  assert.equal(PORTFOLIO_EXAMPLES.length, 9);
  for (const example of PORTFOLIO_EXAMPLES) {
    assert.equal(
      briefFor(example.projectId),
      EXACT_BRIEFS[example.projectId],
      `${example.projectId} brief drifted`,
    );
  }
});

test("every brief line is built from catalogue and example data", () => {
  for (const example of PORTFOLIO_EXAMPLES) {
    const project = HOME_PROJECTS.find((item) => item.id === example.projectId);
    assert.ok(project, `${example.projectId} must be in HOME_PROJECTS`);
    const brief = briefFor(example.projectId);
    assert.ok(brief);
    const lines = brief.split("\n");
    assert.equal(lines[0], `${project.name} — ${project.status}`);
    assert.ok(brief.includes(example.action));
    assert.ok(brief.includes(example.href));
    assert.ok(brief.includes("Contact: /#contact"));
    const live = liveUrlOrNull(example.projectId);
    if (live) {
      assert.ok(
        brief.includes(`Live product: ${live}`),
        `${example.projectId} has a live URL and must carry it`,
      );
    } else {
      assert.equal(
        brief.includes("Live product:"),
        false,
        `${example.projectId} has no live URL and must not claim one`,
      );
    }
  }
});

test("the live line appears only where liveUrlFor returns a URL", () => {
  const withLive = PORTFOLIO_EXAMPLES.filter(
    (example) => liveUrlOrNull(example.projectId) !== null,
  ).map((example) => example.projectId);
  assert.deepEqual(withLive.sort(), [
    "gambit-deck",
    "putarenfe",
    "qart",
    "tic-tac-toe",
  ]);
  for (const example of PORTFOLIO_EXAMPLES) {
    const brief = briefFor(example.projectId);
    assert.ok(brief);
    const live = liveUrlOrNull(example.projectId);
    assert.equal(brief.includes("Live product:"), live !== null);
    if (live !== null) {
      assert.ok(
        brief.includes(live),
        `${example.projectId} brief must carry ${live}`,
      );
    }
  }
});

test("briefFor returns null for unknown and archived ids", () => {
  assert.equal(briefFor("unknown-project"), null);
  assert.equal(briefFor(""), null);
  assert.equal(briefFor("portfolio"), null);
  for (const project of ARCHIVED_PROJECTS) {
    assert.equal(
      briefFor(project.id),
      null,
      `${project.id} is archived and must not get a brief`,
    );
  }
  for (const project of HOME_PROJECTS) {
    assert.notEqual(
      briefFor(project.id),
      null,
      `${project.id} is advertised and must have a brief`,
    );
  }
});

test("a copy is acknowledged only when the clipboard promise resolves", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("burned", record), true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].text, briefFor("burned"));
  assert.deepEqual(outcomes, [], "copied must not be claimed before resolve");
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
});

test("a rejected clipboard reports failure without claiming success", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("qart", record), true);
  writes[0].reject(new Error("denied"));
  await flush();
  assert.deepEqual(outcomes, ["manual"]);
  assert.equal(
    handoff.copy("qart", record),
    true,
    "a settled rejection releases the guard for another attempt",
  );
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["manual", "copied"]);
});

test("missing, throwing and non-promise clipboards fall back without success", async () => {
  const missing: string[] = [];
  const noClipboard = createTryTakeawayCopyHandoff(() => undefined);
  assert.equal(noClipboard.copy("burned", (o) => missing.push(o.kind)), false);
  assert.deepEqual(missing, ["manual"]);

  let attempts = 0;
  const thrown: string[] = [];
  const throwing = createTryTakeawayCopyHandoff(() => ({
    writeText: () => {
      attempts += 1;
      throw new Error("blocked");
    },
  }));
  assert.equal(throwing.copy("burned", (o) => thrown.push(o.kind)), false);
  assert.equal(throwing.copy("burned", (o) => thrown.push(o.kind)), false);
  assert.equal(attempts, 2, "a synchronous throw releases the guard");
  assert.deepEqual(thrown, ["manual", "manual"]);
});

test("a second copy cannot overlap an in-flight one and invalidation silences stale outcomes", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("tic-tac-toe", record), true);
  assert.equal(writes.length, 1);
  assert.equal(
    handoff.copy("gambit-deck", record),
    false,
    "a rapid second copy must not start an overlapping write",
  );
  assert.equal(writes.length, 1);
  handoff.invalidate();
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, [], "an invalidated settlement announces nothing");
  assert.equal(handoff.copy("gambit-deck", record), true);
  assert.equal(writes[1].text, briefFor("gambit-deck"));
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
});

test("an unknown or archived id never reaches the clipboard", () => {
  let attempted = 0;
  const handoff = createTryTakeawayCopyHandoff(() => ({
    writeText: () => {
      attempted += 1;
      return Promise.resolve();
    },
  }));
  const outcomes: string[] = [];
  assert.equal(handoff.copy("aitlas", (o) => outcomes.push(o.kind)), false);
  assert.equal(handoff.copy("nope", (o) => outcomes.push(o.kind)), false);
  assert.equal(attempted, 0);
  assert.deepEqual(outcomes, ["manual", "manual"]);
});

interface TryTakeawayComponents {
  TryTakeaway: (props: {
    projectId: string;
    projectName: string;
  }) => React.ReactNode;
}

let componentModule:
  | Promise<TryTakeawayComponents>
  | undefined;

function loadTryTakeawayComponent(): Promise<TryTakeawayComponents> {
  componentModule ??= (async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const name = `.try-takeaway-component-${suffix}.mjs`;
    const file = fileURLToPath(new URL(`./${name}`, import.meta.url));
    const source = read("src/components/portfolio/TryTakeaway.tsx").replace(
      /from\s+"@\/lib\/try-takeaway"/,
      'from "../src/lib/try-takeaway.ts"',
    );
    const transpiled = transpileModule(source, {
      compilerOptions: {
        jsx: JsxEmit.ReactJSX,
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName: "TryTakeaway.tsx",
    }).outputText;
    writeFileSync(file, transpiled);
    try {
      return (await import(pathToFileURL(file).href)) as TryTakeawayComponents;
    } finally {
      rmSync(file, { force: true });
    }
  })();
  return componentModule;
}

test("the rendered control is a real button with a polite status and no premature success", async () => {
  const { TryTakeaway } = await loadTryTakeawayComponent();
  const markup = renderToStaticMarkup(
    createElement(TryTakeaway, { projectId: "burned", projectName: "Burned" }),
  );
  assert.equal(markup.match(/<button\b/g)?.length, 1);
  const button = markup.match(/<button\b[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(button);
  assert.match(button[0], /type="button"/);
  assert.match(button[1] ?? "", /Copy brief/);
  assert.match(button[0], /min-h-\[44px\]/);
  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-live="polite"/);
  assert.doesNotMatch(markup, /Brief copied\./);
  assert.doesNotMatch(markup, /<textarea/);
});

test("an archived or unknown id renders no control at all", async () => {
  const { TryTakeaway } = await loadTryTakeawayComponent();
  for (const projectId of ["aitlas", "unknown-project"]) {
    const markup = renderToStaticMarkup(
      createElement(TryTakeaway, { projectId, projectName: projectId }),
    );
    assert.equal(markup, "", `${projectId} must not render a copy control`);
  }
});

test("the source wires clipboard access through the guarded handoff only", () => {
  assert.match(takeawaySource, /navigator\.clipboard/);
  assert.match(takeawaySource, /writeText\(brief\)/);
  assert.match(takeawaySource, /if \(writing\) return false;/);
  assert.match(componentSource, /createTryTakeawayCopyHandoff/);
  assert.match(componentSource, /briefFor\(projectId\)/);
  assert.match(componentSource, /<button/);
  assert.match(componentSource, /type="button"/);
  assert.match(componentSource, /onClick=\{handleCopy\}/);
  assert.match(componentSource, /role="status"/);
  assert.match(componentSource, /aria-live="polite"/);
  assert.match(componentSource, /min-h-\[44px\]/);
  assert.match(componentSource, /"Brief copied\."/);
  assert.match(componentSource, /Copy failed\./);
  assert.match(componentSource, /<textarea/);
  assert.match(componentSource, /readOnly/);
  assert.doesNotMatch(
    componentSource,
    /navigator\.clipboard|writeText|execCommand/,
    "the component must not touch the clipboard directly",
  );
  assert.doesNotMatch(
    componentSource,
    /setState\(\{ kind: "copied"/,
    "success state must come from the resolved outcome, never synchronously",
  );
  assert.doesNotMatch(
    takeawaySource,
    /localStorage|sessionStorage|indexedDB|console\.|fetch\(|sendBeacon/,
    "the brief must not enter storage, logs or analytics",
  );
});

test("the examples nav keeps the brief door out of the example rows", () => {
  assert.doesNotMatch(navSource, /TryTakeaway/);
  const navStart = navSource.indexOf("export function PortfolioExamplesNav");
  const continuationStart = navSource.indexOf(
    "export function PortfolioExampleContinuation",
  );
  assert.ok(navStart >= 0 && continuationStart > navStart);
  const nav = navSource.slice(navStart, continuationStart);
  assert.match(nav, /PORTFOLIO_EXAMPLES\.map/);
  assert.match(nav, /href=\{example\.href\}/);
  assert.doesNotMatch(nav, /<button|<TryLink|<TryTakeaway/);
});
