import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { ARCHIVED_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";
import {
  CURRENT_SHOWCASE,
  SHOWCASE_FILMS,
  buildShowcaseItems,
  type ShowcaseItem,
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

const { portfolioExampleFor } = await import("../src/lib/portfolio-examples.ts");
const SHOWCASE_ITEMS = buildShowcaseItems(HOME_PROJECTS, portfolioExampleFor);

function itemFor(id: string): ShowcaseItem {
  const item = SHOWCASE_ITEMS.find((entry) => entry.id === id);
  assert.ok(item, `no showcase item for ${id}`);
  return item;
}

test("the showcase lists all nine advertised products in HOME_PROJECTS order", () => {
  assert.equal(SHOWCASE_ITEMS.length, 9);
  assert.equal(SHOWCASE_ITEMS.length, HOME_PROJECTS.length);
  assert.deepEqual(
    SHOWCASE_ITEMS.map((item) => item.id),
    HOME_PROJECTS.map((project) => project.id),
  );
});

test("film entries keep their CURRENT_SHOWCASE fields verbatim", () => {
  const filmed = SHOWCASE_ITEMS.filter((item) => item.film !== undefined);
  assert.equal(filmed.length, CURRENT_SHOWCASE.length);
  for (const item of filmed) {
    const entry = CURRENT_SHOWCASE.find((e) => e.href === item.href);
    assert.ok(entry, `${item.id} must resolve to a CURRENT_SHOWCASE entry`);
    assert.equal(item.name, entry.name);
    assert.equal(item.kind, entry.kind);
    assert.equal(item.status, entry.status);
    assert.equal(item.line, entry.line);
    assert.equal(item.href, entry.href);
    assert.equal(item.film, entry.film);
    assert.equal(item.example, undefined);
  }
});

test("the three filmed products keep slug, label, summary, mp4 and poster", () => {
  for (const entry of CURRENT_SHOWCASE) {
    const project = HOME_PROJECTS.find((p) => p.href === entry.href);
    assert.ok(project, `no HOME_PROJECTS row for ${entry.href}`);
    const item = itemFor(project.id);
    const film = SHOWCASE_FILMS[project.id];
    assert.ok(film, `no SHOWCASE_FILMS entry for ${project.id}`);
    assert.equal(item.film?.slug, film.slug);
    assert.equal(item.film?.label, film.label);
    assert.equal(item.film?.summary, film.summary);
    assert.equal(item.film?.mp4, film.mp4);
    assert.equal(item.film?.poster, film.poster);
    assert.equal(item.href, project.href);
    assert.ok(item.href && !item.href.includes("#"));
  }
});

test("non-film entries door to the case-page example with honest copy", () => {
  const doors = SHOWCASE_ITEMS.filter((item) => item.film === undefined);
  assert.equal(doors.length, 6);
  for (const item of doors) {
    const project = HOME_PROJECTS.find((p) => p.id === item.id);
    assert.ok(project, `no HOME_PROJECTS row for ${item.id}`);
    assert.equal(item.name, project.name);
    assert.equal(item.kind, project.category);
    assert.equal(item.status, project.status);
    assert.equal(item.href, undefined);
    assert.ok(item.example, `${item.id} must carry an example door`);
    assert.equal(item.example.href, `${project.href}#example`);
    assert.ok(item.example.action.trim().length > 0);
  }
});

test("every non-film door reuses the portfolio-examples action verb", () => {
  for (const item of SHOWCASE_ITEMS.filter((entry) => entry.film === undefined)) {
    const catalogue = portfolioExampleFor(item.id);
    assert.ok(catalogue, `${item.id} must have a portfolio-examples entry`);
    assert.ok(item.example);
    assert.equal(item.example.action, catalogue.action);
    assert.equal(item.example.href, catalogue.href);
  }
});

test("no archived project appears in the showcase", () => {
  const archivedIds = new Set(ARCHIVED_PROJECTS.map((p) => p.id));
  const archivedHrefs = new Set(ARCHIVED_PROJECTS.map((p) => p.href));
  for (const item of SHOWCASE_ITEMS) {
    assert.ok(!archivedIds.has(item.id), `${item.id} is archived`);
    const targets = [item.href, item.example?.href.split("#")[0]];
    for (const target of targets) {
      assert.ok(
        !target || !archivedHrefs.has(target),
        `${target} is an archived project page`,
      );
    }
  }
});
