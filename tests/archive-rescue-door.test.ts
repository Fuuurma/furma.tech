import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { ARCHIVED_PROJECTS } from "../src/lib/home-projects.ts";
import { countSource } from "../scripts/check-comments.mjs";

const root = (path: string) =>
  fileURLToPath(new URL(`../${path}`, import.meta.url));

const read = (path: string) => readFileSync(root(path), "utf8");

const NOTICE_PATH = "src/components/ui/project/ProjectArchiveNotice.tsx";
const ARCHIVE_NOTICE_SENTENCE =
  "This page is kept for existing links; the project is not in the current studio catalogue.";
const DOOR_LABEL = "Try an example from current work";

async function portfolioExamplesIndexHref(): Promise<string> {
  const name = `.archive-rescue-door-${process.pid}.mjs`;
  const file = fileURLToPath(new URL(`./${name}`, import.meta.url));
  const source = read("src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "portfolio-examples.ts",
  }).outputText;
  writeFileSync(file, transpiled);
  try {
    const mod = (await import(pathToFileURL(file).href)) as {
      PORTFOLIO_EXAMPLES_INDEX_HREF: string;
    };
    return mod.PORTFOLIO_EXAMPLES_INDEX_HREF;
  } finally {
    rmSync(file, { force: true });
  }
}

function linkElement(source: string): string {
  return source.match(/<Link\b[\s\S]*?<\/Link>/)?.[0] ?? "";
}

function linkOpenTag(source: string): string {
  return source.match(/<Link\b[^>]*>/)?.[0] ?? "";
}

function archivedPageFiles(): string[] {
  return ARCHIVED_PROJECTS.flatMap((project) => {
    const dir = root(`src/app${project.href}`);
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((entry) => {
        const path = join(d, entry.name);
        if (entry.isDirectory()) return walk(path);
        return entry.name === "page.tsx" ? [path] : [];
      });
    return walk(dir);
  });
}

test("the archive notice keeps its sentence and gains one door to current work", () => {
  const source = read(NOTICE_PATH);
  assert.ok(source.includes(ARCHIVE_NOTICE_SENTENCE));
  assert.match(
    source,
    /import\s*\{[^}]*PORTFOLIO_EXAMPLES_INDEX_HREF[^}]*\}\s*from\s*"@\/lib\/portfolio-examples"/,
    `${NOTICE_PATH} must import PORTFOLIO_EXAMPLES_INDEX_HREF`,
  );
  assert.equal(
    source.match(/<Link\b/g)?.length,
    1,
    `${NOTICE_PATH} must render exactly one Link`,
  );
  const link = linkElement(source);
  assert.ok(link, `${NOTICE_PATH} must render a Link`);
  const openTag = linkOpenTag(source);
  assert.ok(
    openTag.includes("href={PORTFOLIO_EXAMPLES_INDEX_HREF}"),
    "the Link must point at PORTFOLIO_EXAMPLES_INDEX_HREF",
  );
  for (const banned of ["tabIndex={-1}", "aria-hidden", "hidden", "onClick"]) {
    assert.ok(
      !openTag.includes(banned),
      `the Link must not carry ${banned}`,
    );
  }
  const body = link.slice(link.indexOf(">") + 1, link.lastIndexOf("</Link>"));
  const visible = body
    .replace(/<span[^>]*aria-hidden[^>]*>[^<]*<\/span>/g, "")
    .replace(/<[^>]+>/g, "")
    .trim();
  assert.equal(visible, DOOR_LABEL);
  assert.ok(!source.includes("use client"), "the notice stays a server component");
  assert.ok(!source.includes("/#contact"), "the door points only at the examples index");
  assert.equal(
    countSource(source, false).count,
    0,
    `${NOTICE_PATH} must stay free of comment-only lines`,
  );
});

test("the door href resolves to the examples index anchor", async () => {
  assert.equal(await portfolioExamplesIndexHref(), "/portfolio#examples");
  assert.match(
    read("src/components/portfolio/PortfolioExamples.tsx"),
    /id="examples"/,
    'PortfolioExamplesNav must keep id="examples"',
  );
  assert.match(
    read("src/components/portfolio/PortfolioListView.tsx"),
    /<PortfolioExamplesNav/,
    "PortfolioListView must render PortfolioExamplesNav",
  );
});

test("every archived page still renders the archive notice", () => {
  const files = archivedPageFiles();
  assert.ok(
    files.length >= 11,
    "the archived route set must cover Aitlas and its nested pages",
  );
  for (const file of files) {
    assert.ok(
      readFileSync(file, "utf8").includes("<ProjectArchiveNotice"),
      `${file} must render ProjectArchiveNotice`,
    );
  }
});
