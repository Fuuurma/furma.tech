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
  liveUrlFor,
} from "../src/lib/home-projects.ts";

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

interface CompareRow {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly caseHref: string;
  readonly liveHref: string | null;
  readonly exampleHref: string | null;
}

interface CompareSelection {
  readonly selected: readonly string[];
  readonly refused: boolean;
}

interface CompareLib {
  readonly COMPARE_LIMIT: number;
  readonly COMPARE_CONTACT_HREF: string;
  readonly PRODUCT_COMPARE_ROWS: readonly CompareRow[];
  compareRowFor: (id: string) => CompareRow | undefined;
  toggleCompareSelection: (
    selected: readonly string[],
    id: string,
  ) => CompareSelection;
  selectedCompareRows: (
    selected: readonly string[],
  ) => readonly CompareRow[];
}

interface Example {
  readonly projectId: string;
  readonly href: string;
}

interface ExamplesLib {
  readonly PORTFOLIO_EXAMPLES: readonly Example[];
  portfolioExampleFor: (projectId: string) => Example | undefined;
}

interface CompareComponents {
  ProductCompare: () => React.ReactNode;
  CompareTable: (props: {
    rows: readonly CompareRow[];
  }) => React.ReactNode;
}

interface Modules {
  lib: CompareLib;
  examples: ExamplesLib;
  components: CompareComponents;
}

let moduleCounter = 0;
let loaded: Promise<Modules> | undefined;

async function loadModules(): Promise<Modules> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const examplesName = `.product-compare-examples-${suffix}.mjs`;
  const libName = `.product-compare-lib-${suffix}.mjs`;
  const componentName = `.product-compare-view-${suffix}.mjs`;
  const examplesFile = fileURLToPath(
    new URL(`./${examplesName}`, import.meta.url),
  );
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const componentFile = fileURLToPath(
    new URL(`./${componentName}`, import.meta.url),
  );
  const examplesSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const libSource = read("../src/lib/product-compare.ts")
    .replace(
      /from\s+"\.\/home-projects"/,
      'from "../src/lib/home-projects.ts"',
    )
    .replace(
      /from\s+"\.\/portfolio-examples"/,
      `from "./${examplesName}"`,
    );
  const componentSource = read(
    "../src/components/portfolio/ProductCompare.tsx",
  ).replace(/from\s+"@\/lib\/product-compare"/, `from "./${libName}"`);
  writeFileSync(examplesFile, transpile(examplesSource, "portfolio-examples.ts"));
  writeFileSync(libFile, transpile(libSource, "product-compare.ts"));
  writeFileSync(
    componentFile,
    transpile(componentSource, "ProductCompare.tsx"),
  );
  try {
    const examples = (await import(
      pathToFileURL(examplesFile).href
    )) as ExamplesLib;
    const lib = (await import(pathToFileURL(libFile).href)) as CompareLib;
    const components = (await import(
      pathToFileURL(componentFile).href
    )) as CompareComponents;
    return { lib, examples, components };
  } finally {
    rmSync(examplesFile, { force: true });
    rmSync(libFile, { force: true });
    rmSync(componentFile, { force: true });
  }
}

function modules(): Promise<Modules> {
  loaded ??= loadModules();
  return loaded;
}

async function renderTable(rows: readonly CompareRow[]): Promise<string> {
  const { components } = await modules();
  return renderToStaticMarkup(
    createElement(components.CompareTable, { rows }),
  );
}

async function renderProductCompare(): Promise<string> {
  const { components } = await modules();
  return renderToStaticMarkup(createElement(components.ProductCompare));
}

test("the compare rows are the advertised catalogue, in catalogue order", async () => {
  const { lib } = await modules();
  assert.equal(lib.PRODUCT_COMPARE_ROWS.length, HOME_PROJECTS.length);
  assert.deepEqual(
    lib.PRODUCT_COMPARE_ROWS.map((row) => row.id),
    HOME_PROJECTS.map((project) => project.id),
  );
});

test("each row carries its project's name, status, case page, live URL and example", async () => {
  const { lib, examples } = await modules();
  for (const project of HOME_PROJECTS) {
    const row = lib.compareRowFor(project.id);
    assert.ok(row, `${project.id} must have a compare row`);
    assert.equal(row.name, project.name);
    assert.equal(row.status, project.status);
    assert.equal(row.caseHref, project.href);
    assert.equal(
      row.liveHref,
      project.live ? liveUrlFor(project.id) : null,
      `${project.id}: the live door is the catalogue's, never invented`,
    );
    const example = examples.portfolioExampleFor(project.id);
    assert.equal(
      row.exampleHref,
      example ? example.href : null,
      `${project.id}: the example door comes from the examples index`,
    );
  }
  assert.equal(
    lib.PRODUCT_COMPARE_ROWS.filter((row) => row.liveHref !== null).length,
    HOME_PROJECTS.filter((project) => project.live).length,
  );
  assert.equal(
    lib.COMPARE_CONTACT_HREF,
    "/#contact",
    "the contact door is the site's own anchor",
  );
});

