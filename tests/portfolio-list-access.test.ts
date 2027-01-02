import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  LIST_ROW_TIMING,
  expandChildStyle,
  previewVisualStyle,
  rowIndexStyle,
} from "../src/components/portfolio/portfolio-list-motion.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CSS = readFileSync(join(ROOT, "src/app/globals.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);
const ITEM = readFileSync(
  join(ROOT, "src/components/portfolio/PortfolioListItem.tsx"),
  "utf8",
);
const LIST_VIEW = readFileSync(
  join(ROOT, "src/components/portfolio/PortfolioListView.tsx"),
  "utf8",
);

interface LeafRule {
  ancestors: string[];
  selector: string;
  body: string;
}

function leafRules(css: string, ancestors: string[] = []): LeafRule[] {
  const out: LeafRule[] = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open === -1) break;
    const selector = css.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth += 1;
      else if (css[j] === "}") depth -= 1;
      j += 1;
    }
    const body = css.slice(open + 1, j - 1);
    if (body.includes("{")) {
      out.push(...leafRules(body, [...ancestors, selector]));
    } else {
      out.push({ ancestors, selector, body });
    }
    i = j;
  }
  return out;
}

const RULES = leafRules(CSS);

function declMap(body: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const m of body.matchAll(/([a-zA-Z-]+)\s*:\s*([^;]+)/g)) {
    map[m[1]] = m[2].trim();
  }
  return map;
}

function everyPart(selector: string, pattern: RegExp): boolean {
  const parts = selector
    .split(",")
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return parts.length > 0 && parts.every((part) => pattern.test(part));
}

function isClassRule(selector: string, className: string): boolean {
  return everyPart(selector, new RegExp(`^\\.${className}$`));
}

function ruleFor(className: string, prop: string): LeafRule | undefined {
  return RULES.find(
    (rule) =>
      isClassRule(rule.selector, className) &&
      declMap(rule.body)[prop] !== undefined,
  );
}

const ARMED_GUARD = String.raw`(?:\.portfolio-list-page__items\[data-armed\]\s+)?`;
const ROW_STATE = new RegExp(
  `^${ARMED_GUARD}\\.portfolio-list-page__row(?::hover|:focus-visible|:active|--expanded)$`,
);
const ROW_HOVER = /\.portfolio-list-page__row:hover/;
const ROW_INK = /var\(--background\)|var\(--row-ink\)|currentColor/;
const NO_LITERAL_INK = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;
const INK_MIX =
  /color-mix\(in oklch,\s*(?:currentColor|var\(--foreground\)|var\(--row-ink\)),\s*transparent\s*(\d+(?:\.\d+)?)%\)/;

