import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = specifier.slice(2);
      const base = new URL("../src/" + target, import.meta.url);
      if (!target.match(/\.(ts|js|mjs|cjs|json|tsx|jsx)$/)) {
        try {
          return nextResolve(base.href + ".ts", context);
        } catch {
          return nextResolve(base.href, context);
        }
      }
      return nextResolve(base.href, context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !specifier.match(/\.(ts|js|mjs|cjs|json|css|svg|png|jpg|ico)$/)
    ) {
      try {
        return nextResolve(specifier + ".ts", context);
      } catch {
        return nextResolve(specifier, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  CATALOGUE_SCHEMA_VERSION,
  DEFAULT_SITE_ORIGIN,
  buildStudioCatalogue,
  renderStudioCatalogueMarkdown,
} = await import("../src/lib/studio-catalogue.ts");
const { GET: getCatalogueJson } = await import(
  "../src/app/catalogue.json/route.ts"
);
const { GET: getCatalogueMarkdown } = await import(
  "../src/app/catalogue.md/route.ts"
);
const { HOME_PROJECTS, ARCHIVED_PROJECTS } = await import(
  "../src/lib/home-projects.ts"
);
const { portfolioExampleFor } = await import(
  "../src/lib/portfolio-examples.ts"
);
const { STUDIO_DESCRIPTION } = await import("../src/lib/metadata.ts");

const CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600";

test("buildStudioCatalogue pins schema version and studio identity", () => {
  const catalogue = buildStudioCatalogue();

  assert.equal(CATALOGUE_SCHEMA_VERSION, 1);
  assert.equal(catalogue.schemaVersion, 1);
  assert.equal(catalogue.studio.name, "Furma.tech");
  assert.equal(catalogue.studio.url, DEFAULT_SITE_ORIGIN);
  assert.equal(catalogue.studio.url, "https://furma.tech");
  assert.equal(catalogue.studio.legalEntity, "Furma.tech OÜ");
  assert.equal(catalogue.studio.description, STUDIO_DESCRIPTION);
});

test("products mirror HOME_PROJECTS exactly, in order", () => {
  const catalogue = buildStudioCatalogue();

  assert.equal(catalogue.products.length, HOME_PROJECTS.length);
  assert.deepEqual(
    catalogue.products.map((product) => product.id),
    HOME_PROJECTS.map((project) => project.id),
  );

  for (const [index, project] of HOME_PROJECTS.entries()) {
    const product = catalogue.products[index];
    assert.equal(product.name, project.name);
    assert.equal(product.category, project.category);
    assert.equal(product.status, project.status);
    assert.equal(product.description, project.description);
    assert.equal(product.caseUrl, `${DEFAULT_SITE_ORIGIN}${project.href}`);
  }
});

test("catalogue JSON excludes every archived project", () => {
  const catalogue = buildStudioCatalogue();
  const serialised = JSON.stringify(catalogue);
  const ids = new Set(catalogue.products.map((product) => product.id));
  const names = new Set(catalogue.products.map((product) => product.name));

  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(!ids.has(project.id), `${project.id} leaked into products`);
    assert.ok(!names.has(project.name), `${project.name} leaked into products`);
    assert.ok(
      !serialised.includes(project.href),
      `${project.href} leaked into catalogue JSON`,
    );
  }
});

test("liveUrl is present only for projects with a live URL", () => {
  const catalogue = buildStudioCatalogue();
  const liveProducts = catalogue.products.filter(
    (product) => product.liveUrl !== null,
  );

  assert.deepEqual(
    liveProducts.map((product) => product.id).sort(),
    ["gambit-deck", "tic-tac-toe"],
  );

  for (const product of catalogue.products) {
    const project = HOME_PROJECTS.find((entry) => entry.id === product.id);
    assert.equal(product.liveUrl, project?.live ?? null);
  }
});

test("example derives from portfolioExampleFor with absolute URL", () => {
  const catalogue = buildStudioCatalogue();

  for (const product of catalogue.products) {
    const example = portfolioExampleFor(product.id);
    if (example) {
      assert.deepEqual(product.example, {
        action: example.action,
        url: `${DEFAULT_SITE_ORIGIN}${example.href}`,
      });
    } else {
      assert.equal(product.example, null);
    }
  }
});

test("origin parameter rewrites absolute URLs", () => {
  const catalogue = buildStudioCatalogue("https://example.com/");

  assert.equal(catalogue.studio.url, "https://example.com");
  assert.equal(
    catalogue.products[0].caseUrl,
    "https://example.com/portfolio/tic-tac-toe-disappear",
  );
  assert.equal(
    catalogue.products[0].example?.url,
    "https://example.com/portfolio/tic-tac-toe-disappear#example",
  );
});

test("renderStudioCatalogueMarkdown renders studio header and every product", () => {
  const markdown = renderStudioCatalogueMarkdown();

  assert.ok(markdown.includes("# Furma.tech"));
  assert.ok(markdown.includes(STUDIO_DESCRIPTION));
  assert.ok(markdown.includes(DEFAULT_SITE_ORIGIN));

  for (const project of HOME_PROJECTS) {
    assert.ok(markdown.includes(project.name), `${project.name} missing`);
    assert.ok(markdown.includes(project.status), `${project.name} status`);
    assert.ok(markdown.includes(project.category), `${project.name} category`);
    assert.ok(
      markdown.includes(project.description),
      `${project.name} description`,
    );
    assert.ok(
      markdown.includes(`${DEFAULT_SITE_ORIGIN}${project.href}`),
      `${project.name} case URL`,
    );
    const example = portfolioExampleFor(project.id);
    if (example) {
      assert.ok(
        markdown.includes(`${DEFAULT_SITE_ORIGIN}${example.href}`),
        `${project.name} example URL`,
      );
      assert.ok(markdown.includes(example.action), `${project.name} action`);
    }
  }

  assert.ok(markdown.includes("https://tic-tac-toe-1ou.pages.dev"));
  assert.ok(markdown.includes("https://gambit-deck.pages.dev"));
});

test("renderStudioCatalogueMarkdown excludes every archived project", () => {
  const markdown = renderStudioCatalogueMarkdown();

  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(!markdown.includes(project.name), `${project.name} leaked`);
    assert.ok(!markdown.includes(project.href), `${project.href} leaked`);
  }
});

test("GET /catalogue.json returns JSON with honest cache headers", async () => {
  const response = await getCatalogueJson();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type") ?? "", /application\/json/);
  assert.equal(response.headers.get("Cache-Control"), CACHE_CONTROL);

  const body = await response.json();
  assert.equal(body.schemaVersion, CATALOGUE_SCHEMA_VERSION);
  assert.equal(body.products.length, HOME_PROJECTS.length);
  assert.deepEqual(
    body.products.map((product: { id: string }) => product.id),
    HOME_PROJECTS.map((project) => project.id),
  );
});

test("GET /catalogue.md returns markdown with honest cache headers", async () => {
  const response = await getCatalogueMarkdown();

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("Content-Type"),
    "text/markdown; charset=utf-8",
  );
  assert.equal(response.headers.get("Cache-Control"), CACHE_CONTROL);

  const body = await response.text();
  assert.ok(body.includes("# Furma.tech"));
  assert.ok(body.includes(STUDIO_DESCRIPTION));
  for (const project of HOME_PROJECTS) {
    assert.ok(body.includes(project.name), `${project.name} missing`);
  }
  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(!body.includes(project.name), `${project.name} leaked`);
  }
});
