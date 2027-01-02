import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Floater, Swell } from "../src/lib/swell.ts";

const seaOf = (night = false) =>
  new Swell({ columns: 160, rows: 100, horizon: -10, lines: [44, 66], span: 4, night });
const letterOf = (char = "m", wait = 0) =>
  new Floater({ char, x: 400, line: 0, width: char === "." ? 50 : 200, size: 250, wait });
const float = (letter: Floater, seconds: number, level = 500) => {
  let splash = 0;
  for (let t = 0; t < seconds; t += 1 / 100) splash = Math.max(splash, letter.step(1 / 100, level, 0, 1000));
  return splash;
};

test("the sea fills the whole panel in both themes, with room for light and dark", () => {
  for (const night of [false, true]) {
    const sea = seaOf(night);
    sea.step(1);
    const tone = sea.print();
    assert.ok(tone.every((ink) => ink >= 0 && ink <= 1));
    for (let column = 0; column < 160; column += 20) assert.ok(tone[column] > 0, "no blank band at the top");
    assert.ok(Math.max(...tone) > 0.45 && Math.min(...tone) < 0.05);
  }
});

test("a letter rides the same water that is drawn in front of it", () => {
  const sea = seaOf();
  for (let i = 0; i < 20; i++) {
    sea.step(0.4);
    sea.print();
    for (let column = 10; column < 150; column += 35) {
      const gap = sea.surface(column, sea.depthOf(0)) - sea.fronts[0][column];
      assert.ok(Math.abs(gap) < 3, `water and letter part by ${gap} rows`);
      assert.ok(sea.fronts[1][column] > sea.fronts[0][column], "the nearer word stands in nearer water");
    }
  }
});

test("rings die away and never pile up", () => {
  const sea = seaOf();
  for (let i = 0; i < 30; i++) sea.ring(80, 60, 0.1);
  assert.ok(sea.rings.length <= 8);
  sea.step(4);
  assert.equal(sea.rings.length, 0);
});

test("the name surfaces from under the water within a second and a half", () => {
  const last = letterOf("h", 0.1 + 9 * 0.045);
  last.step(1 / 100, 500, 0, 1000);
  assert.ok(last.y > 500 + 250, "a letter starts out of sight");
  float(last, 1.4);
  assert.ok(Math.abs(last.y - 500) < 25);
});

test("a thrown letter splashes, then finds its own place again", () => {
  const letter = letterOf();
  letter.rest(500, 0);
  letter.held = true;
  letter.hand = { x: 700, y: 120 };
  float(letter, 0.6);
  assert.ok(letter.y < 200);
  letter.held = false;
  assert.ok(float(letter, 1.2) > 0.2, "it must hit the water");
  float(letter, 4);
  assert.ok(Math.abs(letter.x - 400) < 3 && Math.abs(letter.y - 500) < 3 && Math.abs(letter.tilt) < 0.02);
});

test("the dot bounces off the water, and is easy to catch", () => {
  const ball = letterOf(".");
  ball.rest(500, 0);
  assert.equal(ball.holds(400 + 40, 500 - 50), true);
  ball.held = true;
  ball.hand = { x: 400, y: 100 };
  float(ball, 0.6);
  ball.held = false;
  let bounces = 0;
  let falling = false;
  for (let t = 0; t < 3; t += 1 / 100) {
    ball.step(1 / 100, 500, 0, 1000);
    if (falling && ball.vy < -200) bounces++;
    falling = ball.vy > 200;
  }
  assert.ok(bounces >= 1);
});

test("the opening keeps a real heading and honours reduced motion", () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const scene = read("src/components/home/FloatingName.tsx");
  const css = read("src/app/globals.css");
  assert.match(read("src/components/home/PlasticHome.tsx"), /<h1 className="plastic-hero-title">furma\.tech<\/h1>/);
  assert.match(css, /@media \(scripting: enabled\)/, "without scripts the heading shows");
  assert.match(scene, /dataset\.name = "plain"/, "without a canvas the heading shows");
  assert.match(scene, /if \(still\) paint\(\);/);
  assert.match(scene, /if \(!still\) \{\s+surface\.addEventListener/);
  assert.match(scene, /data-scroll-hold/);
});

test("the portfolio page is gone and every old address lands on the projects", () => {
  const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
  for (const old of ["/portfolio", "/showcase", "/products"]) {
    assert.ok(config.includes(`source: "${old}", destination: "/#projects"`), old);
  }
});
