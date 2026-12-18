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
import { ARCHIVED_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface ExampleNext {
  readonly projectId: string | null;
  readonly projectName: string | null;
  readonly action: string | null;
  readonly href: string;
  readonly label: string;
}

interface Example {
  readonly projectId: string;
  readonly projectName: string;
  readonly action: string;
  readonly href: string;
  readonly next: ExampleNext;
}

interface ExamplesLib {
  PORTFOLIO_EXAMPLES: readonly Example[];
  PORTFOLIO_EXAMPLES_INDEX_HREF: string;
  portfolioExampleFor: (projectId: string) => Example | undefined;
}

interface ExamplesComponents {
  PortfolioExamplesNav: () => React.ReactNode;
  PortfolioExampleContinuation: (props: {
    exampleId: string;
  }) => React.ReactNode;
}

let moduleCounter = 0;
let loaded:
  | Promise<{ lib: ExamplesLib; components: ExamplesComponents }>
  | undefined;

async function loadExamplesModules(): Promise<{
  lib: ExamplesLib;
  components: ExamplesComponents;
}> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const libName = `.portfolio-examples-lib-${suffix}.mjs`;
  const takeawayLibName = `.try-takeaway-lib-${suffix}.mjs`;
  const letterLibName = `.try-letter-brief-lib-${suffix}.mjs`;
  const takeawayName = `.try-takeaway-view-${suffix}.mjs`;
  const viewName = `.portfolio-examples-view-${suffix}.mjs`;
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const takeawayLibFile = fileURLToPath(
    new URL(`./${takeawayLibName}`, import.meta.url),
  );
  const letterLibFile = fileURLToPath(
    new URL(`./${letterLibName}`, import.meta.url),
  );
  const takeawayFile = fileURLToPath(
    new URL(`./${takeawayName}`, import.meta.url),
  );
  const viewFile = fileURLToPath(new URL(`./${viewName}`, import.meta.url));
  const libSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const libTranspiled = transpileModule(libSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "portfolio-examples.ts",
  }).outputText;
  writeFileSync(libFile, libTranspiled);
  const takeawayLibSource = read("../src/lib/try-takeaway.ts")
    .replace(
      /from\s+"\.\/home-projects"/,
      'from "../src/lib/home-projects.ts"',
    )
    .replace(
      /from\s+"\.\/portfolio-examples"/,
      `from "./${libName}"`,
    );
  const takeawayLibTranspiled = transpileModule(takeawayLibSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "try-takeaway.ts",
  }).outputText;
  writeFileSync(takeawayLibFile, takeawayLibTranspiled);
  const letterLibSource = read("../src/lib/try-letter-brief.ts").replace(
    /from\s+"\.\/try-takeaway"/,
    `from "./${takeawayLibName}"`,
  );
  const letterLibTranspiled = transpileModule(letterLibSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "try-letter-brief.ts",
  }).outputText;
  writeFileSync(letterLibFile, letterLibTranspiled);
  const takeawaySource = read(
    "../src/components/portfolio/TryTakeaway.tsx",
  )
    .replace(
      /from\s+"@\/lib\/try-takeaway"/,
      `from "./${takeawayLibName}"`,
    )
    .replace(
      /from\s+"@\/lib\/try-letter-brief"/,
      `from "./${letterLibName}"`,
    );
  const takeawayTranspiled = transpileModule(takeawaySource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "TryTakeaway.tsx",
  }).outputText;
  writeFileSync(takeawayFile, takeawayTranspiled);
  const componentSource = read(
    "../src/components/portfolio/PortfolioExamples.tsx",
  )
    .replace(
      /from\s+"@\/lib\/portfolio-examples"/,
      `from "./${libName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryTakeaway"/,
      `from "./${takeawayName}"`,
    );
  const componentTranspiled = transpileModule(componentSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "PortfolioExamples.tsx",
  }).outputText;
  writeFileSync(viewFile, componentTranspiled);
  try {
    const lib = (await import(pathToFileURL(libFile).href)) as ExamplesLib;
    const components = (await import(
      pathToFileURL(viewFile).href
    )) as ExamplesComponents;
    return { lib, components };
  } finally {
    rmSync(libFile, { force: true });
    rmSync(takeawayLibFile, { force: true });
    rmSync(letterLibFile, { force: true });
    rmSync(takeawayFile, { force: true });
    rmSync(viewFile, { force: true });
  }
}

function modules(): Promise<{ lib: ExamplesLib; components: ExamplesComponents }> {
  loaded ??= loadExamplesModules();
  return loaded;
}

const ORDER = [
  {
    id: "tic-tac-toe",
    name: "Tic-Tac-Toe",
    action: "choose the fourth move",
    href: "/portfolio/tic-tac-toe-disappear#example",
  },
  {
    id: "gambit-deck",
    name: "Gambit Deck",
    action: "draw a card",
    href: "/portfolio/gambit-deck#example",
  },
  {
    id: "pond",
    name: "Pond",
    action: "move a saved note",
    href: "/portfolio/pond#example",
  },
  {
    id: "qart",
    name: "QArt",
    action: "check a print size",
    href: "/portfolio/qart#example",
  },
  {
    id: "bloxs",
    name: "Bloxs",
    action: "inspect a provenance record",
    href: "/portfolio/bloxs#example",
  },
  {
    id: "putarenfe",
    name: "Renfe",
    action: "check a delay",
    href: "/portfolio/putarenfe#example",
  },
] as const;

test("the ordered examples resolve names and hrefs from the catalogue", async () => {
  const { lib } = await modules();
  assert.equal(lib.PORTFOLIO_EXAMPLES.length, 6);
  assert.deepEqual(
    lib.PORTFOLIO_EXAMPLES.map((example) => example.projectId),
    ORDER.map((entry) => entry.id),
  );
  assert.deepEqual(
    lib.PORTFOLIO_EXAMPLES.map((example) => example.action),
    ORDER.map((entry) => entry.action),
  );
  for (const [index, expected] of ORDER.entries()) {
    const example = lib.PORTFOLIO_EXAMPLES[index];
    assert.ok(example);
    const project = HOME_PROJECTS.find((item) => item.id === expected.id);
    assert.ok(project, `${expected.id} must be in HOME_PROJECTS`);
    assert.equal(example.projectName, project.name);
    assert.equal(example.projectName, expected.name);
    assert.equal(example.action, expected.action);
    assert.equal(example.href, `${project.href}#example`);
    assert.equal(example.href, expected.href);
    assert.equal(lib.portfolioExampleFor(expected.id), example);
  }
  assert.equal(
    lib.PORTFOLIO_EXAMPLES[0]?.href,
    "/portfolio/tic-tac-toe-disappear#example",
    "the game slug does not match its catalogue id",
  );
  assert.equal(
    lib.PORTFOLIO_EXAMPLES[5]?.href,
    "/portfolio/putarenfe#example",
  );
  const exampleIds = new Set(
    lib.PORTFOLIO_EXAMPLES.map((example) => example.projectId),
  );
  const nonExamples = HOME_PROJECTS.filter(
    (project) => !ORDER.some((entry) => entry.id === project.id),
  );
  assert.deepEqual(
    nonExamples,
    [],
    "every advertised project must have an example",
  );
  for (const project of ARCHIVED_PROJECTS) {
    assert.equal(lib.portfolioExampleFor(project.id), undefined);
    assert.ok(!exampleIds.has(project.id));
  }
});

