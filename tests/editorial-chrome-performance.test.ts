import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const EDITORIAL_MODULES = [
  "src/components/motion/ScrollProgressBar.tsx",
  "src/components/motion/SiteSmoothScroll.tsx",
  "src/components/home/PortfolioNavDropdown.tsx",
  "src/components/motion/SplitReveal.tsx",
  "src/components/motion/StaggerReveal.tsx",
  "src/components/motion/ParallaxFrame.tsx",
] as const;

const FRAMER_USAGE: [RegExp, string][] = [
  [/from\s+["']framer-motion["']/, "imports framer-motion"],
  [/\bmotion\./, "renders through the motion.* runtime"],
  [/\bAnimatePresence\b/, "uses AnimatePresence"],
  [/\buseMotionValue\s*\(/, "uses useMotionValue"],
  [/\buseSpring\s*\(/, "uses useSpring"],
  [/\buseScroll\s*\(/, "uses framer's useScroll"],
  [/\buseTransform\s*\(/, "uses useTransform"],
  [/\buseReducedMotion\s*\(/, "uses framer's useReducedMotion"],
  [/\bvariants\s*=\{/, "drives framer variants"],
];

test("the six editorial chrome modules carry no framer-motion edge", () => {
  for (const path of EDITORIAL_MODULES) {
    const source = read(path);
    for (const [pattern, what] of FRAMER_USAGE) {
      assert.ok(!pattern.test(source), `${path} ${what}`);
    }
  }
});

test("the progress bar tracks document scroll on platform primitives", () => {
  const source = read("src/components/motion/ScrollProgressBar.tsx");
  assert.match(source, /scroll-progress-bar/, "the fixed bar class must stay");
  assert.match(source, /addEventListener\(\s*["']scroll["']/, "it must track scroll");
  assert.match(source, /scaleX/, "it must grow by scaleX like before");
  assert.match(source, /useStableReducedMotion/, "reduced motion must gate it");
  assert.match(source, /requestAnimationFrame/, "the eased value needs a frame loop");
});

test("Lenis keeps its tuning and never starts under reduced motion", () => {
  const source = read("src/components/motion/SiteSmoothScroll.tsx");
  for (const tuning of [
    "lerp: 0.085",
    "smoothWheel: true",
    "wheelMultiplier: 0.9",
    "touchMultiplier: 1.4",
  ]) {
    assert.ok(source.includes(tuning), `Lenis lost its ${tuning} tuning`);
  }
  assert.match(source, /new Lenis\(/, "Lenis must still drive the scroll");
  assert.match(source, /\.destroy\(\)/, "Lenis must still be destroyed");
  assert.match(
    source,
    /prefers-reduced-motion: reduce/,
    "reduced motion must keep Lenis from starting",
  );
});

test("Lenis loads on demand instead of shipping in the root bundle", () => {
  const source = read("src/components/motion/SiteSmoothScroll.tsx");
  assert.doesNotMatch(
    source,
    /\bimport\s+(?!type\b)[^;]*?["']lenis["']/,
    "a static lenis import ships smooth scrolling to every route",
  );
  assert.match(
    source,
    /\bimport\(\s*["']lenis["']\s*\)/,
    "lenis must load only once smooth scrolling is allowed",
  );
});

test("a lenis module that resolves late never starts an unwanted scroll", () => {
  const source = read("src/components/motion/SiteSmoothScroll.tsx");
  const guard = source.match(
    /\.then\(\s*\(\{[^}]*\}\)\s*=>\s*\{\s*if\s*\(([\s\S]*?)\)\s*return;/,
  );
  assert.ok(guard, "the lazy module must be checked before Lenis starts");
  for (const [race, after] of [
    [/\bcancelled\b/, "the effect was cleaned up"],
    [/query\.matches/, "reduced motion was switched on"],
    [/\blenis\b/, "an earlier call already started Lenis"],
  ] as const) {
    assert.match(
      guard[1],
      race,
      `a module that resolves after ${after} must be dropped`,
    );
  }
  assert.match(source, /\bcancelled = true;/, "cleanup must cancel the pending module");
});

test("the portfolio menu keeps its behaviour on CSS state", () => {
  const source = read("src/components/home/PortfolioNavDropdown.tsx");
  const css = read("src/app/globals.css");
  for (const kept of [
    /createPortal/,
    /role="menu"/,
    /"Escape"/,
    /pointerdown/,
    /matchMedia\("\(hover: none\)"\)/,
    /ArrowDown/,
    /ArrowUp/,
    /"Home"/,
    /"End"/,
    /aria-expanded=\{open\}/,
    /firstColumn\.map\(/,
    /secondColumn\.map\(/,
  ]) {
    assert.match(source, kept, `the menu lost ${kept}`);
  }
  assert.match(
    source,
    /data-state=\{open \? "open" : "closed"\}/,
    "the panel must publish its open state for the CSS transition",
  );
  assert.match(
    css,
    /\.studio-portfolio-panel\[data-state="open"\]/,
    "globals.css must carry the open-state panel treatment",
  );
  assert.match(
    css,
    /\.studio-portfolio-panel[\s\S]*?transition:[\s\S]*?opacity/,
    "the panel open-close must be a CSS transition, not a runtime",
  );
});

test("SplitReveal keeps the masked heading on CSS state", () => {
  const source = read("src/components/motion/SplitReveal.tsx");
  const css = read("src/app/globals.css");
  for (const kept of [
    /aria-label=\{text\}/,
    /as: Tag = "span"/,
    /trigger \?\?/,
    /revealShown\(/,
    /useInView\(/,
    /split-reveal__unit/,
    /split-reveal__inner/,
    /aria-hidden/,
    /transitionDelay/,
  ]) {
    assert.match(source, kept, `SplitReveal lost ${kept}`);
  }
  assert.match(
    source,
    /!isVisible && "split-reveal--hidden"/,
    "only an invisible reveal may carry the hidden class",
  );
  assert.match(
    css,
    /\.split-reveal--hidden \.split-reveal__inner\s*\{[^}]*translateY\(115%\)[^}]*rotate\(1\.5deg\)/,
    "the word mask must keep its 115%/1.5deg hidden pose",
  );
});

test("StaggerReveal keeps stagger order and timing on CSS state", () => {
  const source = read("src/components/motion/StaggerReveal.tsx");
  const css = read("src/app/globals.css");
  for (const kept of [
    /revealShown\(/,
    /useInView\(/,
    /stagger-reveal__item/,
    /transitionDelay/,
    /Children\.map/,
  ]) {
    assert.match(source, kept, `StaggerReveal lost ${kept}`);
  }
  assert.match(
    source,
    /!shown && "stagger-reveal--hidden"/,
    "only a waiting reveal may carry the hidden class",
  );
  assert.match(
    css,
    /\.stagger-reveal--hidden \.stagger-reveal__item\s*\{[^}]*opacity:\s*0[^}]*translateY\(18px\)[^}]*blur\(4px\)/,
    "the item hidden pose must keep opacity/y/blur",
  );
  assert.match(
    css,
    /\.stagger-reveal__item[\s\S]*?0\.55s/,
    "the item transition must keep the 0.55s duration",
  );
});

test("ParallaxFrame keeps pointer drift ranges on a CSS transition", () => {
  const source = read("src/components/motion/ParallaxFrame.tsx");
  const css = read("src/app/globals.css");
  for (const kept of [
    /14 \* intensity/,
    /10 \* intensity/,
    /onMouseLeave/,
    /useStableReducedMotion/,
    /translate3d/,
  ]) {
    assert.match(source, kept, `ParallaxFrame lost ${kept}`);
  }
  assert.match(
    css,
    /\.parallax-frame__inner[\s\S]*?transition:\s*transform/,
    "the drift must settle through a CSS transform transition",
  );
});

test("LayoutChrome still mounts editorial chrome off the fullscreen routes", () => {
  const source = read("src/components/LayoutChrome.tsx");
  assert.match(source, /pathname === "\/"/, "the immersive home check must stay");
  assert.match(source, /pathname\.startsWith\("\/v2"\)/, "the v2 check must stay");
  assert.match(
    source,
    /useSiteMotion = !isImmersiveHome && !isV2/,
    "editorial scroll chrome must stay off / and /v2",
  );
});
