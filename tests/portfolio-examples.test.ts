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
  const tryLinkName = `.try-link-stub-${suffix}.mjs`;
  const viewName = `.portfolio-examples-view-${suffix}.mjs`;
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const tryLinkFile = fileURLToPath(
    new URL(`./${tryLinkName}`, import.meta.url),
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
  writeFileSync(
    tryLinkFile,
    "export function TryLink() { return null; }\n",
  );
  const componentSource = read(
    "../src/components/portfolio/PortfolioExamples.tsx",
  )
    .replace(
      /from\s+"@\/lib\/portfolio-examples"/,
      `from "./${libName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryLink"/,
      `from "./${tryLinkName}"`,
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
    rmSync(tryLinkFile, { force: true });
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
    action: "make the fourth move",
    href: "/portfolio/tic-tac-toe-disappear#example",
  },
  {
    id: "gambit-deck",
    name: "Gambit Deck",
    action: "play a card",
    href: "/portfolio/gambit-deck#example",
  },
  {
    id: "burned",
    name: "Burned",
    action: "burn a word",
    href: "/portfolio/burned#example",
  },
  {
    id: "benxer",
    name: "Benxer",
    action: "choose what matters",
    href: "/portfolio/benxer#example",
  },
  {
    id: "triail",
    name: "Triail",
    action: "pick the right answer",
    href: "/portfolio/triail#example",
  },
  {
    id: "qart",
    name: "QArt",
    action: "scan a painting",
    href: "/portfolio/qart#example",
  },
  {
    id: "bloxs",
    name: "Bloxs",
    action: "approve a change",
    href: "/portfolio/bloxs#example",
  },
  {
    id: "linkup",
    name: "LinkUp",
    action: "meet a stranger",
    href: "/portfolio/linkup#example",
  },
  {
    id: "putarenfe",
    name: "Puta Renfe",
    action: "send a train",
    href: "/portfolio/putarenfe#example",
  },
] as const;

test("the ordered examples resolve names and hrefs from the catalogue", async () => {
  const { lib } = await modules();
  assert.equal(lib.PORTFOLIO_EXAMPLES.length, 9);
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
    lib.PORTFOLIO_EXAMPLES[8]?.href,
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
      assert.equal(current.next.href, "/#projects");
      assert.equal(current.next.href, lib.PORTFOLIO_EXAMPLES_INDEX_HREF);
      assert.equal(current.next.projectId, null);
      assert.match(current.next.label, /back/i);
      assert.match(current.next.label, /projects/i);
      assert.ok(
        !lib.PORTFOLIO_EXAMPLES.some(
          (example) => example.href === current?.next.href,
        ),
      );
    }
  }
  assert.deepEqual([...visited], lib.PORTFOLIO_EXAMPLES.map((e) => e.href));
});

test("each rendered continuation points to the next example or back to the index", async () => {
  const { components } = await modules();
  const cases = [
    {
      projectId: "tic-tac-toe",
      href: "/portfolio/gambit-deck#example",
      name: "Gambit Deck",
      action: "play a card",
    },
    {
      projectId: "gambit-deck",
      href: "/portfolio/burned#example",
      name: "Burned",
      action: "burn a word",
    },
    {
      projectId: "burned",
      href: "/portfolio/benxer#example",
      name: "Benxer",
      action: "choose what matters",
    },
    {
      projectId: "benxer",
      href: "/portfolio/triail#example",
      name: "Triail",
      action: "pick the right answer",
    },
    {
      projectId: "triail",
      href: "/portfolio/qart#example",
      name: "QArt",
      action: "scan a painting",
    },
    {
      projectId: "qart",
      href: "/portfolio/bloxs#example",
      name: "Bloxs",
      action: "approve a change",
    },
    {
      projectId: "bloxs",
      href: "/portfolio/linkup#example",
      name: "LinkUp",
      action: "meet a stranger",
    },
    {
      projectId: "linkup",
      href: "/portfolio/putarenfe#example",
      name: "Puta Renfe",
      action: "send a train",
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
    assert.equal(anchors.length, 1);
    const next = anchors[0];
    assert.ok(next, `${entry.projectId} must render one continuation link`);
    assert.equal(next[1], entry.href);
    const text = next[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    assert.ok(text.includes(entry.name), `continuation names ${entry.name}`);
    assert.ok(text.includes(entry.action), `continuation names ${entry.action}`);
  }
  const returnMarkup = renderToStaticMarkup(
    createElement(components.PortfolioExampleContinuation, {
      exampleId: "putarenfe",
    }),
  );
  const returnAnchors = [
    ...returnMarkup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ];
  assert.equal(returnAnchors.length, 1);
  const returnAnchor = returnAnchors[0];
  assert.ok(returnAnchor);
  assert.equal(returnAnchor[1], "/#projects");
  const returnText = returnAnchor[2]
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  assert.match(returnText, /back/i);
  assert.match(returnText, /projects/i);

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