test("following each next destination walks the sequence to the index without duplicates or dead ends", async () => {
  const { lib } = await modules();
  const visited = new Set<string>();
  let current = lib.PORTFOLIO_EXAMPLES[0];
  assert.ok(current);
  for (let step = 0; step < lib.PORTFOLIO_EXAMPLES.length; step += 1) {
    assert.ok(current);
    assert.ok(!visited.has(current.href), `${current.href} is a duplicate stop`);
    visited.add(current.href);
    assert.notEqual(current.next.href, current.href);
    assert.ok(!visited.has(current.next.href));
    if (step < lib.PORTFOLIO_EXAMPLES.length - 1) {
      const next = lib.PORTFOLIO_EXAMPLES.find(
        (example) => example.href === current?.next.href,
      );
      assert.ok(next, `next destination ${current.next.href} must exist`);
      assert.equal(current.next.projectId, next.projectId);
      assert.equal(current.next.projectName, next.projectName);
      assert.equal(current.next.action, next.action);
      assert.match(current.next.label, new RegExp(next.projectName));
      assert.match(current.next.label, new RegExp(next.action));
      current = next;
    } else {
      assert.equal(current.next.href, "/portfolio#examples");
      assert.equal(current.next.href, lib.PORTFOLIO_EXAMPLES_INDEX_HREF);
      assert.equal(current.next.projectId, null);
      assert.match(current.next.label, /back/i);
      assert.match(current.next.label, /examples/i);
      assert.ok(
        !lib.PORTFOLIO_EXAMPLES.some(
          (example) => example.href === current?.next.href,
        ),
      );
    }
  }
  assert.deepEqual([...visited], lib.PORTFOLIO_EXAMPLES.map((e) => e.href));
});

