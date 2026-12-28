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
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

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
  portfolioExampleFor: (projectId: string) => Example | undefined;
}

interface ExamplesView {
  PortfolioExampleContinuation: (props: {
    exampleId: string;
  }) => React.ReactNode;
  TryWriteLink: (props: { exampleId: string }) => React.ReactNode;
}

function transpileSource(source: string, fileName: string): string {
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
let loaded: Promise<{ lib: ExamplesLib; view: ExamplesView }> | undefined;

async function loadModules(): Promise<{ lib: ExamplesLib; view: ExamplesView }> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const libName = `.try-write-mount-lib-${suffix}.mjs`;
  const stubName = `.try-write-mount-stub-${suffix}.mjs`;
  const tryLinkStubName = `.try-write-mount-try-link-stub-${suffix}.mjs`;
  const viewName = `.try-write-mount-view-${suffix}.mjs`;
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const stubFile = fileURLToPath(new URL(`./${stubName}`, import.meta.url));
  const tryLinkStubFile = fileURLToPath(
    new URL(`./${tryLinkStubName}`, import.meta.url),
  );
  const viewFile = fileURLToPath(new URL(`./${viewName}`, import.meta.url));
  const libSource = read("src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  writeFileSync(libFile, transpileSource(libSource, "portfolio-examples.ts"));
  writeFileSync(stubFile, "export function TryTakeaway() { return null; }\n");
  writeFileSync(
    tryLinkStubFile,
    "export function TryLink() { return null; }\n",
  );
  const viewSource = read("src/components/portfolio/PortfolioExamples.tsx")
    .replace(/from\s+"@\/lib\/portfolio-examples"/, `from "./${libName}"`)
    .replace(
      /from\s+"@\/components\/portfolio\/TryLink"/,
      `from "./${tryLinkStubName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryTakeaway"/,
      `from "./${stubName}"`,
    );
  writeFileSync(
    viewFile,
    transpileSource(viewSource, "PortfolioExamples.tsx"),
  );
  try {
    const lib = (await import(pathToFileURL(libFile).href)) as ExamplesLib;
    const view = (await import(pathToFileURL(viewFile).href)) as ExamplesView;
    return { lib, view };
  } finally {
    rmSync(libFile, { force: true });
    rmSync(stubFile, { force: true });
    rmSync(tryLinkStubFile, { force: true });
    rmSync(viewFile, { force: true });
  }
}

function modules(): Promise<{ lib: ExamplesLib; view: ExamplesView }> {
  loaded ??= loadModules();
  return loaded;
}

function anchorsIn(markup: string) {
  return [
    ...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ];
}

function plainText(fragment: string): string {
  return fragment.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

const PAGE_PATHS: Record<string, string> = {
  "tic-tac-toe": "src/app/portfolio/tic-tac-toe-disappear/page.tsx",
  "gambit-deck": "src/app/portfolio/gambit-deck/page.tsx",
  burned: "src/app/portfolio/burned/page.tsx",
  benxer: "src/app/portfolio/benxer/page.tsx",
  triail: "src/app/portfolio/triail/page.tsx",
  qart: "src/app/portfolio/qart/page.tsx",
  bloxs: "src/app/portfolio/bloxs/page.tsx",
  linkup: "src/app/portfolio/linkup/page.tsx",
  putarenfe: "src/app/portfolio/putarenfe/page.tsx",
};

const ARCHIVED_PAGE_PATHS = [
  "src/app/portfolio/aitlas/page.tsx",
  "src/app/portfolio/pond/page.tsx",
  "src/app/portfolio/restauramanager/page.tsx",
  "src/app/portfolio/guidetours/page.tsx",
  "src/app/portfolio/financehub/page.tsx",
  "src/app/portfolio/pickstracker/page.tsx",
  "src/app/portfolio/onetomany/page.tsx",
  "src/app/portfolio/opengovern/page.tsx",
] as const;

test("TryWriteLink renders one write anchor per advertised example id and rejects unknown ids", async () => {
  const { lib, view } = await modules();
  const ids = HOME_PROJECTS.map((project) => project.id);
  assert.deepEqual(ids, Object.keys(PAGE_PATHS));

  for (const project of HOME_PROJECTS) {
    const markup = renderToStaticMarkup(
      createElement(view.TryWriteLink, { exampleId: project.id }),
    );
    const anchors = anchorsIn(markup);
    assert.equal(anchors.length, 1, `${project.id} must render one anchor`);
    const anchor = anchors[0];
    assert.ok(anchor);
    assert.equal(
      anchor[1].replace(/&amp;/g, "&"),
      `/#contact?interest=${project.id}&tried=${project.id}`,
      `${project.id} href must carry interest and tried`,
    );
    const text = plainText(anchor[2]);
    assert.ok(
      text.includes(`Write about ${project.name}`),
      `${project.id} label must name the project`,
    );
    const example = lib.portfolioExampleFor(project.id);
    assert.ok(example);
  }

  const unknown = renderToStaticMarkup(
    createElement(view.TryWriteLink, { exampleId: "not-a-real-example" }),
  );
  assert.equal(unknown, "");
});

test("PortfolioExampleContinuation renders no tried= anchor for advertised examples", async () => {
  const { view } = await modules();
  for (const project of HOME_PROJECTS) {
    const markup = renderToStaticMarkup(
      createElement(view.PortfolioExampleContinuation, {
        exampleId: project.id,
      }),
    );
    const anchors = anchorsIn(markup);
    assert.equal(
      anchors.length,
      1,
      `${project.id} continuation must render only the next link`,
    );
    assert.ok(
      !markup.includes("tried="),
      `${project.id} continuation must not render a tried= anchor`,
    );
    assert.ok(
      !markup.includes("Write about"),
      `${project.id} continuation must not render the write link`,
    );
  }
});

test("advertised case pages mount TryWriteLink once after the continuation; archived pages do not", () => {
  for (const project of HOME_PROJECTS) {
    const path = PAGE_PATHS[project.id];
    assert.ok(path, `${project.id} must have a page path`);
    const source = read(path);
    const mount = `<TryWriteLink exampleId="${project.id}" />`;
    const continuation = `<PortfolioExampleContinuation exampleId="${project.id}" />`;
    assert.equal(
      source.split(mount).length - 1,
      1,
      `${project.id} must mount TryWriteLink exactly once`,
    );
    const continuationIndex = source.indexOf(continuation);
    const mountIndex = source.indexOf(mount);
    assert.ok(continuationIndex >= 0, `${project.id} must keep the continuation`);
    assert.ok(mountIndex > continuationIndex, `${project.id} mount must follow continuation`);
    const sectionStart = source.indexOf('<ProjectSection id="example"');
    const sectionEnd = source.indexOf("</ProjectSection>", sectionStart);
    assert.ok(sectionStart >= 0 && sectionEnd > sectionStart, `${project.id} must have an example section`);
    const section = source.slice(sectionStart, sectionEnd);
    assert.equal(section.split(mount).length - 1, 1, `${project.id} mount must be in the example section`);
  }

  assert.deepEqual(
    ARCHIVED_PROJECTS.map((project) => project.id).sort(),
    [
      "aitlas",
      "financehub",
      "guidetours",
      "onetomany",
      "opengovern",
      "pickstracker",
      "pond",
      "restauramanager",
    ],
  );
  for (const path of ARCHIVED_PAGE_PATHS) {
    const source = read(path);
    assert.doesNotMatch(source, /TryWriteLink/);
    assert.doesNotMatch(source, /PortfolioExampleContinuation/);
  }
});
