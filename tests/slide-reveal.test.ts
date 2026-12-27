import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EASE_OUT_EXPO_CSS,
  clamp,
  stepSpring,
} from "../src/lib/spring-motion.ts";
import { motionDuration } from "../src/lib/motion.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const FRAMER_FREE_FILES = [
  "src/components/motion/SlideReveal.tsx",
  "src/components/portfolio/PortfolioListItem.tsx",
  "src/components/portfolio/portfolio-list-motion.ts",
  "src/components/home/FloatingProjectCards.tsx",
  "src/components/home/PlasticHome.tsx",
  "src/components/home/useSmoothSectionScroll.ts",
  "src/components/home/ScrollProgress.tsx",
] as const;

const slideReveal = read("src/components/motion/SlideReveal.tsx");
const scrollProgress = read("src/components/home/ScrollProgress.tsx");
const home = read("src/components/home/PlasticHome.tsx");

test("v1 home, portfolio and SlideReveal modules contain no framer-motion dependency", () => {
  for (const path of FRAMER_FREE_FILES) {
    const source = read(path);
    assert.doesNotMatch(
      source,
      /from\s+["']framer-motion["']/,
      `${path} must not import framer-motion`,
    );
    assert.doesNotMatch(
      source,
      /import\s+type\s+\{[^}]*\}\s+from\s+["']framer-motion["']/,
      `${path} must not import framer-motion types`,
    );
  }
});

test("SlideReveal preserves its public contract and CSS transition shape", () => {
  for (const prop of ["isActive", "children", "className", "delay", "y", "reserve"]) {
    assert.match(slideReveal, new RegExp(`\\b${prop}\\b`), `missing prop ${prop}`);
  }
  assert.match(slideReveal, /useStableReducedMotion\(\)/);
  assert.match(slideReveal, /data-screen-reserve=\{reserve \|\| undefined\}/);
  assert.match(slideReveal, /data-reveal-state=\{visible \? "visible" : "hidden"\}/);
  assert.match(slideReveal, /opacity:\s*visible \? 1 : 0/);
  assert.match(slideReveal, /translate3d\(0, 0, 0\)/);
  assert.match(slideReveal, /translate3d\(0, \$\{y\}px, 0\)/);
  assert.match(slideReveal, /blur\(0px\)/);
  assert.match(slideReveal, /blur\(4px\)/);
  assert.match(slideReveal, /reduceMotion\s*\?\s*"none"/);
  assert.match(slideReveal, /motionDuration\.slow/);
  assert.match(slideReveal, /EASE_OUT_EXPO_CSS/);
});

test("local spring stepper converges cleanly and clamps large frame gaps", () => {
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(0.4, 0, 1), 0.4);
  assert.equal(clamp(3, 0, 1), 1);
  assert.equal(EASE_OUT_EXPO_CSS, "cubic-bezier(0.16, 1, 0.3, 1)");
  assert.equal(motionDuration.slow, 0.7);

  let state = { value: 0, velocity: 0 };
  let settled = false;
  const config = { stiffness: 90, damping: 22, mass: 1, restDelta: 0.001, restSpeed: 0.001 };
  for (let i = 0; i < 240; i += 1) {
    const next = stepSpring(state, 1, config, 1 / 60);
    state = next.state;
    if (next.settled) {
      settled = true;
      break;
    }
  }
  assert.equal(settled, true, "spring must settle within a few seconds");
  assert.equal(state.value, 1);
  assert.equal(state.velocity, 0);

  const slowFrame = stepSpring({ value: 0, velocity: 0 }, 1, { stiffness: 34, damping: 13, mass: 0.6 }, 10);
  const clampedFrame = stepSpring({ value: 0, velocity: 0 }, 1, { stiffness: 34, damping: 13, mass: 0.6 }, 0.064);
  assert.deepEqual(slowFrame, clampedFrame, "dt above 64ms must be clamped");
});

test("higher stiffness cards lead lower stiffness cards on the first steps", () => {
  const slow = stepSpring(
    { value: 0, velocity: 0 },
    1,
    { stiffness: 34, damping: 13, mass: 0.6 },
    0.05,
  ).state;
  const fast = stepSpring(
    { value: 0, velocity: 0 },
    1,
    { stiffness: 34 + 5 * 9, damping: 13 + 5 * 2.5, mass: 0.6 },
    0.05,
  ).state;
  assert.ok(fast.value > slow.value, "stiffer card must respond faster than softer card");
});

test("ScrollProgress uses the local spring and keeps the reduced-motion display", () => {
  assert.match(scrollProgress, /stepSpring\(/);
  assert.match(scrollProgress, /stiffness:\s*90/);
  assert.match(scrollProgress, /damping:\s*22/);
  assert.match(scrollProgress, /restDelta:\s*0\.001/);
  assert.match(scrollProgress, /height:\s*`\$\{progress \* 100\}%`/);
  assert.match(scrollProgress, /scaleY\(/);
});

test("RotatingType keeps hold cadence, sizing slot, vertical transition and static fallback", () => {
  assert.match(home, /const STUDIO_TYPES = \["games", "tools", "civic tech"\] as const;/);
  assert.match(home, /const STUDIO_TYPE_HOLD = 2600;/);
  assert.match(home, /plastic-index__sizer/);
  assert.match(home, /plastic-index__word--static/);
  assert.match(home, /STUDIO_TYPES\.join\(", "\)/);
  assert.match(home, /translate3d\(0, -0\.3em, 0\)/);
  assert.match(home, /translate3d\(0, 0\.35em, 0\)/);
  assert.match(home, /0\.36s/);
  assert.match(home, /EASE_OUT_EXPO/);
});