interface CssRule {
  readonly media: string | null;
  readonly selector: string;
  readonly body: string;
}

function cssRules(css: string, media: string | null = null): CssRule[] {
  const rules: CssRule[] = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open === -1) break;
    const selector = css.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth += 1;
      else if (css[j] === "}") depth -= 1;
      j += 1;
    }
    const body = css.slice(open + 1, j - 1);
    if (body.includes("{")) rules.push(...cssRules(body, selector));
    else rules.push({ media, selector, body });
    i = j;
  }
  return rules;
}

const CSS_RULES = cssRules(
  read("../src/app/globals.css").replace(/\/\*[\s\S]*?\*\//g, ""),
);

function rem(value: string): number {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)rem$/);
  assert.ok(match, `${value} must be a rem length`);
  return Number(match[1]);
}

function rowMainBody(media: (value: string | null) => boolean): string {
  const rule = CSS_RULES.find(
    (candidate) =>
      candidate.selector === ".portfolio-list-page__row-main" &&
      media(candidate.media) &&
      /grid-template-columns\s*:/.test(candidate.body),
  );
  assert.ok(rule, "the work list row grid must be declared");
  return rule.body;
}

function firstTrack(body: string): number {
  const declaration = body.match(/grid-template-columns\s*:\s*([^;]+)/);
  assert.ok(declaration);
  return rem(declaration[1].trim().split(/\s+/)[0] ?? "");
}

function columnGap(body: string): number {
  const gap = body.match(/(?:^|;)\s*gap\s*:\s*([^;]+)/);
  if (gap) {
    const parts = (gap[1] ?? "").trim().split(/\s+/);
    return rem(parts.length > 1 ? (parts[1] ?? "") : (parts[0] ?? ""));
  }
  const column = body.match(/column-gap\s*:\s*([^;]+)/);
  assert.ok(column, "the work list row must declare its column gap");
  return rem(column[1] ?? "");
}

const WORK_LIST_NAME_INSET = {
  phone:
    firstTrack(rowMainBody((media) => media === "@media (max-width: 767px)")) +
    columnGap(rowMainBody((media) => media === null)),
  desktop: (() => {
    const desktop = rowMainBody(
      (media) => media === "@media (min-width: 768px)",
    );
    return firstTrack(desktop) + columnGap(desktop);
  })(),
};

function bracketTrack(token: string): string {
  return token
    .slice(token.indexOf("[") + 1, token.lastIndexOf("]"))
    .split("_")[0] ?? "";
}

