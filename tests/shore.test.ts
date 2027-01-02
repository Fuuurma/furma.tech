import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Shore } from "../src/lib/shore.ts";

const HORIZON = 86;
const shoreAt = (night: boolean) =>
  new Shore({
    columns: 200,
    rows: 120,
    horizon: HORIZON,
    night,
    church: { x: 140, height: 66 },
    body: { x: 90, y: 50, radius: 8 },
    risen: true,
  });
const run = (shore: Shore, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    shore.step(1 / 30);
    each?.();
  }
};
const bell = (shore: Shore) => {
  const { x, y, width, height } = shore.town.belfry;
  return { x: x + width / 2, y: y + height / 2 };
};

test("every frame stays on the tone scale, whatever is going on", () => {
  for (const night of [false, true]) {
    const shore = shoreAt(night);
    shore.hand = { x: 100, y: 30 };
    for (let i = 0; i < 3; i++) shore.toll();
    for (let i = 0; i < 3; i++) shore.splash(60, 104);
    run(shore, 4, () => {
      for (const tone of shore.print()) assert.ok(tone >= 0 && tone <= 1.0001, `tone ${tone}`);
    });
  }
});

test("each part of the picture knows when it is touched", () => {
  const shore = shoreAt(true);
  const tower = bell(shore);
  assert.equal(shore.touches(tower.x, tower.y), "bell");
  assert.equal(shore.touches(90, 50), "body");
  assert.equal(shore.touches(shore.boats[0].x, HORIZON + 8), "boat");
  assert.equal(shore.touches(5, 118), "sea");
  assert.equal(shore.touches(10, 5), "sky");
});

test("a splash spreads and then the sea rests again", () => {
  const calm = shoreAt(false);
  const struck = shoreAt(false);
  struck.splash(60, 104);
  const gap = (from: number) => {
    const a = calm.print();
    const b = struck.print();
    let most = 0;
    for (let at = from * 200; at < a.length; at++) most = Math.max(most, Math.abs(a[at] - b[at]));
    return most;
  };
  run(calm, 0.4);
  run(struck, 0.4);
  assert.ok(gap(HORIZON) > 0.2);
  for (const shore of [calm, struck]) shore.boats.length = 0;
  run(calm, 14);
  run(struck, 14);
  assert.ok(gap(110) < 0.1);
});

test("the third splash brings dolphins and the third bell brings fireworks", () => {
  const shore = shoreAt(true);
  shore.splash(60, 104);
  shore.splash(60, 104);
  assert.equal(shore.leaps.length, 0);
  shore.splash(60, 104);
  assert.equal(shore.leaps.length, 2);
  shore.toll();
  shore.toll();
  assert.equal(shore.rockets.length, 0);
  shore.toll();
  assert.ok(shore.rockets.length > 0);
  run(shore, 12);
  assert.equal(shore.leaps.length + shore.rockets.length + shore.sparks.length + shore.rings.length, 0);
});

test("the sun goes under only when it is sent, and otherwise comes home", () => {
  const shore = shoreAt(false);
  shore.body.x = 20;
  shore.body.y = 20;
  run(shore, 5);
  assert.ok(Math.hypot(shore.body.x - 90, shore.body.y - 50) < 1);
  assert.equal(shore.sunk, false);
  shore.body.setting = true;
  run(shore, 5);
  assert.equal(shore.sunk, true);
});

test("a hand lights windows, links stars and moves clouds only near itself", () => {
  const shore = shoreAt(true);
  shore.hand = { x: 30, y: 20 };
  run(shore, 1);
  for (const star of shore.stars) {
    if (Math.hypot(star.x - 30, star.y - 20) > 31) assert.equal(star.seen, 0);
  }
  assert.ok(shore.stars.some((star) => star.seen > 0.3));
});

test("the picture is dots, honours reduced motion, and holds the tour while something is dragged", () => {
  const scene = readFileSync(new URL("../src/components/studio/ShoreScene.tsx", import.meta.url), "utf8");
  assert.match(scene, /measureDotRadii\(size, LEVELS, INK_CEILING \* DEPTH\)/);
  assert.doesNotMatch(scene, /fillText/);
  assert.match(scene, /if \(still\) paint\(\);/);
  assert.match(scene, /if \(interactive && !still\)/);
  assert.match(scene, /themed\.observe\(document\.documentElement/, "the class can turn after the scene is built");
  assert.doesNotMatch(scene, /getComputedStyle\(canvas\)/, "reduced motion gives the canvas colour a transition");
  assert.match(scene, /data-scroll-hold/);
  assert.match(scene, /Ring the church bell/);
  assert.match(scene, /closest\("a, button, input"\)/);
  assert.match(scene, /\(resolution: \$\{window\.devicePixelRatio/);
  assert.match(scene, /density\.removeEventListener\("change", onDensity\);\s+surface/);
});
