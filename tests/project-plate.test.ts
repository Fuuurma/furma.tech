/**
 * The plate is the picture's own box.
 *
 * The cover used to give a picture a frame the size of the room it was in, and
 * the picture (a 520:340 drawing) letterboxed inside it: a grey bar down two
 * sides on a desk, a grey slab above and below on a phone. The plate is now
 * sized from the picture's ratio, so the paper is one even margin. That holds
 * only while every picture keeps that ratio, and while every layout the data
 * names has something that renders it.
 *
 * Run: `node --test "tests/*.test.ts"`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HOME_PROJECTS, ARCHIVED_PROJECTS } from "../src/lib/home-projects.ts";
import { PRODUCT_SCREENS } from "../src/lib/product-screens.ts";

const root = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const css = readFileSync(root("src/app/globals.css"), "utf8");
const slide = readFileSync(root("src/components/home/PlasticProjectSlide.tsx"), "utf8");
const projectHeroesSource = readFileSync(root("src/lib/project-heroes.ts"), "utf8");
const archivedHeroesSource = readFileSync(
  root("src/lib/archived-project-heroes.ts"),
  "utf8",
);
const coverSource = readFileSync(
  root("src/components/ui/project/ProjectCoverVisual.tsx"),
  "utf8",
);

const heroMapKeys = (source: string, name: string): string[] => {
  const body = source.match(
    new RegExp(`export const ${name}[^=]*=\\s*\\{([\\s\\S]*?)\\n\\};`),
  )?.[1];
  assert.ok(body, `${name} must be exported as an object literal`);
  return [...body.matchAll(/^\s*["']?([A-Za-z0-9-]+)["']?\s*:/gm)].map(
    (match) => match[1],
  );
};

test("the plate takes the ratio the pictures are drawn at", () => {
  const frame = css.match(/\.plastic-cover__frame\s*\{([^}]*)\}/g)?.join("\n") ?? "";
  assert.match(frame, /aspect-ratio:\s*520\s*\/\s*340/, "the plate must be 520:340");
});

test("every picture is drawn at the plate's ratio", () => {
  const dir = root("src/components/heroes");
  const files = readdirSync(dir).filter((f) => f.endsWith("Hero.tsx"));
  assert.ok(files.length >= HOME_PROJECTS.length, "every project needs a picture");
  for (const file of files) {
    const source = readFileSync(`${dir}/${file}`, "utf8");
    assert.match(
      source,
      /viewBox="0 0 520 340"/,
      `${file} must be drawn at 520:340 or the plate letterboxes it again`,
    );
  }
});

test("every layout the data names has a renderer", () => {
  const renderers = slide.match(/const LAYOUT_RENDERERS[^{]*\{([^}]*)\}/)?.[1] ?? "";
  for (const { id, layout } of HOME_PROJECTS) {
    assert.ok(
      new RegExp(`["']?${layout}["']?\\s*:`).test(renderers),
      `${id} names the layout "${layout}", which has no renderer`,
    );
  }
});

test("no layout sets a title over the picture", () => {
  assert.doesNotMatch(slide, /--overlay|LayoutOverlay/, "the overlay layout is gone");
});

test("a field is never smaller than 16px on a touch screen", () => {
  // Anything smaller makes iOS Safari zoom the page when a field takes focus.
  const touch = css.match(
    /@media \(pointer: coarse\), \(max-width: 900px\)\s*\{\s*\.plastic-field\s*\{([^}]*)\}/,
  );
  assert.ok(touch, "the touch rule for .plastic-field must exist");
  assert.match(touch[1], /font-size:\s*max\(16px/);
});

test("a deep link to #contact is read before the hash is synced", () => {
  // On mount the section sync sees index 0. It has to run after the effect
  // that reads the incoming contact link, or /#contact (the site's contact
  // address, and the portfolio's "Get in touch") opens the hero.
  const home = readFileSync(root("src/components/home/PlasticHome.tsx"), "utf8");
  const reads = home.indexOf("applyContactLink()");
  const syncs = home.indexOf("syncContactLocation(activeIndex)");
  assert.ok(reads > 0 && syncs > 0, "both effects must exist");
  assert.ok(reads < syncs, "the contact link must be read before it is synced");
});

test("the advertised hero map covers exactly the advertised products without screens", () => {
  const screened = new Set(Object.keys(PRODUCT_SCREENS));
  assert.deepEqual(
    new Set(heroMapKeys(projectHeroesSource, "PROJECT_HERO_MAP")),
    new Set(
      HOME_PROJECTS.map((project) => project.id).filter(
        (id) => !screened.has(id),
      ),
    ),
  );
});

test("the archived hero map covers exactly the archived catalogue", () => {
  assert.deepEqual(
    new Set(heroMapKeys(archivedHeroesSource, "ARCHIVED_PROJECT_HERO_MAP")),
    new Set(ARCHIVED_PROJECTS.map((project) => project.id)),
  );
});

test("the advertised and archived hero maps are disjoint", () => {
  const advertised = new Set(
    heroMapKeys(projectHeroesSource, "PROJECT_HERO_MAP"),
  );
  for (const id of heroMapKeys(
    archivedHeroesSource,
    "ARCHIVED_PROJECT_HERO_MAP",
  )) {
    assert.ok(!advertised.has(id), `${id} is in both hero maps`);
  }
});

test("the advertised map statically imports only advertised hero art", () => {
  for (const name of [
    "AitlasHero",
    "RestauManagerHero",
    "GuideToursHero",
    "FinanceHubHero",
    "PicksTrackerHero",
    "LinkUpHero",
    "OneToManyHero",
    "OpenGovernHero",
  ]) {
    assert.ok(
      !projectHeroesSource.includes(name),
      `archived hero ${name} must stay out of the advertised map`,
    );
  }
  for (const name of [
    "PondHero",
    "QArtHero",
    "BloxsHero",
    "RenfeHero",
  ]) {
    assert.ok(
      projectHeroesSource.includes(name),
      `advertised hero ${name} must be statically imported`,
    );
  }
  for (const name of ["TicTacToeHero", "GambitDeckHero"]) {
    assert.ok(
      !projectHeroesSource.includes(name),
      `screened product hero ${name} must stay out of the advertised map`,
    );
  }
});

test("the archived map statically imports only archived hero art", () => {
  for (const name of [
    "PondHero",
    "QArtHero",
    "BloxsHero",
    "RenfeHero",
  ]) {
    assert.ok(
      !archivedHeroesSource.includes(name),
      `advertised hero ${name} must stay out of the archived map`,
    );
  }
  for (const name of [
    "AitlasHero",
    "RestauManagerHero",
    "GuideToursHero",
    "FinanceHubHero",
    "PicksTrackerHero",
    "LinkUpHero",
    "OneToManyHero",
    "OpenGovernHero",
  ]) {
    assert.ok(
      archivedHeroesSource.includes(name),
      `archived hero ${name} must be statically imported`,
    );
  }
});

test("hero art and the case-page cover carry no client directive", () => {
  const dir = root("src/components/heroes");
  const files = readdirSync(dir)
    .filter((file) => file.endsWith("Hero.tsx"))
    .map((file) => `${dir}/${file}`);
  files.push(root("src/components/ui/project/ProjectCoverVisual.tsx"));
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(
      source,
      /^[ \t]*["']use client["'][ \t]*;?[ \t]*$/m,
      `${file} must render as markup, not a hydrated component`,
    );
  }
});

test("the case-page cover resolves advertised and archived art through one lookup", () => {
  assert.match(coverSource, /ALL_PROJECT_HERO_MAP\[projectId\]/);
  const lookup = archivedHeroesSource.match(
    /export const ALL_PROJECT_HERO_MAP[^=]*=\s*\{([\s\S]*?)\n\};/,
  )?.[1];
  assert.ok(lookup, "ALL_PROJECT_HERO_MAP must be exported as an object literal");
  assert.match(lookup, /\.\.\.PROJECT_HERO_MAP/);
  assert.match(lookup, /\.\.\.ARCHIVED_PROJECT_HERO_MAP/);
});

test("the case-page cover tries a real screen before film or hero art", () => {
  assert.match(coverSource, /getProductScreen\(projectId\)/);
  assert.match(coverSource, /Product screen/);
  const screenAt = coverSource.indexOf("getProductScreen(projectId)");
  const filmAt = coverSource.indexOf("getShowcaseFilm(projectId)");
  const heroAt = coverSource.indexOf("ALL_PROJECT_HERO_MAP[projectId]");
  assert.ok(screenAt !== -1 && filmAt !== -1 && heroAt !== -1);
  assert.ok(
    screenAt < filmAt && filmAt < heroAt,
    "the cover must try screen, then film, then hero art",
  );
});
