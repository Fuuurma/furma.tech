import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface BetaChallengeLib {
  betaChallengeNote: (productId: string) => string | null;
  betaChallengeRuleFor: (productId: string) => string | null;
  gambitDeckChallengeNote: () => string | null;
  ticTacToeChallengeNote: () => string | null;
}

let moduleCounter = 0;
let loadedLib: Promise<BetaChallengeLib> | undefined;

async function loadLib(): Promise<BetaChallengeLib> {
  const source = read("../src/lib/beta-challenge-note.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "beta-challenge-note.ts",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.beta-challenge-note-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as BetaChallengeLib;
  } finally {
    rmSync(generated, { force: true });
  }
}

function lib(): Promise<BetaChallengeLib> {
  loadedLib ??= loadLib();
  return loadedLib;
}

function catalogueProject(id: string) {
  const project = HOME_PROJECTS.find((entry) => entry.id === id);
  assert.ok(project, `${id} must be in HOME_PROJECTS`);
  return project;
}

test("both beta notes carry the catalogue name, status, rule and live URL", async () => {
  const { betaChallengeNote, betaChallengeRuleFor } = await lib();
  for (const id of ["tic-tac-toe", "gambit-deck"] as const) {
    const project = catalogueProject(id);
    assert.ok(project.live, `${id} must have a live URL in the catalogue`);
    const rule = betaChallengeRuleFor(id);
    assert.ok(rule, `${id} must have a challenge rule line`);
    const note = betaChallengeNote(id);
    assert.ok(note, `${id} must yield a challenge note`);
    assert.ok(note.includes(project.name), `${id} note must name the product`);
    assert.ok(note.includes(project.status), `${id} note must carry its status`);
    assert.ok(note.includes(rule), `${id} note must carry the rule just felt`);
    assert.ok(note.includes(project.live), `${id} note must carry the live URL`);
  }
});

test("the named builders match the generic builder for each beta", async () => {
  const { betaChallengeNote, gambitDeckChallengeNote, ticTacToeChallengeNote } = await lib();
  assert.equal(ticTacToeChallengeNote(), betaChallengeNote("tic-tac-toe"));
  assert.equal(gambitDeckChallengeNote(), betaChallengeNote("gambit-deck"));
  assert.ok((ticTacToeChallengeNote() ?? "").length > 0);
  assert.ok((gambitDeckChallengeNote() ?? "").length > 0);
});

test("the rule lines name the one rule each local example teaches", async () => {
  const { betaChallengeRuleFor } = await lib();
  assert.match(betaChallengeRuleFor("tic-tac-toe") ?? "", /vanish/i);
  assert.match(betaChallengeRuleFor("tic-tac-toe") ?? "", /fourth/i);
  assert.match(betaChallengeRuleFor("gambit-deck") ?? "", /card/i);
  assert.match(betaChallengeRuleFor("gambit-deck") ?? "", /move/i);
});

test("a product without a live URL yields no note", async () => {
  const { betaChallengeNote, betaChallengeRuleFor } = await lib();
  const nonLive = HOME_PROJECTS.filter((project) => !project.live);
  assert.ok(nonLive.length > 0, "the catalogue must keep non-live products to prove the gate");
  for (const project of nonLive) {
    assert.equal(betaChallengeNote(project.id), null, `${project.id} must yield no note`);
    assert.equal(betaChallengeRuleFor(project.id), null, `${project.id} must yield no rule`);
  }
  assert.equal(betaChallengeNote("aitlas"), null);
  assert.equal(betaChallengeNote("unknown-project"), null);
  assert.equal(betaChallengeNote(""), null);
});

test("the lib reads the catalogue and hard-codes no live URL", () => {
  const lib = read("../src/lib/beta-challenge-note.ts");
  assert.match(lib, /HOME_PROJECTS/);
  assert.match(lib, /\.live/);
  for (const project of HOME_PROJECTS) {
    if (project.live) {
      assert.ok(
        !lib.includes(project.live),
        `${project.id}: the lib must read the catalogue live URL, not repeat it`,
      );
    }
  }
});

test("the component copies only through the clipboard and tracks after success", () => {
  const component = read("../src/components/portfolio/BetaChallengeNote.tsx");
  assert.match(component, /^"use client";/);
  assert.match(component, /from "@\/lib\/beta-challenge-note"/);
  assert.match(component, /from "@\/lib\/track-event"/);
  assert.match(component, /betaChallengeNote\(productId\)/);
  assert.match(component, /if \(!note\) return null;/);
  const writeIndex = component.indexOf("navigator.clipboard.writeText(challengeNote)");
  assert.notEqual(writeIndex, -1, "the component must write the note to the clipboard");
  const awaitIndex = component.indexOf("await navigator.clipboard.writeText(challengeNote)");
  assert.notEqual(awaitIndex, -1, "the clipboard write must be awaited");
  const copiedIndex = component.indexOf('setState("copied")');
  assert.ok(copiedIndex > awaitIndex, "acknowledgement must follow the resolved write");
  const trackIndex = component.indexOf('trackEvent("beta_challenge_copy", { product: productId })');
  assert.notEqual(trackIndex, -1, "copy success must track beta_challenge_copy with the catalogue id");
  assert.ok(trackIndex > awaitIndex, "tracking must follow the resolved write");
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /focus-visible/);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /findings|failed/i);
  assert.match(component, /Copy challenge note/);
});

test("failure is visible and success is not announced before the write settles", () => {
  const component = read("../src/components/portfolio/BetaChallengeNote.tsx");
  const catchIndex = component.indexOf("catch");
  assert.notEqual(catchIndex, -1, "a rejected clipboard write must be handled");
  const failedIndex = component.indexOf('setState("failed")', catchIndex);
  assert.ok(failedIndex > catchIndex, "failure must surface in the catch path");
  assert.match(component, /Copy failed/);
  assert.match(component, /Copied/);
});

test("both beta case pages mount the note under the local example", () => {
  const ticTacToe = read("../src/app/portfolio/tic-tac-toe-disappear/page.tsx");
  assert.match(
    ticTacToe,
    /import \{ BetaChallengeNote \} from "@\/components\/portfolio\/BetaChallengeNote";/,
  );
  assert.equal(ticTacToe.match(/<BetaChallengeNote productId="tic-tac-toe" \/>/g)?.length, 1);
  assert.ok(
    ticTacToe.indexOf("<BetaChallengeNote") > ticTacToe.indexOf("<VanishingTurn />"),
    "the tic-tac-toe note must sit under the local example",
  );

  const gambitDeck = read("../src/app/portfolio/gambit-deck/page.tsx");
  assert.match(
    gambitDeck,
    /import \{ BetaChallengeNote \} from "@\/components\/portfolio\/BetaChallengeNote";/,
  );
  assert.equal(gambitDeck.match(/<BetaChallengeNote productId="gambit-deck" \/>/g)?.length, 1);
  assert.ok(
    gambitDeck.indexOf("<BetaChallengeNote") > gambitDeck.indexOf("<GambitTurn />"),
    "the gambit-deck note must sit under the local example",
  );
});
