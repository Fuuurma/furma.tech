import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { printSkyline } from "../src/lib/sitges.ts";

type View = "night" | "sunset";

const PANEL = {
  columns: 220,
  rows: 120,
  horizon: 86,
  x: 138,
  height: 66,
};

const print = (view: View, changes: Partial<typeof PANEL> = {}) =>
  printSkyline({ ...PANEL, ...changes, view });

function coveredAt(view: View, share: number): number[] {
  const { cover } = print(view);
  const row = Math.floor(PANEL.horizon - share * PANEL.height);
  const covered: number[] = [];
  for (let column = 0; column < PANEL.columns; column++) {
    if (cover[row * PANEL.columns + column] > 0.5) covered.push(column);
  }
  return covered;
}

const tower = PANEL.x;
const clear = Math.ceil(0.2 * PANEL.height);

test("from La Ribera the clock tower stands left of the tall tower", () => {
  const covered = coveredAt("night", 0.58);
  assert.ok(covered.some((column) => column < tower - clear));
  assert.ok(!covered.some((column) => column > tower + clear));
});

test("from Sant Sebastià the town climbs to the right of the tower", () => {
  const covered = coveredAt("sunset", 0.8);
  assert.ok(covered.some((column) => column > tower + clear));
  assert.ok(
    !covered.some((column) => column < tower - clear),
    "the tall tower must stand against the open sea",
  );
});

test("the tall tower is the same on both sides of its cross", () => {
  for (const view of ["night", "sunset"] as const) {
    const { cover } = print(view);
    const row = Math.floor(PANEL.horizon - 0.9 * PANEL.height);
    const at = (offset: number) => cover[row * PANEL.columns + tower + offset];
    assert.ok(at(0) > 0.5, `${view}: the tower must stand where it was put`);
    for (let offset = 1; offset < 8; offset++) {
      assert.ok(Math.abs(at(offset) - at(-offset)) < 1e-6, `${view}: lopsided at ${offset}`);
    }
  }
});

test("the town is the same every time it is printed", () => {
  for (const view of ["night", "sunset"] as const) {
    assert.deepEqual(print(view).tone, print(view).tone);
  }
});

test("the town stays on its lattice and off the sea, at any size", () => {
  for (const view of ["night", "sunset"] as const) {
    for (const size of [
      {},
      { columns: 97, rows: 180, x: 50, height: 55, horizon: 140 },
      { columns: 3, rows: 3, x: 1, height: 2, horizon: 2 },
      { columns: 600, rows: 260, x: 420, height: 160, horizon: 190 },
    ]) {
      const panel = { ...PANEL, ...size };
      const { tone, cover } = print(view, size);
      assert.equal(tone.length, panel.columns * panel.rows);
      const under = Math.ceil(panel.horizon);
      tone.forEach((ink, cell) => {
        assert.ok(ink >= 0 && ink <= 1.0001, `ink ${ink} is off the scale`);
        if (Math.floor(cell / panel.columns) >= under) {
          assert.equal(cover[cell], 0, "the town must not stand in the sea");
        }
      });
    }
  }
});

test("only the night lights its lamps", () => {
  assert.ok(print("night").lamps.length > 0);
  assert.equal(print("sunset").lamps.length, 0);
});

test("a window is a whole dot of the town and never floats in front of it", () => {
  for (const view of ["night", "sunset"] as const) {
    const { windows, cover } = print(view);
    assert.ok(windows.length > 10);
    for (const { cell } of windows) assert.ok(cover[cell] > 0.99);
  }
});

test("the footer is a landscape that does not say where it is", () => {
  const footer = readFileSync(
    new URL("../src/components/studio/StudioWaterFooter.tsx", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(footer, /Sitges|41\.23|1\.81/);
  assert.doesNotMatch(footer, /<img|<Image|<svg/);
});
