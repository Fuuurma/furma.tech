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
import { parseContactLocation } from "../src/lib/contact-link.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";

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

function rewriteAtAliases(
  source: string,
  overrides: Record<string, string>,
): string {
  return source.replace(
    /(from\s*|import\s*\(\s*)(["'])(@\/[^"']+)\2/g,
    (_match, prefix: string, quote: string, specifier: string) => {
      const override = overrides[specifier];
      if (override !== undefined) {
        return `${prefix}${quote}${override}${quote}`;
      }
      if (specifier.startsWith("@/lib/")) {
        return `${prefix}${quote}../src/${specifier.slice(2)}.ts${quote}`;
      }
      throw new Error(
        `Unmapped @/ specifier "${specifier}". Add an explicit override/stub in tests/fit-check.test.ts.`,
      );
    },
  );
}

interface Example {
  readonly projectId: string;
  readonly projectName: string;
  readonly action: string;
  readonly href: string;
}

interface ExamplesLib {
  readonly PORTFOLIO_EXAMPLES: readonly Example[];
  portfolioExampleFor: (projectId: string) => Example | undefined;
}

interface FitAnswers {
  readonly need: string;
  readonly material: string;
  readonly readiness: string;
}

interface FitRecommendation {
  readonly projectId: string;
  readonly projectName: string;
  readonly action: string;
  readonly exampleHref: string;
  readonly caseHref: string;
  readonly liveHref: string | null;
  readonly contactHref: string;
  readonly category: string;
  readonly status: string;
  readonly description: string;
}

interface FitQuestion {
  readonly id: keyof FitAnswers;
  readonly prompt: string;
  readonly options: readonly {
    readonly value: string;
    readonly label: string;
  }[];
}

interface FitLib {
  readonly FIT_CHECK_QUESTIONS: readonly FitQuestion[];
  recommendFit: (answers: FitAnswers) => FitRecommendation;
}

interface FitComponents {
  FitCheck: () => React.ReactNode;
  FitRecommendationPanel: (props: {
    recommendation: FitRecommendation;
  }) => React.ReactNode;
}

interface Modules {
  readonly lib: FitLib;
  readonly examples: ExamplesLib;
  readonly components: FitComponents;
}

let moduleCounter = 0;
let loaded: Promise<Modules> | undefined;

async function loadModules(): Promise<Modules> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const examplesName = `.fit-check-examples-${suffix}.mjs`;
  const libName = `.fit-check-lib-${suffix}.mjs`;
  const fitTryInlineStubName = `.fit-check-fittryinline-${suffix}.mjs`;
  const componentName = `.fit-check-view-${suffix}.mjs`;
  const examplesFile = fileURLToPath(
    new URL(`./${examplesName}`, import.meta.url),
  );
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const fitTryInlineStubFile = fileURLToPath(
    new URL(`./${fitTryInlineStubName}`, import.meta.url),
  );
  const componentFile = fileURLToPath(
    new URL(`./${componentName}`, import.meta.url),
  );
  const examplesSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const libSource = read("../src/lib/fit-check.ts")
    .replace(
      /from\s+"\.\/home-projects"/,
      'from "../src/lib/home-projects.ts"',
    )
    .replace(
      /from\s+"\.\/portfolio-examples"/,
      `from "./${examplesName}"`,
    );
  const componentSource = rewriteAtAliases(
    read("../src/components/portfolio/FitCheck.tsx"),
    {
      "@/lib/fit-check": `./${libName}`,
      "@/components/portfolio/FitTryInline": `./${fitTryInlineStubName}`,
    },
  );
  const fitTryInlineStubSource = [
    'import { createElement } from "react";',
    "export function FitTryInline(props) {",
    '  return createElement("div", { "data-inline-try": props.projectId });',
    "}",
    "",
  ].join("\n");
  writeFileSync(examplesFile, transpile(examplesSource, "portfolio-examples.ts"));
  writeFileSync(libFile, transpile(libSource, "fit-check.ts"));
  writeFileSync(fitTryInlineStubFile, fitTryInlineStubSource);
  writeFileSync(componentFile, transpile(componentSource, "FitCheck.tsx"));
  try {
    const examples = (await import(
      pathToFileURL(examplesFile).href
    )) as ExamplesLib;
    const lib = (await import(pathToFileURL(libFile).href)) as FitLib;
    const components = (await import(
      pathToFileURL(componentFile).href
    )) as FitComponents;
    return { lib, examples, components };
  } finally {
    rmSync(examplesFile, { force: true });
    rmSync(libFile, { force: true });
    rmSync(fitTryInlineStubFile, { force: true });
    rmSync(componentFile, { force: true });
  }
}

function modules(): Promise<Modules> {
  loaded ??= loadModules();
  return loaded;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("the fit check is three labelled questions with native radio inputs", async () => {
  const { lib, components } = await modules();
  assert.equal(lib.FIT_CHECK_QUESTIONS.length, 3);
  assert.deepEqual(
    lib.FIT_CHECK_QUESTIONS.map((question) => question.id),
    ["need", "material", "readiness"],
  );
  const markup = renderToStaticMarkup(createElement(components.FitCheck));
  assert.equal(markup.match(/<fieldset\b/g)?.length, 3);
  assert.equal(markup.match(/<legend\b/g)?.length, 3);
  const inputCount = lib.FIT_CHECK_QUESTIONS.reduce(
    (count, question) => count + question.options.length,
    0,
  );
  assert.equal(markup.match(/type="radio"/g)?.length, inputCount);
  for (const question of lib.FIT_CHECK_QUESTIONS) {
    assert.ok(question.prompt.length > 0);
    assert.ok(markup.includes(question.prompt));
    assert.ok(question.options.length >= 3);
    assert.match(markup, new RegExp(`name="${question.id}"`));
    for (const option of question.options) {
      assert.ok(option.label.length > 0);
      assert.ok(markup.includes(option.label));
      assert.match(
        markup,
        new RegExp(`value="${escapeRegExp(option.value)}"`),
      );
    }
  }
  assert.doesNotMatch(markup, /Open the example/);
  assert.doesNotMatch(markup, /Write about/);
});

test("the recognisable need paths land on their matching product proof", async () => {
  const { lib } = await modules();
  const cases = [
    {
      answers: { need: "play-decide", material: "board", readiness: "live" },
      projectId: "tic-tac-toe",
    },
    {
      answers: { need: "play-decide", material: "cards", readiness: "live" },
      projectId: "gambit-deck",
    },
    {
      answers: { need: "understand-ai", material: "usage", readiness: "building" },
      projectId: "burned",
    },
    {
      answers: { need: "understand-ai", material: "evidence", readiness: "building" },
      projectId: "benxer",
    },
    {
      answers: { need: "understand-ai", material: "judgement", readiness: "building" },
      projectId: "triail",
    },
    {
      answers: { need: "publish-scan", material: "surface", readiness: "building" },
      projectId: "qart",
    },
    {
      answers: { need: "build-pieces", material: "surface", readiness: "prototype" },
      projectId: "bloxs",
    },
    {
      answers: { need: "talk-safely", material: "conversation", readiness: "building" },
      projectId: "linkup",
    },
    {
      answers: { need: "measure-service", material: "service", readiness: "building" },
      projectId: "putarenfe",
    },
  ] as const;
  for (const entry of cases) {
    const recommendation = lib.recommendFit(entry.answers);
    assert.equal(
      recommendation.projectId,
      entry.projectId,
      `${JSON.stringify(entry.answers)} must recommend ${entry.projectId}`,
    );
  }
});

test("every answer combination recommends a catalogue example", async () => {
  const { lib, examples } = await modules();
  const questions = Object.fromEntries(
    lib.FIT_CHECK_QUESTIONS.map((question) => [
      question.id,
      question.options.map((option) => option.value),
    ]),
  ) as Record<keyof FitAnswers, readonly string[]>;
  const exampleIds = new Set(
    examples.PORTFOLIO_EXAMPLES.map((example) => example.projectId),
  );
  let combinations = 0;
  for (const need of questions.need) {
    for (const material of questions.material) {
      for (const readiness of questions.readiness) {
        combinations += 1;
        const recommendation = lib.recommendFit({ need, material, readiness });
        assert.ok(
          exampleIds.has(recommendation.projectId),
          `${need}/${material}/${readiness} recommended ${recommendation.projectId}, which has no example`,
        );
        assert.ok(
          HOME_PROJECTS.some((project) => project.id === recommendation.projectId),
          `${recommendation.projectId} must be advertised`,
        );
      }
    }
  }
  assert.equal(
    combinations,
    questions.need.length * questions.material.length * questions.readiness.length,
  );
  assert.ok(combinations > 0);
});

test("recommendations carry only catalogue facts and doors that exist", async () => {
  const { lib, examples } = await modules();
  const questions = Object.fromEntries(
    lib.FIT_CHECK_QUESTIONS.map((question) => [
      question.id,
      question.options.map((option) => option.value),
    ]),
  ) as Record<keyof FitAnswers, readonly string[]>;
  const seen = new Set<string>();
  for (const need of questions.need) {
    for (const material of questions.material) {
      for (const readiness of questions.readiness) {
        const recommendation = lib.recommendFit({ need, material, readiness });
        seen.add(recommendation.projectId);
        const project = HOME_PROJECTS.find(
          (entry) => entry.id === recommendation.projectId,
        );
        assert.ok(project, `${recommendation.projectId} must be in HOME_PROJECTS`);
        const example = examples.portfolioExampleFor(recommendation.projectId);
        assert.ok(example, `${recommendation.projectId} must have an example`);
        assert.equal(recommendation.projectName, project.name);
        assert.equal(recommendation.category, project.category);
        assert.equal(recommendation.status, project.status);
        assert.equal(recommendation.description, project.description);
        assert.equal(recommendation.action, example.action);
        assert.equal(recommendation.exampleHref, example.href);
        assert.equal(recommendation.caseHref, project.href);
        assert.ok(recommendation.exampleHref.endsWith("#example"));
        assert.equal(
          recommendation.liveHref,
          project.live ? liveUrlFor(project.id) : null,
          `${project.id}: a live door exists only when the catalogue record has one`,
        );
      }
    }
  }
  assert.ok(seen.size >= 5, "the answer space should not collapse onto one or two products");
});

test("the studio letter door uses the contact topic fragment the form already parses", async () => {
  const { lib } = await modules();
  const recommendation = lib.recommendFit({
    need: "understand-ai",
    material: "usage",
    readiness: "building",
  });
  const url = new URL(recommendation.contactHref, "http://localhost:3080");
  assert.equal(url.pathname, "/");
  assert.equal(url.search, "");
  assert.equal(url.hash, `#contact?interest=${recommendation.projectId}`);
  assert.deepEqual(
    parseContactLocation(
      { search: url.search, hash: url.hash },
      contactFormSchema.shape.interest,
    ),
    { contact: true, interest: recommendation.projectId },
  );
});

test("unknown or incomplete answer values fall back to the first catalogue product explicitly", async () => {
  const { lib } = await modules();
  const first = HOME_PROJECTS[0];
  assert.ok(first);
  const recommendation = lib.recommendFit({
    need: "not-a-need",
    material: "not-a-material",
    readiness: "not-a-readiness",
  });
  assert.equal(recommendation.projectId, first.id);
  assert.equal(recommendation.caseHref, first.href);
});

test("the result panel offers the example, case, live and studio doors without scores", async () => {
  const { lib, components } = await modules();
  for (const project of HOME_PROJECTS) {
    const exampleOnlyAnswers = {
      "tic-tac-toe": { need: "play-decide", material: "board", readiness: "live" },
      "gambit-deck": { need: "play-decide", material: "cards", readiness: "live" },
      burned: { need: "understand-ai", material: "usage", readiness: "building" },
      benxer: { need: "understand-ai", material: "evidence", readiness: "building" },
      triail: { need: "understand-ai", material: "judgement", readiness: "building" },
      qart: { need: "publish-scan", material: "surface", readiness: "building" },
      bloxs: { need: "build-pieces", material: "surface", readiness: "prototype" },
      linkup: { need: "talk-safely", material: "conversation", readiness: "building" },
      putarenfe: { need: "measure-service", material: "service", readiness: "building" },
    } as const;
    const recommendation = lib.recommendFit(exampleOnlyAnswers[project.id as keyof typeof exampleOnlyAnswers]);
    assert.equal(recommendation.projectId, project.id);
    const markup = renderToStaticMarkup(
      createElement(components.FitRecommendationPanel, { recommendation }),
    );
    assert.ok(markup.includes(recommendation.projectName));
    assert.ok(markup.includes(recommendation.description));
    assert.ok(markup.includes(recommendation.action));
    assert.ok(
      markup.includes(`data-inline-try="${recommendation.projectId}"`),
      "the panel must mount the inline try for the recommended project",
    );
    assert.match(markup, new RegExp(`href="${escapeRegExp(recommendation.exampleHref)}"`));
    assert.match(markup, new RegExp(`href="${escapeRegExp(recommendation.caseHref)}"`));
    assert.match(markup, new RegExp(`href="${escapeRegExp(recommendation.contactHref)}"`));
    assert.match(markup, /Open the example/);
    assert.match(markup, /Read the case/);
    assert.match(markup, new RegExp(`Write about ${escapeRegExp(recommendation.projectName)}`));
    if (recommendation.liveHref) {
      assert.match(markup, new RegExp(`href="${escapeRegExp(recommendation.liveHref)}"`));
      assert.match(markup, /Open the live beta/);
    } else {
      assert.doesNotMatch(markup, /Open the live beta/);
    }
    assert.doesNotMatch(markup, /match score|fit score|compatibility|recommendation score/i);
    assert.doesNotMatch(markup, /%/);
  }
});

test("fit-check is a pure module and the component avoids colour literals", async () => {
  const libSource = read("../src/lib/fit-check.ts");
  assert.doesNotMatch(libSource, /\bwindow\b|\bdocument\b|\buseState\b|\buseEffect\b/);
  assert.doesNotMatch(libSource, /console\.log/);
  const componentSource = read("../src/components/portfolio/FitCheck.tsx");
  assert.doesNotMatch(
    componentSource,
    /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\boklch\(|\bhsla?\(/,
  );
  assert.match(componentSource, /type="radio"/);
  assert.match(componentSource, /<fieldset/);
  assert.match(componentSource, /<legend/);
  assert.match(componentSource, /aria-live="polite"/);
});

test("fit-check helper copy sits above the contrast floor and below the answer labels", async () => {
  const { lib, components } = await modules();
  const treatments = (markup: string) =>
    [...markup.matchAll(/text-foreground\/(\d+)/g)].map((match) =>
      Number(match[1]),
    );
  const markup = renderToStaticMarkup(createElement(components.FitCheck));
  const status = markup.match(/<p[^>]*role="status"[^>]*class="([^"]*)"/);
  assert.ok(status, "the fit check must keep its polite status line");
  const statusTreatment = Number(
    /text-foreground\/(\d+)/.exec(status[1] ?? "")?.[1],
  );
  assert.ok(
    statusTreatment >= 70,
    `status helper copy must sit above the 60% contrast floor, got ${statusTreatment}%`,
  );
  assert.ok(
    treatments(markup).length > 0 &&
      treatments(markup).every((value) => value >= 70),
    "no rendered fit-check text may fall below the raised helper floor",
  );
  assert.ok(
    treatments(markup).includes(80),
    "answer labels must keep their stronger treatment above the helpers",
  );
  assert.ok(
    statusTreatment < 80,
    "helper copy must remain visually subordinate to the answer labels",
  );
  const recommendation = lib.recommendFit({
    need: "capture-plan",
    material: "information",
    readiness: "building",
  });
  const panel = renderToStaticMarkup(
    createElement(components.FitRecommendationPanel, { recommendation }),
  );
  assert.ok(
    treatments(panel).every((value) => value >= 70),
    "recommendation secondary copy must also clear the helper floor",
  );
});

test("the portfolio index shows the work first, then the fit check above the examples index", () => {
  const view = read("../src/components/portfolio/PortfolioListView.tsx");
  assert.match(
    view,
    /import \{ FitCheck \} from "@\/components\/portfolio\/FitCheck";/,
  );
  assert.equal(view.match(/<FitCheck \/>/g)?.length, 1);
  const fitAt = view.indexOf("<FitCheck />");
  const examplesAt = view.indexOf("<PortfolioExamplesNav />");
  assert.ok(fitAt >= 0, "the fit check must be mounted");
  assert.ok(examplesAt > fitAt, "the fit check must sit above the examples index");
  const listAt = view.indexOf('<section className="portfolio-list-page__list"');
  const rowsAt = view.indexOf('<ul ref={itemsRef}');
  assert.ok(fitAt > listAt, "the fit check belongs to the portfolio list section");
  assert.ok(fitAt > rowsAt, "the project rows come before the fit check");
});
