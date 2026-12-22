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

interface FitQuestion {
  readonly id: keyof FitAnswers;
  readonly options: readonly {
    readonly value: string;
  }[];
}

interface FitLib {
  readonly FIT_CHECK_QUESTIONS: readonly FitQuestion[];
}

interface FitLinkLib {
  readonly FIT_HASH_PREFIX: string;
  encodeFitHash: (answers: Partial<FitAnswers>) => string | null;
  decodeFitHash: (hash: string) => FitAnswers | null;
  withFitHash: (hash: string, token: string | null) => string;
  fitShareHref: (
    href: string,
    answers: Partial<FitAnswers>,
  ) => string | null;
}

interface Modules {
  readonly fit: FitLib;
  readonly link: FitLinkLib;
}

const SUPPRESSION = new RegExp(
  `@ts-(ignore|expect-error|nocheck)|eslint${"-"}disable`,
);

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
let loaded: Promise<Modules> | undefined;

async function loadModules(): Promise<Modules> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const examplesName = `.fit-link-examples-${suffix}.mjs`;
  const fitName = `.fit-link-fit-${suffix}.mjs`;
  const linkName = `.fit-link-lib-${suffix}.mjs`;
  const examplesFile = fileURLToPath(
    new URL(`./${examplesName}`, import.meta.url),
  );
  const fitFile = fileURLToPath(new URL(`./${fitName}`, import.meta.url));
  const linkFile = fileURLToPath(new URL(`./${linkName}`, import.meta.url));
  const examplesSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const fitSource = read("../src/lib/fit-check.ts")
    .replace(
      /from\s+"\.\/home-projects"/,
      'from "../src/lib/home-projects.ts"',
    )
    .replace(
      /from\s+"\.\/portfolio-examples"/,
      `from "./${examplesName}"`,
    );
  const linkSource = read("../src/lib/fit-check-link.ts").replace(
    /from\s+"\.\/fit-check"/,
    `from "./${fitName}"`,
  );
  writeFileSync(examplesFile, transpile(examplesSource, "portfolio-examples.ts"));
  writeFileSync(fitFile, transpile(fitSource, "fit-check.ts"));
  writeFileSync(linkFile, transpile(linkSource, "fit-check-link.ts"));
  try {
    const fit = (await import(pathToFileURL(fitFile).href)) as FitLib;
    const link = (await import(pathToFileURL(linkFile).href)) as FitLinkLib;
    return { fit, link };
  } finally {
    rmSync(examplesFile, { force: true });
    rmSync(fitFile, { force: true });
    rmSync(linkFile, { force: true });
  }
}

function modules(): Promise<Modules> {
  loaded ??= loadModules();
  return loaded;
}

function optionValues(
  fit: FitLib,
): Record<keyof FitAnswers, readonly string[]> {
  return Object.fromEntries(
    fit.FIT_CHECK_QUESTIONS.map((question) => [
      question.id,
      question.options.map((option) => option.value),
    ]),
  ) as Record<keyof FitAnswers, readonly string[]>;
}

test("every answer combination round-trips through the fit hash", async () => {
  const { fit, link } = await modules();
  const options = optionValues(fit);
  assert.equal(link.FIT_HASH_PREFIX, "#fit=");
  let combinations = 0;
  for (const need of options.need) {
    for (const material of options.material) {
      for (const readiness of options.readiness) {
        combinations += 1;
        const answers = { need, material, readiness };
        const token = link.encodeFitHash(answers);
        assert.ok(token, `${JSON.stringify(answers)} must encode`);
        assert.ok(token.startsWith(link.FIT_HASH_PREFIX));
        assert.deepEqual(link.decodeFitHash(token), answers);
      }
    }
  }
  assert.equal(
    combinations,
    options.need.length * options.material.length * options.readiness.length,
  );
  assert.ok(combinations > 0);
  assert.equal(
    link.encodeFitHash({
      need: "play-decide",
      material: "board",
      readiness: "live",
    }),
    "#fit=play-decide.board.live",
  );
});

test("the fit hash ignores unrelated fragments", async () => {
  const { link } = await modules();
  assert.equal(link.decodeFitHash(""), null);
  assert.equal(link.decodeFitHash("#"), null);
  assert.equal(link.decodeFitHash("#contact"), null);
  assert.equal(link.decodeFitHash("#contact?interest=pond"), null);
  assert.equal(link.decodeFitHash("#example&try=tic-tac-toe%3APlay"), null);
  assert.equal(link.decodeFitHash("fit=play-decide.board.live"), null);
  const expected = {
    need: "play-decide",
    material: "board",
    readiness: "live",
  };
  assert.deepEqual(
    link.decodeFitHash("#example&fit=play-decide.board.live"),
    expected,
  );
  assert.deepEqual(
    link.decodeFitHash("#fit=play-decide.board.live&example"),
    expected,
  );
});

test("missing, malformed or unknown fit values decode to null", async () => {
  const { link } = await modules();
  const rejected = [
    "#fit=",
    "#fit=play-decide",
    "#fit=play-decide.board",
    "#fit=play-decide.board.live.extra",
    "#fit=nope.board.live",
    "#fit=play-decide.nope.live",
    "#fit=play-decide.board.nope",
    "#fit=board.play-decide.live",
    "#fit=Play-Decide.board.live",
    "#fit=..live",
    "#fit=play%ZZdecide.board.live",
    "#notfit=play-decide.board.live",
  ];
  for (const hash of rejected) {
    assert.equal(link.decodeFitHash(hash), null, hash);
  }
});

