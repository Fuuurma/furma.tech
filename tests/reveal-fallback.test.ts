import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { revealShown } from "../src/hooks/useScroll.ts";
import type { RevealStatus } from "../src/hooks/useScroll.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const hookSource = read("src/hooks/useScroll.ts");
const scrollRevealSource = read("src/components/ui/ScrollReveal.tsx");
const splitSource = read("src/components/motion/SplitReveal.tsx");
const staggerSource = read("src/components/motion/StaggerReveal.tsx");
const cssSource = read("src/app/globals.css");

test("only an armed, unrevealed element may hide", () => {
  const cases: [RevealStatus, boolean][] = [
    ["pending", true],
    ["waiting", false],
    ["revealed", true],
  ];
  for (const [status, shown] of cases) {
    assert.equal(
      revealShown(status),
      shown,
      `${status}: server and first client render, delayed scripts and a ` +
        "missing observer all stay readable; only an armed element below " +
        "the fold may hide",
    );
  }
});

test("useInView starts pending and arms only on a live observer", () => {
  assert.match(
    hookSource,
    /useState<RevealStatus>\('pending'\)/,
    "the initial state must be the readable pending state",
  );
  assert.match(
    hookSource,
    /typeof IntersectionObserver !== 'function'/,
    "a client without IntersectionObserver must keep the readable state",
  );
  assert.match(
    hookSource,
    /getBoundingClientRect\(\)/,
    "the first check must read the viewport synchronously so content already " +
      "in view is never flashed hidden between arming and the first callback",
  );
  assert.match(
    hookSource,
    /s === 'revealed' \? s : 'waiting'/,
    "waiting is the only state that may hide, and revealed must stay terminal",
  );
});

test("ScrollReveal and StaggerChildren share the one readiness decision", () => {
  const hookCalls = scrollRevealSource.match(/useInView\(/g) ?? [];
  assert.equal(
    hookCalls.length,
    2,
    "ScrollReveal and StaggerChildren must both observe through useInView",
  );
  const shownCalls = scrollRevealSource.match(/revealShown\(/g) ?? [];
  assert.equal(
    shownCalls.length,
    2,
    "both components must read the shared readiness predicate",
  );
  assert.match(
    scrollRevealSource,
    /\$\{shown \? "visible" : ""\}/,
    "the visible class — the only thing standing between the reveal classes " +
      "and the hidden CSS — must follow the shared decision, so pending and " +
      "no-observer markup stays readable",
  );
});

test("SplitReveal keeps the heading readable until the reveal arms", () => {
  assert.match(
    splitSource,
    /trigger \?\?/,
    "the explicit trigger override must keep deciding visibility first",
  );
  assert.match(
    splitSource,
    /revealShown\(/,
    "the scroll path must read the shared readiness predicate",
  );
  assert.match(
    splitSource,
    /aria-label=\{text\}/,
    "the heading's accessible name must survive the split markup",
  );
  assert.match(
    splitSource,
    /as: Tag = "span"/,
    "the real heading element (h1/h2/…) must stay the rendered tag",
  );
  assert.match(
    splitSource,
    /trigger !== undefined/,
    "hidden motion values may only be the mount state once a trigger owns " +
      "the reveal or the client setup is armed",
  );
});

test("StaggerReveal mounts readable and gates hidden variants the same way", () => {
  assert.match(
    staggerSource,
    /revealShown\(/,
    "StaggerReveal must read the shared readiness predicate",
  );
  assert.match(
    staggerSource,
    /initial=\{shown \? "show" : "hidden"\}/,
    "the mount state must be readable until the reveal may hide",
  );
  assert.match(
    staggerSource,
    /animate=\{shown \? "show" : "hidden"\}/,
    "the animated state must follow the same decision",
  );
});

test("a focused descendant never sits inside an invisible reveal", () => {
  for (const cls of [
    "reveal",
    "reveal-up",
    "reveal-down",
    "reveal-left",
    "reveal-right",
    "reveal-fade",
  ]) {
    assert.match(
      cssSource,
      new RegExp(`\\.${cls}:focus-within`),
      `.${cls} needs a :focus-within escape so keyboard focus inside a ` +
        "pending reveal reveals it",
    );
  }
  assert.match(
    cssSource,
    /\.stagger-reveal:focus-within > \*/,
    "StaggerReveal's framer-motion children need the same guarantee past " +
      "their inline styles",
  );
});

test("reduced motion still forces every reveal class readable", () => {
  const reducedBlock = cssSource.slice(
    cssSource.indexOf("@media (prefers-reduced-motion"),
    cssSource.indexOf("@theme inline {"),
  );
  for (const cls of [
    "reveal",
    "reveal-up",
    "reveal-down",
    "reveal-left",
    "reveal-right",
    "reveal-fade",
  ]) {
    assert.match(
      reducedBlock,
      new RegExp(`\\.${cls}(\\.visible)?[\\s,{]`),
      `the reduced-motion block must still cover .${cls}`,
    );
  }
});
