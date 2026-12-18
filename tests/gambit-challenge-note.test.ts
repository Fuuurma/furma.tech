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
import { HOME_PROJECTS, liveUrlFor } from "../src/lib/home-projects.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface GambitChallengeLib {
  GAMBIT_CHALLENGE_RULE: string;
  buildGambitChallengeNote: () => string;
}

interface GambitChallengeComponents {
  GambitChallengeNote: () => React.ReactNode;
}

let moduleCounter = 0;
let loaded:
  | Promise<{
      lib: GambitChallengeLib;
      components: GambitChallengeComponents;
    }>
  | undefined;

async function loadModules(): Promise<{
  lib: GambitChallengeLib;
  components: GambitChallengeComponents;
}> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const libName = `.gambit-challenge-lib-${suffix}.mjs`;
  const viewName = `.gambit-challenge-view-${suffix}.mjs`;
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const viewFile = fileURLToPath(new URL(`./${viewName}`, import.meta.url));
  const libSource = read("../src/lib/gambit-challenge-note.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const libTranspiled = transpileModule(libSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "gambit-challenge-note.ts",
  }).outputText;
  writeFileSync(libFile, libTranspiled);
  const componentSource = read(
    "../src/components/portfolio/GambitChallengeNote.tsx",
  )
    .replace(
      /from\s+"@\/lib\/gambit-challenge-note"/,
      `from "./${libName}"`,
    )
    .replace(
      /from\s+"@\/lib\/track-event"/,
      'from "../src/lib/track-event.ts"',
    );
  const viewTranspiled = transpileModule(componentSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "GambitChallengeNote.tsx",
  }).outputText;
  writeFileSync(viewFile, viewTranspiled);
  try {
    const lib = (await import(pathToFileURL(libFile).href)) as GambitChallengeLib;
    const components = (await import(
      pathToFileURL(viewFile).href
    )) as GambitChallengeComponents;
    return { lib, components };
  } finally {
    rmSync(libFile, { force: true });
    rmSync(viewFile, { force: true });
  }
}

function modules(): Promise<{
  lib: GambitChallengeLib;
  components: GambitChallengeComponents;
}> {
  loaded ??= loadModules();
  return loaded;
}

test("the note names Gambit Deck, the felt rule and the live beta URL", async () => {
  const { lib } = await modules();
  const project = HOME_PROJECTS.find((entry) => entry.id === "gambit-deck");
  assert.ok(project, "gambit-deck must be in HOME_PROJECTS");
  assert.ok(project.live, "gambit-deck must carry a live URL");
  const note = lib.buildGambitChallengeNote();
  assert.equal(typeof note, "string");
  assert.ok(note.includes("Gambit Deck"), "the note must name the product");
  assert.ok(note.includes(project.name), "the note must use the catalogue name");
  assert.ok(note.includes(project.status), "the note must carry the catalogue status");
  assert.ok(
    note.includes("Draw a card. Play the move it allows."),
    "the note must carry the rule in the case page's own words",
  );
  assert.ok(note.includes("https://gambit-deck.pages.dev"));
  assert.ok(note.includes(liveUrlFor("gambit-deck")));
});

test("the rule line reuses the case page's own wording", async () => {
  const { lib } = await modules();
  const page = read("../src/app/portfolio/gambit-deck/page.tsx");
  assert.ok(
    page.includes(lib.GAMBIT_CHALLENGE_RULE),
    "the rule must be the wording the case page already uses",
  );
});

test("the builder derives the live URL from the catalogue, not a second source", () => {
  const lib = read("../src/lib/gambit-challenge-note.ts");
  assert.match(lib, /HOME_PROJECTS/);
  assert.match(lib, /liveUrlFor/);
  for (const project of HOME_PROJECTS) {
    if (project.live) {
      assert.ok(
        !lib.includes(project.live),
        `${project.id}: the lib must read the catalogue live URL, not repeat it`,
      );
    }
  }
});

test("the component shows the note verbatim with one copy control", async () => {
  const { lib, components } = await modules();
  const note = lib.buildGambitChallengeNote();
  const markup = renderToStaticMarkup(
    createElement(components.GambitChallengeNote),
  );
  assert.ok(markup.includes(note), "the note must render verbatim");
  assert.match(markup, /<button[^>]*>Copy challenge note<\/button>/);
  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-live="polite"/);
  assert.equal(markup.match(/<button/g)?.length, 1);
});

