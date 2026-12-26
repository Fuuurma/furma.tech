/**
 * Agent-guide catalogue contract.
 *
 * Zero-dependency (node:test). The agent guides (AGENTS.md, GEMINI.md,
 * QWEN.md) carry a picture of what the studio sells; the catalogue they
 * must picture is `HOME_PROJECTS` in `src/lib/home-projects.ts` — the
 * honest list the home tour, portfolio index, footers and sitemap all
 * read. The guides once said "two verticals" with Aitlas as an active
 * product above a stale list missing the four newest products; this
 * suite pins every guide's block to the catalogue so drift in any of
 * them cannot return.
 *
 * Run: `node --test tests/guide-catalogue.test.ts`
 */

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
  ALL_PROJECTS,
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
  latestChangeByProjectId,
  type HomeProject,
  type ProjectLatestChange,
} from "../src/lib/home-projects.ts";

const GUIDES = ["AGENTS.md", "GEMINI.md", "QWEN.md"] as const;

function readGuide(name: (typeof GUIDES)[number]): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

for (const guide of GUIDES) {
  const text = readGuide(guide);

  test(`${guide} names the catalogue module as its source`, () => {
    assert.match(
      text,
      /catalogue[^\n]*`src\/lib\/home-projects\.ts`/,
      "the Context block must point at src/lib/home-projects.ts",
    );
  });

  test(`${guide} lists exactly HOME_PROJECTS, name and status, in order`, () => {
    const block = text.match(/\*\*Advertised products[^\n]*\n((?:- \*\*.+\n?)+)/);
    assert.ok(block, `${guide} must carry an **Advertised products** list`);
    const listed = block[1]
      .trim()
      .split("\n")
      .map((line) => {
        const m = line.match(/^- \*\*(.+?)\*\* — .+\(([^()]+)\)$/);
        assert.ok(m, `unparsable catalogue line: ${line}`);
        return { name: m[1], status: m[2] };
      });
    assert.deepEqual(
      listed,
      HOME_PROJECTS.map((p) => ({ name: p.name, status: p.status })),
      "every advertised line must match HOME_PROJECTS name+status, in order",
    );
  });

  test(`${guide} names the archived set as reachable, not advertised`, () => {
    const line = text.split("\n").find((l) => l.startsWith("**Archived ("));
    assert.ok(line, `${guide} must carry the **Archived (...) catalogue line`);
    assert.match(line, /reachable, not advertised/);
    for (const p of ARCHIVED_PROJECTS) {
      assert.ok(line.includes(p.name), `the archived line must still name ${p.name}`);
    }
  });
}

const VALID_LATEST_CHANGE: ProjectLatestChange = {
  date: "2026-12-26",
  label: "Board renders before scripts",
  proof: "https://github.com/Fuuurma/tic-tac-toe/commit/c29be2f825ab55278f616d0a2369a20645992cbb",
};

function syntheticProject(
  id: string,
  latestChange?: ProjectLatestChange,
): HomeProject {
  const project: HomeProject = {
    id,
    name: id,
    category: "Synthetic",
    description: "Synthetic project used to exercise catalogue behavior.",
    status: "Beta",
    href: `/portfolio/${id}`,
    layout: "stacked",
    live: `https://${id}.example.com`,
  };
  if (latestChange) project.latestChange = latestChange;
  return project;
}

test("latest-change entries disappear when any evidence is missing", () => {
  const projects = [
    syntheticProject("no-change"),
    syntheticProject("no-date", { ...VALID_LATEST_CHANGE, date: " " }),
    syntheticProject("no-label", { ...VALID_LATEST_CHANGE, label: " " }),
    syntheticProject("no-proof", { ...VALID_LATEST_CHANGE, proof: " " }),
  ];

  assert.deepEqual([...latestChangeByProjectId(projects).keys()], []);
});

test("latest-change entries disappear when the date is not a real ISO calendar date", () => {
  const projects = [
    "2026-02-31",
    "25-12-2026",
    "2026-13-01",
    "2026-12-32",
  ].map((date, index) =>
    syntheticProject(`invalid-date-${index}`, {
      ...VALID_LATEST_CHANGE,
      date,
    }),
  );

  assert.deepEqual([...latestChangeByProjectId(projects).keys()], []);
});

