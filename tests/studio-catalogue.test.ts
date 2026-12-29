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
const { CONTACT_EMAIL } = await import("../src/lib/contact-mailto.ts");

const CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600";

const TEST_ORIGIN = "https://catalogue.example.com";
const ORIGINAL_SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN;

function withSiteOrigin<T>(origin: string | undefined, run: () => T): T {
  if (origin === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
  } else {
    process.env.NEXT_PUBLIC_SITE_ORIGIN = origin;
  }
  try {
    return run();
  } finally {
    if (ORIGINAL_SITE_ORIGIN === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SITE_ORIGIN = ORIGINAL_SITE_ORIGIN;
    }
  }
}

function withoutContactEmail(text: string): string {
  return text.split(CONTACT_EMAIL).join("");
}

test("buildStudioCatalogue pins schema version and studio identity", () => {
  const catalogue = buildStudioCatalogue(TEST_ORIGIN);

  assert.equal(CATALOGUE_SCHEMA_VERSION, 1);
  assert.equal(catalogue.schemaVersion, 1);
  assert.equal(catalogue.studio.name, "Furma.tech");
  assert.equal(catalogue.studio.url, TEST_ORIGIN);
  assert.equal(catalogue.studio.contactUrl, `${TEST_ORIGIN}/#contact`);
  assert.equal(catalogue.studio.contactEmail, CONTACT_EMAIL);
  assert.equal(catalogue.studio.legalEntity, "Furma.tech OÜ");
  assert.equal(catalogue.studio.description, STUDIO_DESCRIPTION);
});

test("products mirror HOME_PROJECTS exactly, in order", () => {
  const catalogue = buildStudioCatalogue(TEST_ORIGIN);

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
    assert.equal(product.caseUrl, `${TEST_ORIGIN}${project.href}`);
  }
});

test("catalogue JSON excludes every archived project", () => {
  const catalogue = buildStudioCatalogue(TEST_ORIGIN);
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
  const catalogue = buildStudioCatalogue(TEST_ORIGIN);
  const liveProducts = catalogue.products.filter(
    (product) => product.liveUrl !== null,
  );

  assert.deepEqual(
    liveProducts.map((product) => product.id).sort(),
    ["gambit-deck", "putarenfe", "qart", "tic-tac-toe"],
  );

  for (const product of catalogue.products) {
    const project = HOME_PROJECTS.find((entry) => entry.id === product.id);
    assert.equal(product.liveUrl, project?.live ?? null);
  }
});

test("example derives from portfolioExampleFor with absolute URL", () => {
  const catalogue = buildStudioCatalogue(TEST_ORIGIN);

  for (const product of catalogue.products) {
    const example = portfolioExampleFor(product.id);
    if (example) {
      assert.deepEqual(product.example, {
        action: example.action,
        url: `${TEST_ORIGIN}${example.href}`,
      });
    } else {
      assert.equal(product.example, null);
    }
  }
});

test("origin parameter rewrites absolute URLs", () => {
  const catalogue = buildStudioCatalogue("https://example.com/");

  assert.equal(catalogue.studio.url, "https://example.com");
  assert.equal(catalogue.studio.contactUrl, "https://example.com/#contact");
  assert.equal(
    catalogue.products[0].caseUrl,
    "https://example.com/portfolio/tic-tac-toe-disappear",
  );
  assert.equal(
    catalogue.products[0].example?.url,
    "https://example.com/portfolio/tic-tac-toe-disappear#example",
  );
});

test("the default origin follows NEXT_PUBLIC_SITE_ORIGIN", () => {
  withSiteOrigin("https://env.example.com/", () => {
    const catalogue = buildStudioCatalogue();
    assert.equal(catalogue.studio.url, "https://env.example.com");
    assert.equal(
      catalogue.products[0].caseUrl,
      `https://env.example.com${HOME_PROJECTS[0].href}`,
    );
    const markdown = renderStudioCatalogueMarkdown();
    assert.ok(markdown.includes("https://env.example.com"));
    assert.ok(
      !withoutContactEmail(markdown).includes("furma.tech"),
      "the studio email is the only permitted furma.tech string",
    );
  });
});

test("no configured origin emits relative URLs and never a furma.tech origin", () => {
  withSiteOrigin(undefined, () => {
    const catalogue = buildStudioCatalogue();
    assert.equal(catalogue.studio.url, "");
    assert.equal(catalogue.studio.contactUrl, "/#contact");
    assert.equal(catalogue.studio.contactEmail, CONTACT_EMAIL);
    for (const product of catalogue.products) {
      assert.ok(product.caseUrl.startsWith("/"), product.caseUrl);
      assert.ok(!product.caseUrl.includes("furma.tech"), product.caseUrl);
    }
    assert.ok(!withoutContactEmail(JSON.stringify(catalogue)).includes("furma.tech"));
    const markdown = renderStudioCatalogueMarkdown();
    assert.ok(markdown.includes(`- Contact email: ${CONTACT_EMAIL}`), markdown);
    assert.ok(
      !withoutContactEmail(markdown).includes("furma.tech"),
      "the studio email is the only permitted furma.tech string",
    );
  });
});

