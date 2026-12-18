import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import {
  CURRENT_SHOWCASE,
  buildShowcaseItems,
} from "../src/lib/showcase-films.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { PORTFOLIO_EXAMPLES, portfolioExampleFor } = await import(
  "../src/lib/portfolio-examples.ts"
);

const pageSource = readFileSync(
  fileURLToPath(new URL("../src/app/showcase/page.tsx", import.meta.url)),
  "utf8",
);

const ITEMS = buildShowcaseItems(HOME_PROJECTS, portfolioExampleFor);
const EXAMPLE_HREFS = new Set(PORTFOLIO_EXAMPLES.map((example) => example.href));

test("every filmed showcase entry resolves an example href present in PORTFOLIO_EXAMPLES", () => {
  assert.ok(CURRENT_SHOWCASE.length > 0);
  for (const entry of CURRENT_SHOWCASE) {
    const project = HOME_PROJECTS.find((p) => p.href === entry.href);
    assert.ok(project, `no HOME_PROJECTS row for ${entry.href}`);
    const example = portfolioExampleFor(project.id);
    assert.ok(example, `${project.id} must have a portfolio example`);
    const item = ITEMS.find((i) => i.id === project.id);
    assert.ok(item, `no showcase item for ${project.id}`);
    assert.equal(
      item.tryHref,
      example.href,
      `${project.id} must door to its catalogue example`,
    );
    assert.ok(
      EXAMPLE_HREFS.has(example.href),
      `${example.href} must be a PORTFOLIO_EXAMPLES href`,
    );
    assert.ok(
      item.tryHref?.endsWith("#example"),
      `${project.id} try door must target the case page's example anchor`,
    );
    assert.equal(
      item.href,
      project.href,
      `${project.id} keeps its case-study href`,
    );
  }
});

test("no showcase entry without an example silently gains a door", () => {
  const items = buildShowcaseItems(HOME_PROJECTS, () => undefined);
  assert.equal(items.length, HOME_PROJECTS.length);
  for (const item of items) {
    assert.equal(item.tryHref, undefined, `${item.id} must not gain a try door`);
    assert.equal(item.example, undefined, `${item.id} must not gain an example door`);
  }
});

test("every showcase entry ends with exactly one example door", () => {
  for (const item of ITEMS) {
    const doors = [item.tryHref, item.example?.href].filter(
      (href): href is string => typeof href === "string",
    );
    assert.equal(
      doors.length,
      1,
      `${item.id} must carry exactly one example door, got ${doors.length}`,
    );
    assert.ok(
      EXAMPLE_HREFS.has(doors[0] ?? ""),
      `${item.id} doors to ${doors[0]}, which is not a PORTFOLIO_EXAMPLES href`,
    );
  }
});

test("film-less entries keep the predecessor's example door unchanged", () => {
  const doors = ITEMS.filter((item) => item.film === undefined);
  assert.equal(doors.length, HOME_PROJECTS.length - CURRENT_SHOWCASE.length);
  for (const item of doors) {
    const project = HOME_PROJECTS.find((p) => p.id === item.id);
    assert.ok(project, `no HOME_PROJECTS row for ${item.id}`);
    assert.equal(item.tryHref, undefined, `${item.id} must not gain a try door`);
    assert.ok(item.example, `${item.id} must keep its example door`);
    assert.equal(item.example.href, `${project.href}#example`);
    assert.ok(item.example.action.trim().length > 0);
    assert.equal(item.href, undefined, `${item.id} must not gain a case-study link`);
  }
});

test("the showcase page renders the try door with the product name beside the case study", () => {
  const links = pageSource.match(/<Link\b[\s\S]*?<\/Link>/g) ?? [];
  const tryLinks = links.filter((el) => el.includes("Try the example"));
  assert.equal(
    tryLinks.length,
    1,
    "the page must render exactly one try-door link template",
  );
  const link = tryLinks[0] ?? "";
  assert.ok(
    link.includes("href={item.tryHref}"),
    "the try door must use the item's resolved tryHref",
  );
  assert.ok(
    link.includes("aria-label={`Try the example: ${item.name}`}"),
    "the try door's accessible name must carry the product name",
  );
  assert.match(
    link,
    /Try the example\s*<span aria-hidden[^>]*>→<\/span>/,
    "the try door keeps the visible label and decorative arrow",
  );
  assert.match(
    pageSource,
    /\{item\.tryHref\s*\?\s*\(\s*<Link/,
    "the try door must stay behind the item.tryHref guard",
  );
  assert.match(
    pageSource,
    /\{item\.href\s*\?\s*\(\s*<Link[\s\S]*?Case study[\s\S]*?<\/Link>/,
    "the case-study link must stay unchanged",
  );
});