test("the component copies through the clipboard with a textarea fallback", () => {
  const component = read("../src/components/portfolio/GambitChallengeNote.tsx");
  assert.match(component, /^"use client";/);
  assert.match(component, /from "@\/lib\/gambit-challenge-note"/);
  assert.match(component, /from "@\/lib\/track-event"/);
  assert.match(component, /buildGambitChallengeNote\(\)/);
  assert.ok(component.includes("navigator.clipboard"));
  assert.ok(component.includes('document.createElement("textarea")'));
  assert.ok(component.includes('execCommand("copy")'));
  const writer = component.slice(
    component.indexOf("async function writeChallengeNote"),
  );
  assert.ok(
    writer.indexOf("clipboardWrite") > -1 &&
      writer.indexOf("clipboardWrite") < writer.indexOf("fallbackCopy"),
    "the clipboard API must be tried before the textarea fallback",
  );
});

test("copy success alone acknowledges and tracks beta_challenge_copy", () => {
  const component = read("../src/components/portfolio/GambitChallengeNote.tsx");
  const awaitIndex = component.indexOf("await writeChallengeNote(note)");
  assert.notEqual(awaitIndex, -1, "the copy must be awaited");
  const copiedIndex = component.indexOf('setState("copied")');
  assert.ok(copiedIndex > awaitIndex, "acknowledgement must follow the resolved copy");
  const trackIndex = component.indexOf(
    'trackEvent("beta_challenge_copy", { product: "gambit-deck" })',
  );
  assert.notEqual(trackIndex, -1, "success must track beta_challenge_copy");
  assert.ok(trackIndex > copiedIndex, "tracking must follow the acknowledgement");
  assert.equal(
    component.match(/trackEvent\("beta_challenge_copy"/g)?.length,
    1,
    "the event must fire from exactly one place",
  );
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /focus-visible/);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /Copied/);
});

test("a failed copy shows a visible inline error and fires no event", () => {
  const component = read("../src/components/portfolio/GambitChallengeNote.tsx");
  const failedIndex = component.indexOf('setState("failed")');
  assert.notEqual(failedIndex, -1, "failure must surface a failed state");
  const catchIndex = component.lastIndexOf("catch", failedIndex);
  assert.ok(
    catchIndex > -1 && failedIndex > catchIndex,
    "the failed state must be set inside a catch path",
  );
  const failurePath = component.slice(catchIndex, failedIndex);
  assert.ok(
    !failurePath.includes("trackEvent"),
    "no event may fire on the failure path",
  );
  assert.match(component, /Copy failed/);
});

test("the component stays monochrome and on the type ladder", () => {
  const component = read("../src/components/portfolio/GambitChallengeNote.tsx");
  assert.doesNotMatch(
    component,
    /(?:amber|emerald|green|lime|sky|blue|cyan|teal|indigo|violet|purple|fuchsia|pink|rose|red|orange|yellow)-\d{2,3}/,
    "the chrome carries no hue",
  );
  assert.doesNotMatch(component, /text-\[\d/, "no ad-hoc pixel type sizes");
  assert.match(component, /plastic-label|text-small|text-meta|text-body|text-label/);
});

test("the case page mounts the note after the example section, before the beta section", () => {
  const page = read("../src/app/portfolio/gambit-deck/page.tsx");
  assert.match(
    page,
    /import \{ GambitChallengeNote \} from "@\/components\/portfolio\/GambitChallengeNote";/,
  );
  assert.equal(page.match(/<GambitChallengeNote \/>/g)?.length, 1);
  const exampleStart = page.indexOf('<ProjectSection id="example"');
  const exampleClose = page.indexOf("</ProjectSection>", exampleStart);
  const noteIndex = page.indexOf("<GambitChallengeNote />");
  const betaStart = page.indexOf('<ProjectSection variant="muted">');
  assert.ok(exampleStart > -1 && exampleClose > exampleStart);
  assert.ok(noteIndex > page.indexOf("<GambitTurn />"));
  assert.ok(
    noteIndex > exampleClose,
    "the note must sit directly after the local example section",
  );
  assert.ok(
    noteIndex < betaStart,
    "the note must sit before the live-beta section",
  );
});