test("renderStudioCatalogueMarkdown renders studio header and every product", () => {
  const markdown = renderStudioCatalogueMarkdown(TEST_ORIGIN);

  assert.ok(markdown.includes("# Furma.tech"));
  assert.ok(markdown.includes(STUDIO_DESCRIPTION));
  assert.ok(markdown.includes(TEST_ORIGIN));
  assert.ok(
    markdown.includes(
      `- Contact: ${TEST_ORIGIN}/#contact\n- Contact email: ${CONTACT_EMAIL}`,
    ),
    "the direct studio address sits beside the contact door",
  );
  assert.ok(
    markdown.indexOf("- Contact:") < markdown.indexOf("## Products"),
    "the contact door belongs to the studio header, before the product list",
  );

  for (const project of HOME_PROJECTS) {
    assert.ok(markdown.includes(project.name), `${project.name} missing`);
    assert.ok(markdown.includes(project.status), `${project.name} status`);
    assert.ok(markdown.includes(project.category), `${project.name} category`);
    assert.ok(
      markdown.includes(project.description),
      `${project.name} description`,
    );
    assert.ok(
      markdown.includes(`${TEST_ORIGIN}${project.href}`),
      `${project.name} case URL`,
    );
    const example = portfolioExampleFor(project.id);
    if (example) {
      assert.ok(
        markdown.includes(`${TEST_ORIGIN}${example.href}`),
        `${project.name} example URL`,
      );
      assert.ok(markdown.includes(example.action), `${project.name} action`);
    }
  }

  assert.ok(markdown.includes("https://tic-tac-toe-1ou.pages.dev"));
  assert.ok(markdown.includes("https://gambit-deck.pages.dev"));
});

test("renderStudioCatalogueMarkdown excludes every archived project", () => {
  const markdown = renderStudioCatalogueMarkdown(TEST_ORIGIN);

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
  assert.equal(body.studio.contactUrl, `${body.studio.url}/#contact`);
  assert.equal(body.studio.contactEmail, CONTACT_EMAIL);
  assert.equal(body.products.length, HOME_PROJECTS.length);
  assert.deepEqual(
    body.products.map((product: { id: string }) => product.id),
    HOME_PROJECTS.map((project) => project.id),
  );
  assert.ok(
    !withoutContactEmail(JSON.stringify(body)).includes("furma.tech"),
    "the studio email is the only permitted furma.tech string",
  );
});

test("catalogue routes emit NEXT_PUBLIC_SITE_ORIGIN", async () => {
  const jsonResponse = withSiteOrigin("https://env.example.com", () =>
    getCatalogueJson(),
  );
  const json = await jsonResponse.json();
  assert.equal(json.studio.url, "https://env.example.com");
  assert.equal(json.studio.contactUrl, "https://env.example.com/#contact");
  assert.equal(json.studio.contactEmail, CONTACT_EMAIL);
  assert.equal(
    json.products[0].caseUrl,
    `https://env.example.com${HOME_PROJECTS[0].href}`,
  );
  assert.ok(
    !withoutContactEmail(JSON.stringify(json)).includes("furma.tech"),
    "the studio email is the only permitted furma.tech string",
  );

  const mdResponse = withSiteOrigin("https://env.example.com", () =>
    getCatalogueMarkdown(),
  );
  const md = await mdResponse.text();
  assert.ok(md.includes("https://env.example.com"), md);
  assert.ok(md.includes("- Contact: https://env.example.com/#contact"), md);
  assert.ok(md.includes(`- Contact email: ${CONTACT_EMAIL}`), md);
  assert.ok(
    !withoutContactEmail(md).includes("furma.tech"),
    "the studio email is the only permitted furma.tech string",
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
  assert.match(body, /- Contact: \S*\/#contact/);
  assert.ok(body.includes(`- Contact email: ${CONTACT_EMAIL}`), body);
  for (const project of HOME_PROJECTS) {
    assert.ok(body.includes(project.name), `${project.name} missing`);
  }
  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(!body.includes(project.name), `${project.name} leaked`);
  }
  assert.ok(
    !withoutContactEmail(body).includes("furma.tech"),
    "the studio email is the only permitted furma.tech string",
  );
});
