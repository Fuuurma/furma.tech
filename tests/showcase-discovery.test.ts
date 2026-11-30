import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const WATER_FOOTER = "../src/components/studio/StudioWaterFooter.tsx";
const SITE_FOOTER = "../src/components/studio/StudioSiteFooter.tsx";
const SHOWCASE_PAGE = "../src/app/showcase/page.tsx";

function filmsLink(source: string, file: string): string {
  const match = source.match(/<Link\b[^>]*href="\/showcase"[\s\S]*?<\/Link>/);
  assert.ok(match, `${file} must link to /showcase`);
  return match[0];
}

function visibleText(element: string): string {
  return element
    .replace(/<[^>]*aria-hidden[^>]*>[\s\S]*?<\/[^>]+>/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

test("the water footer's portfolio plate offers the films journey", () => {
  const link = filmsLink(read(WATER_FOOTER), WATER_FOOTER);
  assert.match(
    visibleText(link),
    /Films/,
    "the water footer's /showcase link must be labelled Films",
  );
  assert.match(link, /plastic-label/, "the films link must reuse the house label");
  assert.match(link, /studio-plate__ink/, "the films link must take the plate's ink");
  assert.match(link, /motion-link-subtle/, "the films link must reuse the house link rule");
  assert.match(link, /data-screen-reserve/, "the films link must keep the ink off the type");
});

test("the site footer's studio list offers the films journey", () => {
  const source = read(SITE_FOOTER);
  const link = filmsLink(source, SITE_FOOTER);
  assert.match(
    visibleText(link),
    /Films/,
    "the site footer's /showcase link must be labelled Films",
  );
  const contact = source.indexOf('href="/#contact"');
  const brand = source.indexOf('href="/brand"');
  const films = source.indexOf('href="/showcase"');
  assert.ok(contact !== -1 && brand !== -1 && films !== -1);
  assert.ok(
    contact < films && films < brand,
    "Films must sit between Contact and Brand in the studio list",
  );
});

test("the showcase page sets the film line on the type ladder", () => {
  const source = read(SHOWCASE_PAGE);
  const line = source.match(/<p\b[^>]*>\s*\{item\.line\}\s*<\/p>/);
  assert.ok(line, "the showcase page must render each film's line");
  assert.match(
    line[0],
    /text-small/,
    "the film line must use the ladder's text-small step",
  );
  assert.doesNotMatch(
    source,
    /text-\[12px\]/,
    "the showcase page must not carry a one-off 12px size",
  );
});