test("archived projects are not rows and cannot be looked up", async () => {
  const { lib } = await modules();
  for (const archived of ARCHIVED_PROJECTS) {
    assert.equal(lib.compareRowFor(archived.id), undefined);
    assert.ok(
      !lib.PRODUCT_COMPARE_ROWS.some((row) => row.id === archived.id),
      `${archived.id} is archived and must not be compared`,
    );
  }
});

test("the selection keeps catalogue order, not click order", async () => {
  const { lib } = await modules();
  const ids = HOME_PROJECTS.map((project) => project.id);
  let selected: readonly string[] = [];
  for (const id of [ids[5], ids[3], ids[4]]) {
    const result = lib.toggleCompareSelection(selected, id);
    assert.equal(result.refused, false);
    selected = result.selected;
  }
  assert.deepEqual(selected, [ids[3], ids[4], ids[5]]);
  assert.deepEqual(
    lib.selectedCompareRows(selected).map((row) => row.id),
    [ids[3], ids[4], ids[5]],
  );
});

test("the fourth pick is refused, visibly and without changing the selection", async () => {
  const { lib } = await modules();
  const ids = HOME_PROJECTS.map((project) => project.id);
  assert.equal(lib.COMPARE_LIMIT, 3);
  let selected: readonly string[] = [];
  for (const id of ids.slice(0, 3)) {
    selected = lib.toggleCompareSelection(selected, id).selected;
  }
  assert.equal(selected.length, lib.COMPARE_LIMIT);
  const refused = lib.toggleCompareSelection(selected, ids[3]);
  assert.equal(refused.refused, true, "the fourth pick must be refused");
  assert.deepEqual(refused.selected, selected, "a refusal changes nothing");
  const removed = lib.toggleCompareSelection(selected, ids[0]);
  assert.equal(removed.refused, false);
  assert.deepEqual(removed.selected, ids.slice(1, 3));
  const added = lib.toggleCompareSelection(removed.selected, ids[3]);
  assert.equal(added.refused, false);
  assert.deepEqual(added.selected, [ids[1], ids[2], ids[3]]);
});

test("an archived id is rejected and leaves the selection unchanged", async () => {
  const { lib } = await modules();
  const ids = HOME_PROJECTS.map((project) => project.id).slice(0, 2);
  for (const archived of ARCHIVED_PROJECTS) {
    assert.deepEqual(
      lib.toggleCompareSelection([], archived.id).selected,
      [],
    );
    const result = lib.toggleCompareSelection(ids, archived.id);
    assert.deepEqual(result.selected, ids);
    assert.equal(result.refused, false);
    assert.deepEqual(
      lib.selectedCompareRows([...ids, archived.id]).map((row) => row.id),
      ids,
    );
  }
});

test("toggling a selected product removes it and toggling twice is identity", async () => {
  const { lib } = await modules();
  const ids = HOME_PROJECTS.map((project) => project.id);
  const first = lib.toggleCompareSelection([], ids[2]);
  assert.deepEqual(first.selected, [ids[2]]);
  const second = lib.toggleCompareSelection(first.selected, ids[2]);
  assert.deepEqual(second.selected, []);
  assert.equal(second.refused, false);
  const deduped = lib.toggleCompareSelection(
    [ids[4], ids[4], "not-a-project"],
    ids[4],
  );
  assert.deepEqual(deduped.selected, []);
});

test("the toggles are native checkboxes and no table shows before a pick", async () => {
  const { lib } = await modules();
  const markup = await renderProductCompare();
  assert.equal(
    markup.match(/type="checkbox"/g)?.length,
    HOME_PROJECTS.length,
    "one native checkbox per advertised product",
  );
  assert.equal(markup.match(/<input\b/g)?.length, HOME_PROJECTS.length);
  assert.doesNotMatch(markup, /<table\b/);
  assert.match(markup, new RegExp(`0 of ${lib.COMPARE_LIMIT} selected`));
  for (const project of HOME_PROJECTS) {
    assert.ok(
      markup.includes(project.name),
      `${project.id} must be offered as a toggle`,
    );
  }
});

