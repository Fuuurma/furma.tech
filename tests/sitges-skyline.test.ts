import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHAPE_SIZE, matchShape, normaliseShapes } from "../src/lib/glyph-shape.ts";
import { SAIL, printSkyline, sailAt, sailingLeft } from "../src/lib/sitges.ts";

type View = "night" | "sunset";

const PANEL = {
  columns: 220,
  rows: 75,
  cellWidth: 6.5,
  cellHeight: 11,
  horizon: 540,
  x: 900,
  height: 330,
};

const print = (view: View, changes: Partial<typeof PANEL> = {}) =>
  printSkyline({ ...PANEL, ...changes, view });

function coveredAt(view: View, share: number): number[] {
  const { cover } = print(view);
  const row = Math.floor((PANEL.horizon - share * PANEL.height) / PANEL.cellHeight);
  const covered: number[] = [];
  for (let column = 0; column < PANEL.columns; column++) {
    if (cover[row * PANEL.columns + column] > 0.5) covered.push(column);
  }
  return covered;
}

const tower = Math.floor(PANEL.x / PANEL.cellWidth);
const clear = Math.ceil((0.2 * PANEL.height) / PANEL.cellWidth);

test("from La Ribera the clock tower stands left of the tall tower", () => {
  const covered = coveredAt("night", 0.58);
  assert.ok(covered.some((column) => column < tower - clear));
  assert.ok(!covered.some((column) => column > tower + clear));
});

test("from Sant Sebastià the towers change sides", () => {
  const covered = coveredAt("sunset", 0.64);
  assert.ok(covered.some((column) => column > tower + clear));
  assert.ok(
    !covered.some((column) => column < tower - clear),
    "the tall tower must stand against the open sea",
  );
});

test("the tall tower is the same on both sides of its cross", () => {
  for (const view of ["night", "sunset"] as const) {
    const { cover } = print(view);
    const row = Math.floor((PANEL.horizon - 0.9 * PANEL.height) / PANEL.cellHeight);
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
      { columns: 58, rows: 60, x: 320, height: 120, horizon: 430 },
      { columns: 3, rows: 3, x: 10, height: 20, horizon: 20 },
      { columns: 600, rows: 120, x: 3300, height: 800, horizon: 900 },
    ]) {
      const panel = { ...PANEL, ...size };
      const { tone, cover } = print(view, size);
      assert.equal(tone.length, panel.columns * panel.rows);
      const under = Math.ceil(panel.horizon / panel.cellHeight) + 1;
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

test("a cell takes the mark whose ink falls where the drawing's does", () => {
  const shape = (...ink: number[]) => Float32Array.from(ink);
  const shapes = normaliseShapes([
    shape(0, 0, 0, 0, 0, 0, 0, 0),
    shape(0, 0.2, 0, 0.2, 0.2, 0, 0.2, 0),
    shape(0, 0, 0, 0, 0, 0, 0.2, 0.2),
    shape(0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4),
  ]);
  assert.equal(shapes[0].length, SHAPE_SIZE);
  assert.equal(matchShape([0, 0, 0, 0, 0, 0, 0, 0], shapes), 0);
  assert.equal(matchShape([0, 0.6, 0, 0.6, 0.6, 0, 0.6, 0], shapes), 1);
  assert.equal(matchShape([0, 0, 0, 0, 0, 0, 0.6, 0.6], shapes), 2);
  assert.equal(matchShape([1, 1, 1, 1, 1, 1, 1, 1], shapes), 3);
});

test("the sail keeps to its reach and turns about", () => {
  for (let second = 0; second < 600; second += 7) {
    const { along } = sailAt(second);
    assert.ok(along >= 0 && along <= 1);
  }
  assert.deepEqual(sailingLeft(sailingLeft(SAIL)), [...SAIL]);
  assert.ok(new Set(SAIL.map((row) => row.length)).size === 1);
});

test("the footer prints the town in characters and names the bell", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const footer = read("../src/components/studio/StudioWaterFooter.tsx");
  const screen = read("../src/components/liquid-ascii-tw.tsx");
  assert.match(footer, /skyline=\{/);
  assert.ok(!/<img|<Image|<svg/.test(footer), "the town is characters, never a picture");
  assert.match(
    footer,
    /aria-label="Sitges 41\.23° N 1\.81° E, ring the church bell"/,
    "the button's name must begin with the words the eye reads",
  );
  assert.match(
    screen,
    /const ring = \(\) => \{[\s\S]{0,200}reduceMotion/,
    "with reduced motion the bell must not animate",
  );
});
