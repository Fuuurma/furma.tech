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
  TryWriteLink: (props: { example: Example }) => React.ReactNode;
}

const CASE_PAGES = HOME_PROJECTS.map((project) => ({
  exampleId: project.id,
  projectName: project.name,
  path: `src/app${project.href}/page.tsx`,
}));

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
let loaded:
  | Promise<{ lib: ExamplesLib; view: ExamplesView }>
  | undefined;

async function loadModules(): Promise<{ lib: ExamplesLib; view: ExamplesView }> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const libName = `.try-write-mount-lib-${suffix}.mjs`;
  const stubName = `.try-write-mount-stub-${suffix}.mjs`;
  const viewName = `.try-write-mount-view-${suffix}.mjs`;
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const stubFile = fileURLToPath(new URL(`./${stubName}`, import.meta.url));
  const viewFile = fileURLToPath(new URL(`./${viewName}`, import.meta.url));
  const libSource = read("src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  writeFileSync(libFile, transpileSource(libSource, "portfolio-examples.ts"));
  writeFileSync(
    stubFile,
    "export function TryTakeaway() { return null; }\n" +
      "export function TryLink() { return null; }\n",
  );
  const viewSource = read(
    "src/components/portfolio/PortfolioExamples.tsx",
  )
    .replace(
      /from\s+"@\/lib\/portfolio-examples"/,
      `from "./${libName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryTakeaway"/,
      `from "./${stubName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryLink"/,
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

test("each advertised case page mounts TryWriteLink for its example beside the continuation", () => {
  assert.equal(CASE_PAGES.length, 6);
  for (const page of CASE_PAGES) {
    const source = read(page.path);
    assert.match(
      source,
      /import \{[^}]*\bportfolioExampleFor\b[^}]*\} from "@\/lib\/portfolio-examples";/,
      `${page.path} must import portfolioExampleFor`,
    );
    assert.match(
      source,
      /import \{[^}]*\bTryWriteLink as \w+[^}]*\} from "@\/components\/portfolio\/PortfolioExamples";/,
      `${page.path} must import the shared write link`,
    );
    const fnStart = source.indexOf("function TryWriteLink(");
    const fnEnd = source.indexOf("export default function", fnStart);
    assert.ok(fnStart >= 0 && fnEnd > fnStart, `${page.path} must define TryWriteLink`);
    const fnBody = source.slice(fnStart, fnEnd);
    assert.match(
      fnBody,
      /portfolioExampleFor\(exampleId\)/,
      `${page.path} must resolve the catalogue example inside TryWriteLink`,
    );
    assert.match(
      fnBody,
      /example=\{example\}/,
      `${page.path} must hand the resolved example to the write link`,
    );
    const sectionStart = source.indexOf('<ProjectSection id="example"');
    const sectionEnd = source.indexOf("</ProjectSection>", sectionStart);
    assert.ok(
      sectionStart >= 0 && sectionEnd > sectionStart,
      `${page.path} must keep its example section`,
    );
    const section = source.slice(sectionStart, sectionEnd);
    const continuationTag = `<PortfolioExampleContinuation exampleId="${page.exampleId}" />`;
    const mountTag = `<TryWriteLink exampleId="${page.exampleId}" />`;
    assert.equal(
      section.split(continuationTag).length - 1,
      1,
      `${page.path} must render one continuation`,
    );
    assert.equal(
      section.split(mountTag).length - 1,
      1,
      `${page.path} must mount one TryWriteLink beside the continuation`,
    );
    assert.ok(
      section.indexOf(continuationTag) < section.indexOf(mountTag),
      `${page.path} must mount the write link after the continuation`,
    );
  }
});

test("the mounted write link opens the studio letter with the tried example seeded", async () => {
  const { lib, view } = await modules();
  for (const page of CASE_PAGES) {
    const example = lib.portfolioExampleFor(page.exampleId);
    assert.ok(example, `${page.exampleId} must be a catalogue example`);
    const markup = renderToStaticMarkup(
      createElement(view.TryWriteLink, { example }),
    );
    const anchors = anchorsIn(markup);
    assert.equal(
      anchors.length,
      1,
      `${page.exampleId} must render one write anchor`,
    );
    const anchor = anchors[0];
    assert.ok(anchor);
    assert.equal(
      anchor[1].replace(/&amp;/g, "&"),
      `/#contact?interest=${page.exampleId}&tried=${page.exampleId}`,
    );
    const text = plainText(anchor[2]);
    assert.ok(
      text.includes(`Write about ${page.projectName}`),
      `${page.exampleId} must name ${page.projectName}, got: ${text}`,
    );
  }
});

test("archived case pages mount no TryWriteLink", () => {
  assert.equal(ARCHIVED_PROJECTS.length, 8);
  for (const project of ARCHIVED_PROJECTS) {
    const source = read(`src/app${project.href}/page.tsx`);
    assert.doesNotMatch(
      source,
      /\bTryWriteLink\b/,
      `${project.href} must not mount TryWriteLink`,
    );
    assert.doesNotMatch(
      source,
      /\bPortfolioExampleContinuation\b/,
      `${project.href} must not mount the example continuation`,
    );
  }
});