test("the table reads at one, two and three selections", async () => {
  const { lib } = await modules();
  for (const count of [1, 2, 3]) {
    const rows = lib.PRODUCT_COMPARE_ROWS.slice(0, count);
    const markup = await renderTable(rows);
    assert.match(markup, /<table\b/, "the table must be a real table");
    assert.match(markup, /<caption\b/, "the table must name itself");
    assert.match(markup, /<thead\b/);
    assert.match(markup, /<tbody\b/);
    assert.equal(
      markup.match(/scope="col"/g)?.length,
      count + 1,
      "one column header per product plus the attribute column",
    );
    assert.ok(
      (markup.match(/scope="row"/g)?.length ?? 0) >= 1,
      "the attributes must be row headers",
    );
    for (const row of rows) {
      assert.ok(markup.includes(row.name), `${row.id} must head its column`);
      assert.ok(
        markup.includes(`href="${row.caseHref}"`),
        `${row.id} must open its case page`,
      );
      assert.ok(
        markup.includes(`href="${lib.COMPARE_CONTACT_HREF}"`),
        `${row.id} must offer the contact door`,
      );
      if (row.exampleHref) {
        assert.ok(
          markup.includes(`href="${row.exampleHref}"`),
          `${row.id} must offer its tryable example`,
        );
      }
      if (row.liveHref) {
        assert.ok(
          markup.includes(`href="${row.liveHref}"`),
          `${row.id} must offer its live beta`,
        );
      }
    }
  }
});

test("every rendered column ends in working doors, and an absent door is not a link", async () => {
  const { lib } = await modules();
  const rows = lib.PRODUCT_COMPARE_ROWS;
  const markup = await renderTable(rows);
  const hrefs = [...markup.matchAll(/href="([^"]+)"/g)].map(
    (match) => match[1] ?? "",
  );
  const allowed = new Set<string>([lib.COMPARE_CONTACT_HREF]);
  for (const row of rows) {
    allowed.add(row.caseHref);
    if (row.exampleHref) allowed.add(row.exampleHref);
    if (row.liveHref) allowed.add(row.liveHref);
  }
  for (const href of hrefs) {
    assert.ok(allowed.has(href), `${href} is not a door this catalogue opens`);
  }
  assert.equal(
    hrefs.filter((href) => href === lib.COMPARE_CONTACT_HREF).length,
    rows.length,
    "each column ends at the contact door",
  );
  assert.equal(
    hrefs.filter((href) => rows.some((row) => row.caseHref === href)).length,
    rows.length,
    "each column opens its case page",
  );
  const liveHrefs = rows
    .map((row) => row.liveHref)
    .filter((href): href is string => href !== null);
  assert.equal(liveHrefs.length, 2, "only the two betas are live");
  assert.deepEqual(
    hrefs.filter((href) => /^https?:/.test(href)).sort(),
    [...liveHrefs].sort(),
    "the only external doors are the catalogue's live betas",
  );
  assert.equal(
    hrefs.filter((href) =>
      rows.some((row) => row.exampleHref === href),
    ).length,
    rows.filter((row) => row.exampleHref !== null).length,
    "every example that exists is offered, and only those",
  );
});

test("the component source keeps the table semantics and the refuse-fourth copy", () => {
  const source = read("../src/components/portfolio/ProductCompare.tsx");
  assert.match(source, /type="checkbox"/);
  assert.match(source, /<table\b/);
  assert.match(source, /<caption\b/);
  assert.match(source, /scope="col"/);
  assert.match(source, /scope="row"/);
  assert.match(source, /Pick up to three/);
  assert.match(source, /role="status"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /toggleCompareSelection/);
  assert.match(source, /href=\{row\.caseHref\}/);
  assert.match(source, /href=\{row\.exampleHref\}/);
  assert.match(source, /href=\{row\.liveHref\}/);
  assert.match(source, /href=\{COMPARE_CONTACT_HREF\}/);
});

test("the portfolio index mounts the comparison after the list, before the closing call", () => {
  const view = read("../src/components/portfolio/PortfolioListView.tsx");
  assert.match(
    view,
    /import \{ ProductCompare \} from "@\/components\/portfolio\/ProductCompare";/,
  );
  assert.equal(view.match(/<ProductCompare \/>/g)?.length, 1);
  const compareAt = view.indexOf("<ProductCompare />");
  assert.ok(
    compareAt > view.indexOf("</ul>"),
    "the comparison follows the work list",
  );
  assert.ok(
    compareAt < view.indexOf("portfolio-list-page__outro"),
    "the comparison sits before the closing call to action",
  );
  assert.match(view, /<PortfolioExamplesNav \/>/);
  assert.match(view, /HOME_PROJECTS\.map/);
});