test("latest-change entries disappear for non-public proof and internal task links", () => {
  const valid = syntheticProject("valid", VALID_LATEST_CHANGE);
  const projects = [
    valid,
    ...[
      "http://example.com/release",
      "/internal/release",
      "https://localhost:3000/release",
      "https://192.168.1.1/release",
      "https://[fd00::1]/release",
      "https://linear.app/furma/issue/FT-LEARN-26",
      "https://furma.atlassian.net/browse/FT-LEARN-26",
      "https://github.com/Fuuurma/furma.tech/issues/26",
      "https://github.com/Fuuurma/furma.tech/pull/26",
    ].map((proof, index) =>
      syntheticProject(`invalid-proof-${index}`, {
        ...VALID_LATEST_CHANGE,
        proof,
      }),
    ),
  ];

  assert.deepEqual([...latestChangeByProjectId(projects).keys()], ["valid"]);
});

test("latest-change proof links deduplicate and archived projects stay out", () => {
  const archived = {
    ...ARCHIVED_PROJECTS[0],
    latestChange: {
      ...VALID_LATEST_CHANGE,
      proof: "https://archived.example.com/release",
    },
  };
  const projects = [
    syntheticProject("first", VALID_LATEST_CHANGE),
    syntheticProject("duplicate", {
      ...VALID_LATEST_CHANGE,
      date: "2026-12-25",
    }),
    archived,
  ];

  const changes = latestChangeByProjectId(projects);

  assert.deepEqual([...changes.keys()], ["first"]);
  assert.deepEqual(changes.get("first"), VALID_LATEST_CHANGE);
});

test(
  "the catalogue keeps its order and statuses while one live project proves its latest change",
  () => {
    assert.deepEqual(
      HOME_PROJECTS.map((project) => ({
        name: project.name,
        status: project.status,
      })),
      [
        { name: "Tic-Tac-Toe", status: "Beta" },
        { name: "Gambit Deck", status: "Beta" },
        { name: "Pond", status: "In Development" },
        { name: "QArt", status: "In Development" },
        { name: "Bloxs", status: "Prototype" },
        { name: "Renfe", status: "In Development" },
      ],
    );

    const ticTacToe = HOME_PROJECTS.find(
      (project) => project.id === "tic-tac-toe",
    );
    assert.ok(
      ticTacToe?.live,
      "the dated change must sit on a public live release",
    );

    const changes = latestChangeByProjectId(ALL_PROJECTS);
    assert.deepEqual(changes.get("tic-tac-toe"), VALID_LATEST_CHANGE);
    for (const project of ARCHIVED_PROJECTS) {
      assert.equal(changes.has(project.id), false, `${project.id} is archived`);
    }
  },
);

interface PortfolioViewModule {
  PortfolioListView: () => React.ReactNode;
}

let portfolioViewModuleCounter = 0;
let loadedPortfolioView: Promise<PortfolioViewModule> | undefined;

function writePortfolioViewStub(file: string): void {
  writeFileSync(
    file,
    `import { createElement, Fragment } from "react";
function NullComponent() { return null; }
export function PortfolioListItem({ project }) {
  return createElement("li", { "data-project-row": project.id }, project.name);
}
export function ScrollReveal({ children }) {
  return createElement(Fragment, null, children);
}
export function SplitReveal({ as: Tag = "span", text, ...props }) {
  return createElement(Tag, props, text);
}
export {
  NullComponent as FilmGrain,
  NullComponent as FitCheck,
  NullComponent as PortfolioExamplesNav,
  NullComponent as PortfolioHero,
  NullComponent as ProductCompare,
  NullComponent as StudioWaterFooter,
  NullComponent as TryPacket,
  NullComponent as TryShortlistLink,
};
`,
  );
}

