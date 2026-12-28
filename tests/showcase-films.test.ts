/**
 * Showcase film contracts: films exist only for advertised work, and
 * public/showcase ships only the catalogue pairs and product screens.
 *
 * Run: `node --test tests/showcase-films.test.ts`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { ARCHIVED_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { PRODUCT_SCREENS } from "../src/lib/product-screens.ts";
import { CURRENT_SHOWCASE, SHOWCASE_FILMS } from "../src/lib/showcase-films.ts";

const publicFile = (p: string) => new URL(`../public${p}`, import.meta.url);
const srcDir = new URL("../src/", import.meta.url);
const showcaseDir = new URL("../public/showcase/", import.meta.url);

const KEEP_SLUGS = ["puta-renfe", "qart", "tictactoe"];
const SCREEN_BYTE_CAP = 120_000;

const CATALOGUE_IDS = new Set(HOME_PROJECTS.map((p) => p.id));
const ARCHIVED_IDS = new Set(ARCHIVED_PROJECTS.map((p) => p.id));

function jpegDimensions(path: string): { width: number; height: number } {
  const buf = readFileSync(path);
  assert.equal(buf[0], 0xff, `${path} is not a JPEG`);
  assert.equal(buf[1], 0xd8, `${path} is not a JPEG`);
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      i += 2;
      continue;
    }
    const length = buf.readUInt16BE(i + 2);
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      return {
        height: buf.readUInt16BE(i + 5),
        width: buf.readUInt16BE(i + 7),
      };
    }
    i += 2 + length;
  }
  throw new Error(`${path}: no JPEG frame header found`);
}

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

test("every product screen ships as a real capture at its declared size", () => {
  for (const screen of Object.values(PRODUCT_SCREENS)) {
    const path = publicFile(screen.src);
    assert.ok(existsSync(path), `missing public${screen.src}`);
    const { width, height } = jpegDimensions(path);
    assert.equal(width, screen.width, `${screen.src} width`);
    assert.equal(height, screen.height, `${screen.src} height`);
    assert.ok(
      statSync(path).size <= SCREEN_BYTE_CAP,
      `${screen.src} exceeds ${SCREEN_BYTE_CAP} bytes`,
    );
  }
});

test("no showcase film advertises paused work", () => {
  for (const id of Object.keys(SHOWCASE_FILMS)) {
    assert.ok(CATALOGUE_IDS.has(id), `showcase film "${id}" is not advertised work`);
    assert.ok(!ARCHIVED_IDS.has(id), `showcase film "${id}" advertises archived work`);
  }
});

test("every advertised case page projectId proves itself by film or screen", () => {
  const dir = new URL("../src/app/portfolio/", import.meta.url);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const page = new URL(`${entry.name}/page.tsx`, dir);
    if (!existsSync(page)) continue;
    const id = readFileSync(page, "utf8").match(/projectId="([^"]+)"/)?.[1];
    if (!id) continue;
    if (ARCHIVED_IDS.has(id)) continue; // archived pages fall back to their concept visual
    assert.ok(CATALOGUE_IDS.has(id), `unknown projectId "${id}"`);
    assert.ok(
      SHOWCASE_FILMS[id] || PRODUCT_SCREENS[id],
      `no film or screen for projectId "${id}"`,
    );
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

test("public/showcase holds exactly the catalogue film pairs and screens", () => {
  const expected = [
    ...KEEP_SLUGS.flatMap((slug) => [`${slug}.jpg`, `${slug}.mp4`]),
    ...Object.values(PRODUCT_SCREENS).map((screen) =>
      screen.src.slice("/showcase/".length),
    ),
  ].sort();
  assert.deepEqual(readdirSync(showcaseDir).sort(), expected);
});

test("a product without a film shows its real screen on the showcase page", () => {
  const page = readFileSync(
    new URL("../src/app/showcase/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /getProductScreen\(item\.id\)/);
  assert.doesNotMatch(page, /PROJECT_HERO_MAP|Concept visual/);
});