test("the hairline between rows is painted from the theme", () => {
  const item = ruleFor("portfolio-list-page__item", "border-bottom");
  assert.ok(item, "the index item must keep a border-bottom hairline");
  const border = declMap(item.body)["border-bottom"];
  assert.match(
    border,
    /var\(--[a-z-]+\)/,
    "the hairline must come from a theme token",
  );
  assert.doesNotMatch(
    border,
    /rgba?\(\s*255|#fff\b|\bwhite\b/i,
    "no fixed light literal may paint the hairline",
  );
});

test("hovered, focused and opened rows invert on the theme's own colours", () => {
  const rules = RULES.filter((rule) => {
    if (!everyPart(rule.selector, ROW_STATE)) return false;
    const d = declMap(rule.body);
    return (
      d["background-color"] !== undefined || d["background"] !== undefined
    );
  });
  assert.ok(
    rules.length >= 2,
    "pointer and touch inversion must live in separate rules",
  );
  const covered = new Set<string>();
  for (const rule of rules) {
    const d = declMap(rule.body);
    const bg = d["background-color"] ?? d["background"];
    assert.match(
      bg,
      /var\(--foreground\)/,
      `${rule.selector}: the row ground must be var(--foreground)`,
    );
    assert.match(
      d["color"] ?? "",
      /var\(--background\)/,
      `${rule.selector}: the row ink must be var(--background)`,
    );
    assert.doesNotMatch(
      rule.body,
      NO_LITERAL_INK,
      `${rule.selector}: the inversion must not use colour literals`,
    );
    for (const part of rule.selector.split(",")) {
      const state = part.trim().match(/:(hover|focus-visible|active)$|--expanded$/);
      if (state) covered.add(state[0]);
    }
  }
  for (const state of [":hover", ":focus-visible", "--expanded", ":active"]) {
    assert.ok(covered.has(state), `no inversion rule covers ${state}`);
  }
});

test("the index rows keep their hit testing while the page is unarmed", () => {
  const inert = RULES.filter((rule) => {
    const pointerEvents = declMap(rule.body)["pointer-events"];
    if (pointerEvents === undefined) return false;
    if (!/^none$/i.test(pointerEvents.trim())) return false;
    return rule.selector.split(",").some((part) =>
      /\.portfolio-list-page__(?:items|item|row)(?:--[a-z-]+)?(?![\w-])/.test(
        part,
      ),
    );
  });
  assert.deepEqual(
    inert.map((rule) => rule.selector),
    [],
    "the index rows must stay clickable before the scripts run",
  );
});

test("a parked cursor takes no hover: the rows wait for the armed list", () => {
  const unguarded = RULES.filter(
    (rule) =>
      ROW_HOVER.test(rule.selector) && !rule.selector.includes("[data-armed]"),
  );
  assert.deepEqual(
    unguarded.map((rule) => rule.selector),
    [],
    "a row's hover must answer only after the pointer has moved",
  );
});

test("the opened row's copy stays legible on either ground", () => {
  const cases: [string, RegExp][] = [
    ["detail-meta label", /detail-meta\s+\.plastic-label/],
    ["status", /^\.portfolio-list-page__status$/],
    ["description", /^\.portfolio-list-page__description$/],
    ["cta", /^\.portfolio-list-page__cta$/],
  ];
  for (const [name, pattern] of cases) {
    const rule = RULES.find((r) =>
      pattern.test(r.selector.replace(/\s+/g, " ").trim()),
    );
    assert.ok(rule, `missing ${name} rule`);
    const color = declMap(rule.body)["color"];
    assert.ok(color, `${name} must paint its own ink`);
    assert.match(
      color,
      ROW_INK,
      `${name} ink must follow the row's ground`,
    );
    assert.doesNotMatch(
      color,
      /rgba\(0,\s*0,\s*0|#000\b/,
      `${name} must not hardcode dark ink`,
    );
  }
  const ctaState = RULES.find(
    (r) =>
      r.selector.includes("portfolio-list-page__cta") &&
      everyPart(
        r.selector,
        new RegExp(
          `^${ARMED_GUARD}\\.portfolio-list-page__row(?::hover|:focus-visible|--expanded)\\s+\\.portfolio-list-page__cta$`,
        ),
      ),
  );
  assert.ok(ctaState, "the opened-row CTA rule must exist");
  const ctaColor = declMap(ctaState.body)["color"];
  assert.ok(ctaColor, "the opened-row CTA must repaint its ink");
  assert.match(ctaColor, ROW_INK);
  assert.doesNotMatch(ctaColor, NO_LITERAL_INK);
});

test("the concept visual caption keeps dark ink on the fixed mount", () => {
  const rules = RULES.filter((r) =>
    isClassRule(r.selector, "portfolio-list-page__preview-caption"),
  );
  assert.ok(rules.length >= 1, "the caption rule must exist");
  const painted = rules.filter(
    (r) => declMap(r.body)["color"] !== undefined,
  );
  assert.ok(painted.length >= 1, "the caption must declare its ink");
  const color = declMap(painted[painted.length - 1].body)["color"];
  assert.doesNotMatch(
    color,
    /var\(--foreground\)|var\(--background\)|var\(--row-ink\)|currentColor/,
    "the mount does not invert, so the caption ink must not follow the theme",
  );
  assert.match(
    color,
    /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0?\.[5-9]|#000\b|oklch\(\s*0[\s,)]|black/i,
    "the caption ink must be a dark neutral",
  );
});

test("collapsed row meta clears the house contrast floor", () => {
  for (const cls of [
    "portfolio-list-page__index",
    "portfolio-list-page__tags",
    "portfolio-list-page__mobile-meta",
    "portfolio-list-page__mobile-desc",
  ]) {
    const rule = ruleFor(cls, "color");
    assert.ok(rule, `.${cls} must declare its ink`);
    assert.doesNotMatch(
      rule.body,
      /opacity:\s*0\.35/,
      `.${cls} must not sink to 35% ink`,
    );
    const color = declMap(rule.body)["color"];
    const mix = INK_MIX.exec(color);
    assert.ok(mix, `.${cls} ink must be a theme mix, got: ${color}`);
    const alpha = 100 - Number(mix[1]);
    assert.ok(alpha >= 60, `.${cls} paints at ${alpha}% — the floor is 60%`);
  }
});

test("the opened detail reaches assistive technology with the row state", () => {
  const expands =
    ITEM.match(/<div\b[^>]*portfolio-list-page__expand"[^>]*>/g) ?? [];
  assert.equal(expands.length, 2, "both row variants render an expand container");
  for (const tag of expands) {
    assert.match(
      tag,
      /aria-hidden=\{!expanded\}/,
      `expand must follow row state: ${tag}`,
    );
  }
  assert.doesNotMatch(ITEM, /__expand" aria-hidden="true"/);
  for (const name of ["StaticRowContent", "AnimatedRowContent"]) {
    const sig = ITEM.match(new RegExp(`function ${name}\\(([^)]*)\\)`));
    assert.ok(sig, `${name} must exist`);
    assert.match(sig[1], /\bexpanded\b/, `${name} must accept expanded`);
  }
  assert.equal(
    (ITEM.match(/expanded=\{expanded\}/g) ?? []).length,
    2,
    "PortfolioListItem must hand expanded to both variants",
  );
});

test("portfolio row motion runs without framer-motion and preserves stagger timing", () => {
  const motionSource = readFileSync(
    join(ROOT, "src/components/portfolio/portfolio-list-motion.ts"),
    "utf8",
  );
  assert.doesNotMatch(ITEM, /from\s+["']framer-motion["']/);
  assert.doesNotMatch(motionSource, /from\s+["']framer-motion["']/);

  assert.equal(LIST_ROW_TIMING.delayChildren, 0.18);
  assert.equal(LIST_ROW_TIMING.staggerChildren, 0.07);

  const indexRest = rowIndexStyle(false);
  const indexOpen = rowIndexStyle(true);
  assert.equal(indexRest.opacity, 0.35);
  assert.equal(indexOpen.opacity, 0.7);
  assert.equal(indexOpen.transform, "scale(1.2)");
  assert.match(indexOpen.transition, /0\.45s cubic-bezier\(0\.16, 1, 0\.3, 1\)/);

  const previewRest = expandChildStyle(false, 0);
  const previewOpen = expandChildStyle(true, 0);
  const detailOpen = expandChildStyle(true, 1);
  assert.equal(previewRest.opacity, 0);
  assert.equal(previewRest.filter, "blur(6px)");
  assert.match(previewRest.transition, /0\.7s cubic-bezier\(0\.16, 1, 0\.3, 1\) 0s/);
  assert.equal(previewOpen.opacity, 1);
  assert.equal(previewOpen.filter, "blur(0px)");
  assert.match(previewOpen.transition, /0\.7s cubic-bezier\(0\.16, 1, 0\.3, 1\) 0\.18s/);
  assert.match(detailOpen.transition, /0\.7s cubic-bezier\(0\.16, 1, 0\.3, 1\) 0\.25s/);

  const visualRest = previewVisualStyle(false);
  const visualOpen = previewVisualStyle(true);
  assert.equal(visualRest.opacity, 0.85);
  assert.equal(visualRest.transform, "scale(0.92)");
  assert.equal(visualOpen.opacity, 1);
  assert.equal(visualOpen.transform, "scale(1)");

  assert.match(ITEM, /<TravelLink\b[\s\S]*?onPointerMove=\{open\}[\s\S]*?onMouseEnter=\{open\}[\s\S]*?onMouseLeave=\{close\}[\s\S]*?onFocus=\{open\}[\s\S]*?onBlur=\{close\}/);
  assert.match(ITEM, /reduceMotion \? \(\s*<StaticRowContent/);
});

test("portfolio list uses plain numerals, flex-separated meta, and sentence-case change label", () => {
  assert.doesNotMatch(ITEM, /padStart\(2,\s*"0"\)/);
  assert.doesNotMatch(ITEM, /·/);
  assert.doesNotMatch(LIST_VIEW, /·/);
  assert.doesNotMatch(LIST_VIEW, /uppercase/);
  assert.match(LIST_VIEW, />Latest change</);
});
