/**
 * Showcase film contracts: films exist only for advertised work, and
 * public/showcase ships only the catalogue pairs.
 *
 * Run: `node --test tests/showcase-films.test.ts`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { ARCHIVED_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { CURRENT_SHOWCASE, SHOWCASE_FILMS } from "../src/lib/showcase-films.ts";

const publicFile = (p: string) => new URL(`../public${p}`, import.meta.url);
const srcDir = new URL("../src/", import.meta.url);
const showcaseDir = new URL("../public/showcase/", import.meta.url);

const KEEP_SLUGS = ["puta-renfe", "qart", "tictactoe"];

const CATALOGUE_IDS = new Set(HOME_PROJECTS.map((p) => p.id));
const ARCHIVED_IDS = new Set(ARCHIVED_PROJECTS.map((p) => p.id));

test("every film the site references ships an mp4 and a poster", () => {
  const films = [
    ...Object.values(SHOWCASE_FILMS),
    ...CURRENT_SHOWCASE.map((entry) => entry.film),
  ];
  for (const film of films) {
    for (const p of [film.mp4, film.poster]) {
      assert.ok(existsSync(publicFile(p)), `missing public${p}`);
    }
  }
});

test("no showcase film advertises paused work", () => {
  for (const id of Object.keys(SHOWCASE_FILMS)) {
    assert.ok(CATALOGUE_IDS.has(id), `showcase film "${id}" is not advertised work`);
    assert.ok(!ARCHIVED_IDS.has(id), `showcase film "${id}" advertises archived work`);
  }
});

test("every advertised case page projectId has a showcase film", () => {
  const dir = new URL("../src/app/portfolio/", import.meta.url);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const page = new URL(`${entry.name}/page.tsx`, dir);
    if (!existsSync(page)) continue;
    const id = readFileSync(page, "utf8").match(/projectId="([^"]+)"/)?.[1];
    if (!id) continue;
    if (ARCHIVED_IDS.has(id)) continue; // archived pages fall back to their concept visual
    assert.ok(CATALOGUE_IDS.has(id), `unknown projectId "${id}"`);
    assert.ok(SHOWCASE_FILMS[id], `no film for projectId "${id}"`);
  }
});

test("production source has no studio reel or dead showcase index", () => {
  const offenders: string[] = [];
  const walk = (dir: URL): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = new URL(
        entry.isDirectory() ? `${entry.name}/` : entry.name,
        dir,
      );
      if (entry.isDirectory()) {
        walk(child);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const source = readFileSync(child, "utf8");
        if (/STUDIO_REEL|SHOWCASE_INDEX|studio[- ]reel/i.test(source)) {
          offenders.push(child.pathname);
        }
      }
    }
  };
  walk(srcDir);
  assert.deepEqual(offenders, []);
});

test("public/showcase holds exactly the catalogue film pairs", () => {
  const expected = KEEP_SLUGS.flatMap((slug) => [`${slug}.jpg`, `${slug}.mp4`]).sort();
  assert.deepEqual(readdirSync(showcaseDir).sort(), expected);
});
