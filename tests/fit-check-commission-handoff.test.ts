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

interface FitAnswers {
  readonly need: string;
  readonly material: string;
  readonly readiness: string;
}

interface CommissionHandoff {
  readonly goal: string;
  readonly proofId: string;
}

interface HandoffLib {
  commissionHandoffFromAnswers: (
    answers: FitAnswers,
    recommendation: { readonly projectId: string },
  ) => CommissionHandoff;
  commissionHandoffHref: (handoff: CommissionHandoff) => string;
  commissionHandoffFromHash: (hash: string) => CommissionHandoff | null;
  recommendFit: (answers: FitAnswers) => { readonly projectId: string };
}

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function transpile(source: string, fileName: string): string {
  return transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
}

let moduleCounter = 0;
let loaded: Promise<HandoffLib> | undefined;

async function loadHandoff(): Promise<HandoffLib> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const examplesName = `.handoff-examples-${suffix}.mjs`;
  const fitName = `.handoff-fit-${suffix}.mjs`;
  const handoffName = `.handoff-lib-${suffix}.mjs`;
  const examplesFile = fileURLToPath(
    new URL(`./${examplesName}`, import.meta.url),
  );
  const fitFile = fileURLToPath(new URL(`./${fitName}`, import.meta.url));
  const handoffFile = fileURLToPath(
    new URL(`./${handoffName}`, import.meta.url),
  );
  const examplesSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const fitSource = read("../src/lib/fit-check.ts")
    .replace(/from\s+"\.\/home-projects"/, 'from "../src/lib/home-projects.ts"')
    .replace(/from\s+"\.\/portfolio-examples"/, `from "./${examplesName}"`);
  const handoffSource = read("../src/lib/fit-check-commission-handoff.ts")
    .replace(/from\s+"\.\/fit-check"/, `from "./${fitName}"`)
    .replace(/from\s+"\.\/portfolio-examples"/, `from "./${examplesName}"`);
  writeFileSync(examplesFile, transpile(examplesSource, "portfolio-examples.ts"));
  writeFileSync(fitFile, transpile(fitSource, "fit-check.ts"));
  writeFileSync(
    handoffFile,
    transpile(handoffSource, "fit-check-commission-handoff.ts"),
  );
  try {
    const fit = (await import(pathToFileURL(fitFile).href)) as {
      recommendFit: HandoffLib["recommendFit"];
    };
    const handoff = (await import(
      pathToFileURL(handoffFile).href
    )) as Omit<HandoffLib, "recommendFit">;
    return { ...handoff, recommendFit: fit.recommendFit };
  } finally {
    rmSync(examplesFile, { force: true });
    rmSync(fitFile, { force: true });
    rmSync(handoffFile, { force: true });
  }
}

function lib(): Promise<HandoffLib> {
  loaded ??= loadHandoff();
  return loaded;
}

test("answers and the recommendation round trip through the href", async () => {
  const handoff = await lib();
  const answers = {
    need: "capture-plan",
    material: "information",
    readiness: "building",
  };
  const recommendation = handoff.recommendFit(answers);
  const value = handoff.commissionHandoffFromAnswers(answers, recommendation);
  assert.equal(
    value.goal,
    "My job: Capture something now and give it a day; Saved or observed information; In development, honestly marked",
  );
  assert.equal(value.proofId, recommendation.projectId);
  const url = new URL(
    handoff.commissionHandoffHref(value),
    "http://localhost:3080",
  );
  assert.equal(url.pathname, "/");
  assert.equal(url.search, "");
  assert.deepEqual(handoff.commissionHandoffFromHash(url.hash), value);
});

test("a goal with spaces, an ampersand and non-ASCII text survives the trip", async () => {
  const handoff = await lib();
  const value = { goal: "My job: café & tea — 100% ready", proofId: "pond" };
  const hash = new URL(
    handoff.commissionHandoffHref(value),
    "http://localhost:3080",
  ).hash;
  assert.equal(hash.split("&").length, 2);
  assert.deepEqual(handoff.commissionHandoffFromHash(hash), value);
});

test("missing, blank or unknown parameters hand nothing over", async () => {
  const handoff = await lib();
  for (const hash of [
    "#contact",
    "#contact?proof=pond",
    "#contact?commission=My%20job",
    "#contact?commission=%20%20&proof=pond",
    "#contact?commission=My%20job&proof=not-a-proof",
    "#elsewhere?commission=My%20job&proof=pond",
  ]) {
    assert.equal(handoff.commissionHandoffFromHash(hash), null, hash);
  }
});

test("brief, tried and shortlist hashes are not this parser's business", async () => {
  const handoff = await lib();
  for (const hash of [
    "#contact?brief=hello",
    "#contact?tried=pond",
    "#contact?shortlist=pond,qart",
  ]) {
    assert.equal(handoff.commissionHandoffFromHash(hash), null, hash);
  }
});

test("FitCheck binds the new door to the handoff module and the handoff event", () => {
  const source = read("../src/components/portfolio/FitCheck.tsx");
  assert.match(source, /import\("@\/lib\/fit-check-commission-handoff"\)/);
  assert.match(
    source,
    /commissionHandoffHref\(\s*[\w.]*commissionHandoffFromAnswers\(/,
  );
  assert.match(source, /None of these is my job/);
  assert.match(
    source,
    /trackEvent\(\s*["']fit_check_commission_handoff["']\s*,\s*\{\s*proof:\s*recommendation\.projectId\s*,?\s*\}\s*\)/,
  );
});

test("CommissionBrief consumes the handoff once on mount", () => {
  const source = read("../src/components/home/CommissionBrief.tsx");
  assert.match(
    source,
    /import \{[^}]*commissionHandoffFromHash[^}]*\} from "@\/lib\/fit-check-commission-handoff";/,
  );
  assert.match(source, /commissionHandoffFromHash\(window\.location\.hash\)/);
  assert.equal(source.match(/commissionHandoffFromHash\(/g)?.length, 1);
  assert.doesNotMatch(source, /hashchange/);
});
