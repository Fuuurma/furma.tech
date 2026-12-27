import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  sectionKeyDirection,
  shouldAdvanceSection,
  type ScrollMetrics,
} from "../src/lib/section-scroll.ts";

const hook = readFileSync(
  new URL("../src/components/home/useSmoothSectionScroll.ts", import.meta.url),
  "utf8",
);

const keyHandler = hook.slice(
  hook.indexOf("const handleKeyDown"),
  hook.indexOf("const handleTouchStart"),
);

const FREE_SPACE = { modified: false, activates: false };

const overflowing: ScrollMetrics = {
  scrollTop: 120,
  scrollHeight: 900,
  clientHeight: 300,
};
const atTop: ScrollMetrics = {
  scrollTop: 0,
  scrollHeight: 900,
  clientHeight: 300,
};
const atBottom: ScrollMetrics = {
  scrollTop: 600,
  scrollHeight: 900,
  clientHeight: 300,
};
const fits: ScrollMetrics = {
  scrollTop: 0,
  scrollHeight: 280,
  clientHeight: 300,
};

function outcome(
  key: string,
  metrics: ScrollMetrics | null,
  space = FREE_SPACE,
): "scroll" | "advance" | "ignore" {
  const direction = sectionKeyDirection(key, space);
  if (direction === null) return "ignore";
  return shouldAdvanceSection(direction, metrics) ? "advance" : "scroll";
}

test("vertical tour keys resolve to the direction they move", () => {
  assert.equal(sectionKeyDirection("ArrowDown"), 1);
  assert.equal(sectionKeyDirection("PageDown"), 1);
  assert.equal(sectionKeyDirection(" "), 1);
  assert.equal(sectionKeyDirection("Spacebar"), 1);
  assert.equal(sectionKeyDirection("ArrowUp"), -1);
  assert.equal(sectionKeyDirection("PageUp"), -1);
});

test("space yields to control activation and to modifiers", () => {
  assert.equal(
    sectionKeyDirection(" ", { modified: true, activates: false }),
    null,
  );
  assert.equal(
    sectionKeyDirection(" ", { modified: false, activates: true }),
    null,
  );
  assert.equal(
    sectionKeyDirection("Spacebar", { modified: true, activates: true }),
    null,
  );
  assert.equal(
    sectionKeyDirection(" ", { modified: false, activates: false }),
    1,
  );
});

test("keys the tour does not own stay ignored", () => {
  for (const key of [
    "Enter",
    "Tab",
    "Escape",
    "Home",
    "End",
    "a",
    "F5",
    "ArrowLeft",
    "ArrowRight",
  ]) {
    assert.equal(sectionKeyDirection(key), null, key);
  }
});

test("a focused region with room scrolls instead of advancing the tour", () => {
  for (const key of ["ArrowDown", "PageDown", " "]) {
    assert.equal(outcome(key, overflowing), "scroll", key);
  }
  for (const key of ["ArrowUp", "PageUp"]) {
    assert.equal(outcome(key, overflowing), "scroll", key);
  }
});

test("outside any region the same keys still advance sections", () => {
  assert.equal(outcome("PageDown", null), "advance");
  assert.equal(outcome("ArrowUp", null), "advance");
  assert.equal(outcome(" ", null), "advance");
});

test("at a directional edge the matching key hands back to the tour", () => {
  assert.equal(outcome("PageUp", atTop), "advance");
  assert.equal(outcome("ArrowUp", atTop), "advance");
  assert.equal(outcome("PageDown", atTop), "scroll");
  assert.equal(outcome("PageDown", atBottom), "advance");
  assert.equal(outcome("ArrowDown", atBottom), "advance");
  assert.equal(outcome("PageUp", atBottom), "scroll");
});

test("content that fits never traps the tour keys", () => {
  assert.equal(outcome("PageDown", fits), "advance");
  assert.equal(outcome("PageUp", fits), "advance");
  assert.equal(outcome("ArrowDown", fits), "advance");
});

test("control-owned keys never reach the scroll decision", () => {
  assert.equal(
    outcome(" ", overflowing, { modified: true, activates: false }),
    "ignore",
  );
  assert.equal(
    outcome(" ", overflowing, { modified: false, activates: true }),
    "ignore",
  );
});

test("the keyboard path resolves the focused panel's scroll region", () => {
  assert.notEqual(
    keyHandler.indexOf("sectionKeyDirection"),
    -1,
    "keydown must classify tour keys through sectionKeyDirection",
  );
  assert.match(
    hook,
    /closest\("\[data-section-scroll\]"\)/,
    "the region lookup must prefer the closest scroll ancestor",
  );
  assert.match(
    hook,
    /\.plastic-home__panel/,
    "focus on the panel wrapper must resolve the region as a descendant",
  );
  assert.match(hook, /\binert\b/, "inactive panels must be skipped");
  assert.match(
    keyHandler,
    /scrollRegionFor\(e\.target\)/,
    "keydown must resolve the scroll region for the event target",
  );
  assert.match(
    keyHandler,
    /shouldAdvanceSection\(direction/,
    "the keyboard path must reuse the section edge decision",
  );
});

test("the region scrolls before any section step is taken", () => {
  const scrollAt = keyHandler.search(/scrollKeyRegion\(region/);
  const advanceAt = keyHandler.indexOf("goTo(activeRef.current + direction");
  assert.notEqual(scrollAt, -1, "keydown must scroll the region element");
  assert.notEqual(advanceAt, -1, "keydown must still advance at the edge");
  assert.ok(
    scrollAt < advanceAt,
    "the scroll offer must run before the section step",
  );
});

test("editing, menu and activation ownership still guard the key path", () => {
  assert.match(keyHandler, /isTypingTarget\(e\.target\)/);
  assert.match(keyHandler, /isMenuTarget\(e\.target\)/);
  assert.match(keyHandler, /isSpaceActivator\(e\.target\)/);
  assert.match(keyHandler, /e\.key === "Escape"/);
  assert.match(keyHandler, /e\.key === "Home"/);
  assert.match(keyHandler, /e\.key === "End"/);
});

test("the scroll hook uses the stable local reduced-motion hook without framer-motion", () => {
  assert.doesNotMatch(hook, /from\s+["']framer-motion["']/);
  assert.match(hook, /useStableReducedMotion\(\)/);
});
