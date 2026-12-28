import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

const { buildLlmsTxt } = await import("../src/lib/llms-txt.ts");
const { GET } = await import("../src/app/llms.txt/route.ts");
const { HOME_PROJECTS, ARCHIVED_PROJECTS } = await import("../src/lib/home-projects.ts");
const { portfolioExampleFor } = await import("../src/lib/portfolio-examples.ts");
const { CONTACT_EMAIL } = await import("../src/lib/contact-mailto.ts");

const BASE = "https://furma.tech";

const ORIGINAL_SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN;

function withoutContactEmail(text: string): string {
  return text.split(CONTACT_EMAIL).join("");
}

async function getLlmsTxtWithOrigin(
  origin: string | undefined,
): Promise<string> {
  if (origin === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
  } else {
    process.env.NEXT_PUBLIC_SITE_ORIGIN = origin;
  }
  try {
    const response = await GET();
    return response.text();
  } finally {
    if (ORIGINAL_SITE_ORIGIN === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SITE_ORIGIN = ORIGINAL_SITE_ORIGIN;
    }
  }
}

test("buildLlmsTxt includes every advertised project with its canonical and live URLs", () => {
  const output = buildLlmsTxt(BASE, HOME_PROJECTS, portfolioExampleFor);

  for (const project of HOME_PROJECTS) {
    assert.ok(output.includes(project.name), `${project.name} missing from llms.txt`);
    assert.ok(output.includes(project.status), `${project.name} status missing`);
    assert.ok(output.includes(project.category), `${project.name} category missing`);
    assert.ok(output.includes(project.description), `${project.name} description missing`);
    assert.ok(
      output.includes(`${BASE}${project.href}`),
      `${project.name} canonical URL missing`,
    );
    if (project.live) {
      assert.ok(output.includes(project.live), `${project.name} live URL missing`);
    }
    const example = portfolioExampleFor(project.id);
    if (example) {
      assert.ok(
        output.includes(`${BASE}${example.href}`),
        `${project.name} example URL missing`,
      );
    }
  }
});

test("buildLlmsTxt omits every archived project", () => {
  const output = buildLlmsTxt(BASE, HOME_PROJECTS, portfolioExampleFor);

  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(!output.includes(project.name), `${project.name} should not appear`);
    assert.ok(!output.includes(project.href), `${project.href} should not appear`);
  }
});

test("buildLlmsTxt names the contact door exactly once", () => {
  const absolute = buildLlmsTxt(BASE, HOME_PROJECTS, portfolioExampleFor);
  assert.equal(
    absolute.split(`\n- ${BASE}/#contact\n`).length - 1,
    1,
    "the contact door should appear once beside the core routes",
  );

  const relative = buildLlmsTxt("", HOME_PROJECTS, portfolioExampleFor);
  assert.equal(
    relative.split("\n- /#contact\n").length - 1,
    1,
    "the contact door should stay root-relative without an origin",
  );
});

test("buildLlmsTxt names the direct studio address inside the core routes", () => {
  const label = `- Contact email: ${CONTACT_EMAIL}`;
  for (const output of [
    buildLlmsTxt(BASE, HOME_PROJECTS, portfolioExampleFor),
    buildLlmsTxt("", HOME_PROJECTS, portfolioExampleFor),
  ]) {
    assert.equal(
      output.split(label).length - 1,
      1,
      "the direct address should appear exactly once",
    );
    const routesAt = output.indexOf("## Core routes");
    const emailAt = output.indexOf(label);
    const productsAt = output.indexOf("## Advertised products");
    assert.ok(
      routesAt !== -1 && emailAt > routesAt && emailAt < productsAt,
      "the direct address belongs to the core-routes area",
    );
  }
});

test("GET /llms.txt returns plain text with cache headers", async () => {
  const response = await GET();
  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("Content-Type"),
    "text/plain; charset=utf-8",
  );
  assert.equal(
    response.headers.get("Cache-Control"),
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600",
  );
  const body = await response.text();
  for (const project of HOME_PROJECTS) {
    assert.ok(body.includes(project.name), `${project.name} missing from route body`);
  }
  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(!body.includes(project.name), `${project.name} leaked into route body`);
  }
});

test("GET /llms.txt emits NEXT_PUBLIC_SITE_ORIGIN and never a furma.tech origin", async () => {
  const body = await getLlmsTxtWithOrigin("https://origin.example.com");
  assert.ok(body.includes("https://origin.example.com/portfolio"), body);
  assert.ok(body.includes("https://origin.example.com/#contact"), body);
  assert.ok(body.includes(`- Contact email: ${CONTACT_EMAIL}`), body);
  assert.ok(
    body.includes(`https://origin.example.com${HOME_PROJECTS[0].href}`),
    "product case URLs carry the configured origin",
  );
  assert.ok(
    !withoutContactEmail(body).includes("furma.tech"),
    "the studio email is the only permitted furma.tech string",
  );
});

test("GET /llms.txt emits relative doors and never a furma.tech origin when no origin is configured", async () => {
  const body = await getLlmsTxtWithOrigin(undefined);
  assert.ok(body.includes("\n- /portfolio\n"), body);
  assert.ok(body.includes("\n- /#contact\n"), body);
  assert.ok(body.includes(`- Contact email: ${CONTACT_EMAIL}`), body);
  assert.ok(
    body.includes(`- Canonical case URL: ${HOME_PROJECTS[0].href}`),
    "case URLs stay relative without a configured origin",
  );
  assert.ok(
    !withoutContactEmail(body).includes("furma.tech"),
    "the studio email is the only permitted furma.tech string",
  );
});

test("the smoke gate requests /llms.txt", () => {
  const smokeSource = readFileSync(
    new URL("../scripts/smoke.mjs", import.meta.url),
    "utf8",
  );
  assert.match(smokeSource, /get\(\s*["']\/llms\.txt["']\s*\)/);
});