test("encoding refuses missing and unknown answers", async () => {
  const { link } = await modules();
  assert.equal(link.encodeFitHash({}), null);
  assert.equal(link.encodeFitHash({ need: "play-decide" }), null);
  assert.equal(
    link.encodeFitHash({ need: "play-decide", material: "board" }),
    null,
  );
  assert.equal(
    link.encodeFitHash({ need: "nope", material: "board", readiness: "live" }),
    null,
  );
  assert.equal(
    link.encodeFitHash({ need: "play-decide", material: "nope", readiness: "live" }),
    null,
  );
  assert.equal(
    link.encodeFitHash({ need: "play-decide", material: "board", readiness: "nope" }),
    null,
  );
});

test("withFitHash merges the fit fragment without dropping unrelated ones", async () => {
  const { link } = await modules();
  const token = "#fit=play-decide.board.live";
  assert.equal(link.withFitHash("", token), token);
  assert.equal(
    link.withFitHash("#example", token),
    "#example&fit=play-decide.board.live",
  );
  assert.equal(
    link.withFitHash("#fit=capture-plan.information.building&example", token),
    "#fit=play-decide.board.live&example",
  );
  assert.equal(
    link.withFitHash("#example&fit=capture-plan.information.building", token),
    "#example&fit=play-decide.board.live",
  );
  assert.equal(link.withFitHash("#fit=one&fit=two", token), token);
  assert.equal(link.withFitHash("#example", null), "#example");
  assert.equal(link.withFitHash("#fit=play-decide.board.live", null), "");
  assert.equal(
    link.withFitHash("#fit=play-decide.board.live&example", null),
    "#example",
  );
  assert.equal(link.withFitHash("#example", "#not-fit"), "#example");
  assert.equal(link.withFitHash("example", token), "example");
});

test("fitShareHref builds a share link and keeps the rest of the URL", async () => {
  const { link } = await modules();
  const answers = { need: "play-decide", material: "board", readiness: "live" };
  assert.equal(
    link.fitShareHref("https://furma.tech/portfolio#example", answers),
    "https://furma.tech/portfolio#example&fit=play-decide.board.live",
  );
  assert.equal(
    link.fitShareHref("https://furma.tech/portfolio?filter=beta", answers),
    "https://furma.tech/portfolio?filter=beta#fit=play-decide.board.live",
  );
  assert.equal(
    link.fitShareHref(
      "https://furma.tech/portfolio#fit=capture-plan.information.building",
      answers,
    ),
    "https://furma.tech/portfolio#fit=play-decide.board.live",
  );
  assert.equal(link.fitShareHref("https://furma.tech/portfolio", {}), null);
  assert.equal(
    link.fitShareHref("https://furma.tech/portfolio", {
      need: "nope",
      material: "board",
      readiness: "live",
    }),
    null,
  );
  assert.equal(link.fitShareHref("not a url", answers), null);
});

test("the link module validates from the question catalogue and stays pure", () => {
  const source = read("../src/lib/fit-check-link.ts");
  assert.match(source, /import \{ FIT_CHECK_QUESTIONS/);
  assert.match(source, /from "\.\/fit-check"/);
  assert.doesNotMatch(
    source,
    /\bwindow\b|\bdocument\b|\blocalStorage\b|\bsessionStorage\b/,
  );
  assert.doesNotMatch(source, /console\.(log|warn|error)/);
  assert.doesNotMatch(source, SUPPRESSION);
});

test("FitCheck hydrates, shares and resets through the link helpers", () => {
  const source = read("../src/components/portfolio/FitCheck.tsx");
  assert.match(source, /import\("@\/lib\/fit-check-link"\)/);
  assert.doesNotMatch(source, /from "@\/lib\/fit-check-link"/);
  for (const helper of [
    "decodeFitHash",
    "encodeFitHash",
    "withFitHash",
    "fitShareHref",
  ]) {
    assert.match(source, new RegExp(`\\b${helper}\\b`), helper);
  }
  assert.match(source, /window\.location\.hash/);
  assert.match(source, /window\.history\.replaceState/);
  assert.match(source, /withFitHash\(window\.location\.hash, null\)/);
  assert.match(source, /navigator\.clipboard/);
  assert.match(source, /await clipboard\.writeText\(href\)/);
  assert.match(source, /Copy recommendation link/);
  assert.match(source, /Reset answers/);
  assert.match(source, /Link copied\./);
  assert.match(source, /Copy failed\. Select the link below\./);
  assert.match(source, /<input[\s\S]*?readOnly/);
  assert.match(source, /type="button"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /min-h-\[44px\]/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|\bfetch\(/);
  assert.doesNotMatch(source, SUPPRESSION);
  const decodeAt = source.indexOf("decodeFitHash");
  const replaceAt = source.indexOf("replaceState");
  assert.ok(decodeAt >= 0, "FitCheck must decode the hash");
  assert.ok(replaceAt >= 0, "FitCheck must write the hash");
  assert.ok(
    decodeAt < replaceAt,
    "the mount read of the hash runs before anything writes it",
  );
});
