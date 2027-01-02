/**
 * The hero and the footer are one screen each, and the page is a page.
 *
 * Both are printed in the same dots, held to the same ink ceiling.
 *
 * This file locks the decisions the owner's brief put in place:
 *
 * - The hero carries **no scroll cue** — no label, no rule. The wave itself
 *   says that the page continues: after five seconds of an idle reader a
 *   swell crosses the panel from the top right to the bottom left.
 * - The wave is held to **two opposite corners** and the bottom-left lobe
 *   prints the same wave as the top-right lobe, mirrored. One plate, printed
 *   twice.
 * - The footer is a landscape the reader can touch. See tests/shore.test.ts.
 *
 * Run: `node --test "tests/*.test.ts"`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const home = read("../src/components/home/PlasticHome.tsx");
const wave = read("../src/components/dither-wave-tw.tsx");
const css = read("../src/app/globals.css");
/* The footer is the site's, not the home's: it lives in one component and
   closes every page that ends in water. */
const footer = read("../src/components/studio/StudioWaterFooter.tsx");
const portfolio = read("../src/components/portfolio/PortfolioListView.tsx");
const slide = read("../src/components/home/PrintedPicture.tsx");

test("the hero carries no scroll cue", () => {
  assert.ok(
    !/plastic-hero-scroll-cue/.test(home),
    "the hero must not carry a scroll cue",
  );
  assert.ok(
    !/plastic-hero-scroll-cue/.test(css),
    "the scroll cue's rule must be gone with it",
  );
  assert.ok(
    !/>\s*Scroll\s*</.test(home),
    "the hero must not carry a scroll label",
  );
});

test("the hero carries no premise copy", () => {
  assert.ok(
    !/Bootstrapped studio building industry SaaS/.test(home),
    "the premise copy must be gone",
  );
  assert.ok(
    !/Aitlas AI ecosystem/.test(home),
    "the premise copy must be gone",
  );
});

test("the wave is held to two opposite corners, one plate printed twice", () => {
  // The bottom-left lobe samples the same field, mirrored.
  assert.ok(
    /sampleField\(\s*field,\s*fieldColumns,\s*fieldRows,\s*1 - u,\s*1 - v\s*\)/.test(
      wave,
    ),
    "the bottom-left lobe must print the wave mirrored",
  );
  // The light is held by two lobes, one in each corner at rest. That they rest
  // in opposite corners, and that a hand can take them, is tests/lobes.test.ts.
  assert.ok(
    /lobes\?\.topRight/.test(wave) && /lobes\?\.bottomLeft/.test(wave),
    "the light must be held by a top-right and a bottom-left lobe",
  );
});

test("the swell waits for an idle reader and honours reduced motion", () => {
  assert.ok(
    /idleCue\??:\s*boolean/.test(wave),
    "the wave must offer the idle cue",
  );
  assert.ok(
    /idleCueDelay\??:\s*number/.test(wave),
    "the wave must offer the delay before the swell crosses",
  );
  assert.ok(
    /if \(!idleCue \|\| reduceMotion\) return -1;/.test(wave),
    "the swell must not run when the reader asked for less motion",
  );
  assert.ok(
    /idleCueDelay=\{5000\}/.test(home),
    "the hero must ask for the swell after five idle seconds",
  );
  assert.ok(
    /idleCue\b/.test(home),
    "the hero must ask for the swell",
  );
});

test("the footer is one live picture behind its words, on the page's own paper", () => {
  assert.match(footer, /<ShoreScene surfaceRef=\{plateRef\}/);
  const type = footer.indexOf("We build software");
  const colophon = footer.indexOf("© 2027 Furma.tech");
  assert.ok(type > 0 && colophon > type);
  assert.match(css, /\.shore-plate \{[^}]*background: var\(--background\)/);
  assert.doesNotMatch(css, /--plate-sunset/);
  assert.match(css, /\.dither-wave \{[^}]*position: absolute;[^}]*inset: 0;/);
  assert.ok(!existsSync(fileURLToPath(new URL("../src/components/liquid-ascii-tw.tsx", import.meta.url))));
});

test("the portfolio page closes in the site's footer", () => {
  assert.ok(
    /<StudioWaterFooter/.test(portfolio),
    "the portfolio page must carry the site's footer",
  );
  // One footer for the whole site: the home's closing panel is the same
  // component, not a second copy of the plate.
  assert.ok(
    /<StudioWaterFooter[\s\S]{0,120}variant="panel"/.test(home),
    "the home must close with the same footer, as a panel",
  );
});

test("the portfolio outro says hello rather than pitching a build", () => {
  assert.ok(
    !portfolio.includes("Let's build together"),
    "the outro must not invite building work",
  );
  const outro = portfolio.slice(portfolio.indexOf("portfolio-outro-title"));
  assert.match(outro, /Say hello\./);
  assert.match(outro, /href="\/#contact"/);
  assert.match(outro, /Back to home/);
});

test("the active home cover loads eagerly and inactive covers stay lazy", () => {
  const eager = /loading=\{isActive \? "eager" : "lazy"\}/g;
  const priority = /fetchPriority=\{isActive \? "high" : undefined\}/g;
  assert.equal(
    [...slide.matchAll(eager)].length,
    1,
    "the cover image must load eagerly only when the slide is active",
  );
  assert.equal(
    [...slide.matchAll(priority)].length,
    1,
    "the cover image must carry high fetch priority only when the slide is active",
  );
});

test("the case-page plates print still, with square chart marks", () => {
  const names = [
    "FinanceHubHero",
    "AitlasHero",
    "RestauManagerHero",
    "GuideToursHero",
  ];
  for (const name of names) {
    const source = read(`../src/components/heroes/${name}.tsx`);
    assert.ok(
      !source.includes("animate-pulse"),
      `${name} must not pulse`,
    );
  }

  const finance = read("../src/components/heroes/FinanceHubHero.tsx");
  for (const match of finance.matchAll(/d="([^"]*)"/g)) {
    assert.ok(
      !/[QT]/.test(match[1]),
      `the chart must run in straight segments, got a curve in "${match[1]}"`,
    );
  }
  assert.ok(
    !/<circle/.test(finance),
    "the chart marks must be square rects, not circles",
  );

  for (const name of names.slice(1)) {
    assert.ok(
      /<circle/.test(read(`../src/components/heroes/${name}.tsx`)),
      `${name} keeps its static indicator dots`,
    );
  }
  assert.ok(
    !/pulse-glow/.test(css),
    "globals.css must not keep the unused pulse-glow keyframes",
  );
});