test("the action verbs sit on the work list's name inset at both widths", async () => {
  const { components } = await modules();
  const markup = renderToStaticMarkup(
    createElement(components.PortfolioExamplesNav),
  );
  const anchors = [
    ...markup.matchAll(/<a\b[^>]*class="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ].filter((anchor) =>
    (anchor[1] ?? "")
      .split(/\s+/)
      .some(
        (token) =>
          token.startsWith("grid-cols-[") ||
          token.startsWith("md:grid-cols-["),
      ),
  );
  assert.equal(anchors.length, 6);
  for (const anchor of anchors) {
    const tokens = (anchor[1] ?? "").split(/\s+/);
    const phone = tokens.find((token) => token.startsWith("grid-cols-["));
    const desktop = tokens.find((token) => token.startsWith("md:grid-cols-["));
    assert.ok(phone, "each example needs a phone grid");
    assert.ok(desktop, "each example needs a desktop grid");
    assert.equal(bracketTrack(phone), `${WORK_LIST_NAME_INSET.phone}rem`);
    assert.equal(bracketTrack(desktop), `${WORK_LIST_NAME_INSET.desktop}rem`);
    const spans = [...(anchor[2] ?? "").matchAll(/<span\b([^>]*)>/g)].map(
      (span) => span[1] ?? "",
    );
    assert.equal(spans.length, 3);
    assert.match(spans[0] ?? "", /col-start-1/);
    assert.match(spans[1] ?? "", /col-start-2/);
  }
});

test("the rendered index navigation names and links the six examples in order", async () => {
  const { components } = await modules();
  const markup = renderToStaticMarkup(
    createElement(components.PortfolioExamplesNav),
  );
  assert.match(markup, /<nav[^>]*id="examples"/);
  assert.match(markup, /aria-labelledby="portfolio-examples-title"/);
  assert.match(
    markup,
    /id="portfolio-examples-title"[^>]*>Try an example</,
  );
  assert.match(markup, /Local examples, not live products\./);
  assert.equal(markup.match(/<a\b/g)?.length, 12);
  assert.equal(
    markup.match(/<button\b/g)?.length,
    6,
    "each example row carries one copy-brief control",
  );
  assert.equal(markup.match(/Copy brief/g)?.length, 6);
  assert.equal(markup.match(/Add to my letter/g)?.length, 6);
  assert.doesNotMatch(markup, /<a\b[^>]*<a\b/);
  const anchors = [
    ...markup.matchAll(
      /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g,
    ),
  ];
  assert.equal(anchors.length, 12);
  const exampleAnchors = anchors.filter((anchor) =>
    (anchor[1] ?? "").startsWith("/portfolio/"),
  );
  const doorAnchors = anchors.filter((anchor) =>
    (anchor[1] ?? "").startsWith("/#contact"),
  );
  assert.equal(exampleAnchors.length, 6);
  assert.equal(doorAnchors.length, 6);
  for (const [index, expected] of ORDER.entries()) {
    const anchor = exampleAnchors[index];
    assert.ok(anchor);
    assert.equal(anchor[1], expected.href);
    const door = doorAnchors[index];
    assert.ok(door);
    assert.equal(
      door[1].replace(/&amp;/g, "&"),
      `/#contact?interest=${expected.id}&tried=${expected.id}&brief=${expected.id}`,
    );
    const text = anchor[2]
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    assert.ok(
      text.includes(expected.name),
      `link name must include ${expected.name}, got: ${text}`,
    );
    assert.ok(
      text.includes(expected.action),
      `link name must include ${expected.action}, got: ${text}`,
    );
  }
});

test("each rendered continuation points to the next example or back to the index", async () => {
  const { components } = await modules();
  const cases = [
    {
      projectId: "tic-tac-toe",
      href: "/portfolio/gambit-deck#example",
      name: "Gambit Deck",
      action: "draw a card",
    },
    {
      projectId: "gambit-deck",
      href: "/portfolio/pond#example",
      name: "Pond",
      action: "move a saved note",
    },
    {
      projectId: "pond",
      href: "/portfolio/qart#example",
      name: "QArt",
      action: "check a print size",
    },
    {
      projectId: "qart",
      href: "/portfolio/bloxs#example",
      name: "Bloxs",
      action: "inspect a provenance record",
    },
    {
      projectId: "bloxs",
      href: "/portfolio/putarenfe#example",
      name: "Renfe",
      action: "check a delay",
    },
  ] as const;
  for (const entry of cases) {
    const markup = renderToStaticMarkup(
      createElement(components.PortfolioExampleContinuation, {
        exampleId: entry.projectId,
      }),
    );
    const anchors = [
      ...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
    ];
    assert.equal(anchors.length, 2);
    const next = anchors[0];
    const write = anchors[1];
    assert.ok(next, `${entry.projectId} must render one continuation link`);
    assert.ok(write, `${entry.projectId} must render one write link`);
    assert.equal(next[1], entry.href);
    const text = next[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    assert.ok(text.includes(entry.name), `continuation names ${entry.name}`);
    assert.ok(text.includes(entry.action), `continuation names ${entry.action}`);
    assert.equal(
      write[1].replace(/&amp;/g, "&"),
      `/#contact?interest=${entry.projectId}&tried=${entry.projectId}`,
    );
    const writeText = write[2]
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const currentName = ORDER.find(
      (item) => item.id === entry.projectId,
    )?.name;
    assert.ok(currentName);
    assert.match(writeText, new RegExp(`Write about ${currentName}`));
  }
  const returnMarkup = renderToStaticMarkup(
    createElement(components.PortfolioExampleContinuation, {
      exampleId: "putarenfe",
    }),
  );
  const returnAnchors = [
    ...returnMarkup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ];
  assert.equal(returnAnchors.length, 2);
  const returnAnchor = returnAnchors[0];
  assert.ok(returnAnchor);
  assert.equal(returnAnchor[1], "/portfolio#examples");
  const returnText = returnAnchor[2]
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  assert.match(returnText, /back/i);
  assert.match(returnText, /examples/i);
  const returnWrite = returnAnchors[1];
  assert.ok(returnWrite);
  assert.equal(
    returnWrite[1].replace(/&amp;/g, "&"),
    "/#contact?interest=putarenfe&tried=putarenfe",
  );

  const nonExamples = [
    ...HOME_PROJECTS.filter(
      (project) => !ORDER.some((entry) => entry.id === project.id),
    ).map((project) => project.id),
    "aitlas",
    "unknown-project",
  ];
  for (const projectId of nonExamples) {
    const markup = renderToStaticMarkup(
      createElement(components.PortfolioExampleContinuation, { exampleId: projectId }),
    );
    assert.equal(markup, "", `${projectId} must not render a continuation`);
  }
});

test("the portfolio index places the example navigation inside the list before the rows", () => {
  const view = read("../src/components/portfolio/PortfolioListView.tsx");
  assert.match(
    view,
    /import \{ PortfolioExamplesNav \} from "@\/components\/portfolio\/PortfolioExamples";/,
  );
  assert.equal(view.match(/<PortfolioExamplesNav \/>/g)?.length, 1);
  assert.doesNotMatch(view, /PortfolioExampleContinuation/);
  assert.doesNotMatch(
    view,
    /VanishingTurn|GambitTurn|PondPreview|QArtScanCheck|BloxsProvenance|RenfeMeasurement/,
  );
  assert.match(view, /HOME_PROJECTS\.map/);
  const sectionStart = view.indexOf(
    '<section className="portfolio-list-page__list"',
  );
  assert.ok(sectionStart >= 0, "the list section must exist");
  const sectionEnd = view.indexOf("</section>", sectionStart);
  assert.ok(sectionEnd > sectionStart);
  const listSection = view.slice(sectionStart, sectionEnd);
  const navIndex = listSection.indexOf("<PortfolioExamplesNav />");
  const ulIndex = listSection.indexOf('<ul ref={itemsRef}');
  assert.ok(navIndex >= 0, "the nav must sit inside the list section");
  assert.ok(ulIndex >= 0, "the list must render its rows");
  assert.ok(
    navIndex < ulIndex,
    "the nav must render before the expanding rows list",
  );
  assert.doesNotMatch(
    listSection.slice(ulIndex),
    /PortfolioExamplesNav/,
    "the nav must not live inside the rows list",
  );
});

test("each case page provides one example target with scroll margin and its continuation around the exercise", async () => {
  const { components } = await modules();
  const pages = [
    {
      path: "../src/app/portfolio/tic-tac-toe-disappear/page.tsx",
      exercise: "VanishingTurn",
      projectId: "tic-tac-toe",
      label: "The rule",
      nextHref: "/portfolio/gambit-deck#example",
    },
    {
      path: "../src/app/portfolio/gambit-deck/page.tsx",
      exercise: "GambitTurn",
      projectId: "gambit-deck",
      label: "Try the rule",
      nextHref: "/portfolio/pond#example",
    },
    {
      path: "../src/app/portfolio/pond/page.tsx",
      exercise: "PondPreview",
      projectId: "pond",
      label: "Shape",
      nextHref: "/portfolio/qart#example",
    },
    {
      path: "../src/app/portfolio/qart/page.tsx",
      exercise: "QArtScanCheck",
      projectId: "qart",
      label: "Print check",
      nextHref: "/portfolio/bloxs#example",
    },
    {
      path: "../src/app/portfolio/bloxs/page.tsx",
      exercise: "BloxsProvenance",
      projectId: "bloxs",
      label: "Provenance",
      nextHref: "/portfolio/putarenfe#example",
    },
    {
      path: "../src/app/portfolio/putarenfe/page.tsx",
      exercise: "RenfeMeasurement",
      projectId: "putarenfe",
      label: "Method",
      nextHref: "/portfolio#examples",
    },
  ] as const;
  for (const page of pages) {
    const source = read(page.path);
    assert.match(
      source,
      /import \{ PortfolioExampleContinuation \} from "@\/components\/portfolio\/PortfolioExamples";/,
    );
    assert.equal(
      source.match(/id="example"/g)?.length,
      1,
      `${page.path} must have exactly one example target`,
    );
    const openTag = source.match(
      /<ProjectSection id="example" className="([^"]+)">/,
    );
    assert.ok(openTag, `${page.path} must mark its exercise section`);
    const scrollMargin = Number(openTag[1].match(/scroll-mt-(\d+)/)?.[1] ?? 0);
    assert.ok(
      scrollMargin * 4 >= 56,
      `${page.path} needs scroll margin to clear the navigation`,
    );
    const sectionStart = source.indexOf('<ProjectSection id="example"');
    const sectionEnd = source.indexOf("</ProjectSection>", sectionStart);
    assert.ok(sectionEnd > sectionStart);
    const section = source.slice(sectionStart, sectionEnd);
    assert.ok(section.includes(`label="${page.label}"`));
    assert.match(section, /<ProjectSectionHeader/);
    assert.match(section, /description="/);
    const exerciseTag = `<${page.exercise} />`;
    const continuationTag = `<PortfolioExampleContinuation exampleId="${page.projectId}" />`;
    assert.equal(section.split(exerciseTag).length - 1, 1);
    assert.equal(section.split(continuationTag).length - 1, 1);
    assert.ok(section.indexOf("<ProjectSectionHeader") < section.indexOf(exerciseTag));
    assert.ok(section.indexOf(exerciseTag) < section.indexOf(continuationTag));
    assert.equal(
      source.split(continuationTag).length - 1,
      1,
      `${page.path} must render one continuation`,
    );
    assert.match(source, /<ProjectCTA/);
    const markup = renderToStaticMarkup(
      createElement(components.PortfolioExampleContinuation, {
        exampleId: page.projectId,
      }),
    );
    assert.match(markup, new RegExp(`href="${page.nextHref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  }
});