async function loadPortfolioListView(): Promise<PortfolioViewModule> {
  const suffix = `${process.pid}-${++portfolioViewModuleCounter}`;
  const stubName = `.portfolio-view-stubs-${suffix}.mjs`;
  const linkName = `.portfolio-view-link-${suffix}.mjs`;
  const viewName = `.portfolio-view-${suffix}.mjs`;
  const stubFile = fileURLToPath(new URL(`./${stubName}`, import.meta.url));
  const linkFile = fileURLToPath(new URL(`./${linkName}`, import.meta.url));
  const viewFile = fileURLToPath(new URL(`./${viewName}`, import.meta.url));
  writePortfolioViewStub(stubFile);
  writeFileSync(
    linkFile,
    `import { createElement } from "react";
export default function Link({ href, children, ...props }) {
  return createElement("a", { href, ...props }, children);
}
`,
  );
  let source = readFileSync(
    fileURLToPath(
      new URL("../src/components/portfolio/PortfolioListView.tsx", import.meta.url),
    ),
    "utf8",
  )
    .replace('from "@/lib/home-projects"', 'from "../src/lib/home-projects.ts"')
    .replace('from "@/lib/utils"', 'from "../src/lib/utils.ts"')
    .replace('from "next/link"', `from "./${linkName}"`);
  for (const specifier of [
    "@/components/portfolio/FitCheck",
    "@/components/portfolio/PortfolioExamples",
    "@/components/portfolio/PortfolioHero",
    "@/components/portfolio/PortfolioListItem",
    "@/components/portfolio/ProductCompare",
    "@/components/portfolio/TryPacket",
    "@/components/portfolio/TryShortlistLink",
    "@/components/motion/FilmGrain",
    "@/components/motion/SplitReveal",
    "@/components/ui/ScrollReveal",
    "@/components/studio/StudioWaterFooter",
  ]) {
    source = source.replace(`from "${specifier}"`, `from "./${stubName}"`);
  }
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "PortfolioListView.tsx",
  }).outputText;
  writeFileSync(viewFile, transpiled);
  try {
    return (await import(pathToFileURL(viewFile).href)) as PortfolioViewModule;
  } finally {
    rmSync(stubFile, { force: true });
    rmSync(linkFile, { force: true });
    rmSync(viewFile, { force: true });
  }
}

function portfolioView(): Promise<PortfolioViewModule> {
  loadedPortfolioView ??= loadPortfolioListView();
  return loadedPortfolioView;
}

test(
  "the rendered portfolio entry attaches the dated proof to the named project before the next row",
  async () => {
    const { PortfolioListView } = await portfolioView();
    const markup = renderToStaticMarkup(createElement(PortfolioListView));
    const ticTacToeRow = markup.indexOf('data-project-row="tic-tac-toe"');
    const gambitDeckRow = markup.indexOf('data-project-row="gambit-deck"');
    assert.ok(ticTacToeRow >= 0, "the Tic-Tac-Toe row must render");
    assert.ok(gambitDeckRow > ticTacToeRow, "the catalogue order must hold");

    const changeText = markup.indexOf("Latest change");
    assert.notEqual(changeText, -1, "one latest-change note must render");
    const noteStart = markup.lastIndexOf("<li", changeText);
    const noteEnd = markup.indexOf("</li>", changeText) + "</li>".length;
    assert.ok(
      noteStart >= 0 && noteEnd > noteStart,
      "the note must be a list row",
    );
    const note = markup.slice(noteStart, noteEnd);
    assert.ok(note.includes("Tic-Tac-Toe"), "the note must name its own project");
    assert.ok(note.includes("Board renders before scripts"));
    assert.match(note, /<time[^>]*dateTime="2026-12-26"/);
    assert.ok(note.includes(VALID_LATEST_CHANGE.proof));
    assert.ok(note.includes('target="_blank"'));
    assert.ok(note.includes('rel="noopener noreferrer"'));

    assert.ok(noteStart > ticTacToeRow, "the note must follow its own row");
    assert.ok(
      noteEnd < gambitDeckRow,
      "the note must finish before the next project",
    );
    assert.equal(markup.match(/Latest change/g)?.length, 1);
  },
);
