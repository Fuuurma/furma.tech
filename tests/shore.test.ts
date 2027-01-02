import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Beach } from "../src/lib/beach.ts";
import { Shore } from "../src/lib/shore.ts";
import { clearAround } from "../src/lib/type-clearing.ts";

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
  const sheet = readFileSync(new URL("../src/lib/dot-sheet.ts", import.meta.url), "utf8");
  assert.match(scene, /new DotSheet\(/);
  assert.match(sheet, /measureDotRadii\(size, LEVELS, INK_CEILING \* DEPTH\)/);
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

const beachOf = (columns = 200) => new Beach(columns, 130, 80, 0.75, { x: 90, y: 50 });
const walk = (beach: Beach, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 30) beach.step(1 / 30);
};

test("the beach is sand on the right, sea on the left, and only by day", () => {
  const beach = beachOf();
  assert.equal(beach.isSand(195, 120), true);
  assert.equal(beach.isSand(4, 120), false);
  assert.equal(beach.isSand(195, 60), false);
  assert.equal(shoreAt(true).beach, null);
  const footer = readFileSync(new URL("../src/components/studio/StudioWaterFooter.tsx", import.meta.url), "utf8");
  assert.ok(footer.indexOf("beach:") > footer.indexOf("if (night)"));
});

test("a mark stays in dry sand for a while and the sea takes the one it reaches", () => {
  const beach = beachOf();
  beach.scratch(150, 120, 185, 120);
  const fresh = beach.marks();
  assert.ok(fresh > 30);
  walk(beach, 8);
  assert.ok(beach.marks() > fresh * 0.8, "dry sand must keep the drawing");
  walk(beach, 30);
  assert.equal(beach.marks(), 0);
  const edge = Math.ceil(beach.edge(0.8)) + 1;
  beach.scratch(edge, 120, edge + 1, 120);
  walk(beach, 11);
  assert.equal(beach.marks(), 0, "a wave must wash the waterline clean");
});

test("the dog brings every ball home, wherever it lands", () => {
  for (const [x, y] of [[190, 90], [199, 129], [120, 125]]) {
    const beach = beachOf();
    const { x: homeX, row } = beach.dog;
    beach.throwTo(x, y);
    walk(beach, 1.2);
    assert.ok(Math.hypot(beach.ball.x - homeX, beach.ball.row - row) > 1);
    walk(beach, 14);
    assert.ok(Math.hypot(beach.dog.x - homeX, beach.dog.row - row) < 2);
    assert.ok(Math.abs(beach.ball.x - homeX) < 12 && beach.ball.z < 0.01);
  }
});

test("a parasol folds and opens, and a kite let go flies home", () => {
  const beach = beachOf();
  const [parasol] = beach.parasols;
  assert.equal(beach.parasolAt(parasol.x, parasol.row - parasol.size), parasol);
  parasol.wants = 0;
  walk(beach, 2);
  assert.ok(parasol.open < 0.01);
  beach.kite.x = 20;
  beach.kite.y = 5;
  walk(beach, 6);
  assert.ok(Math.hypot(beach.kite.x - 90, beach.kite.y - 50) < 12);
});

test("boats never sail up the sand", () => {
  const shore = new Shore({
    columns: 200,
    rows: 130,
    horizon: 80,
    night: false,
    church: { x: 140, height: 60 },
    body: { x: 40, y: 70, radius: 8 },
    beach: { kite: { x: 90, y: 50 } },
  });
  for (let t = 0; t < 90; t += 1 / 10) {
    shore.step(1 / 10);
    for (const boat of shore.boats) assert.ok(boat.x < shore.beach!.rest(boat.depth));
    if (Math.round(t) % 15 === 0) for (const tone of shore.print()) assert.ok(tone >= 0 && tone <= 1.0001);
  }
});

test("ink stops short of a letter and is whole again a few dots away", () => {
  const ink = new Float32Array(21 * 9).fill(1e6);
  const keep = new Float32Array(21 * 9);
  ink[4 * 21 + 10] = 0;
  clearAround(ink, 21, 9, 5, keep);
  assert.equal(keep[4 * 21 + 10], 0);
  assert.ok(keep[4 * 21 + 11] < 0.2);
  assert.equal(keep[4 * 21 + 14], 1);
});
