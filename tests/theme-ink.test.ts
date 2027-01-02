import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CLEAR_SECONDS, FILL_SECONDS, dotAt, inkSheet } from "../src/lib/theme-ink.ts";

const WIDTH = 1440;
const HEIGHT = 900;
const SWITCH = { x: 1370, y: 50 };

const sheetFor = (returning: boolean) => inkSheet(WIDTH, HEIGHT, 14, SWITCH, returning);

test("the ink starts from nothing, covers every pixel, and leaves nothing", () => {
  for (const returning of [false, true]) {
    for (const order of sheetFor(returning).order) {
      assert.equal(dotAt(order, 0, false), 0);
      assert.ok(dotAt(order, 1, false) > Math.SQRT1_2);
      assert.ok(dotAt(order, 0, true) > Math.SQRT1_2);
      assert.equal(dotAt(order, 1, true), 0);
    }
  }
});

test("dark pours out of the switch and light drains back into it", () => {
  const near = (returning: boolean) => {
    const { columns, cell, order } = sheetFor(returning);
    return order[Math.floor(SWITCH.y / cell) * columns + Math.floor(SWITCH.x / cell)];
  };
  assert.ok(near(false) < 0.12);
  assert.ok(near(true) > 0.88);
});

test("the change is over within a second and a half", () => {
  assert.ok(FILL_SECONDS + CLEAR_SECONDS <= 1.5);
});

test("the new paper is read only after the theme has changed, so a full sheet never flashes", () => {
  const source = readFileSync(new URL("../src/lib/theme-turn.ts", import.meta.url), "utf8");
  const applied = source.lastIndexOf("    apply();\n");
  const settled = source.indexOf("await frame()", applied);
  const read = source.indexOf('token("--background")');
  assert.ok(applied < settled && settled < read);
});
