import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import {
  FIGURE_SEATS,
  INK_FIGURES,
  InkFigures,
  figureSpan,
  figureTone,
  turnMatrix,
} from "../src/lib/ink-figures.ts";
import { STUDIO_KINDS } from "../src/lib/studio-kinds.ts";

const read = (path: string): string =>
  readFileSync(new URL(path, import.meta.url), "utf8");
const field = read("../src/components/home/InkProductField.tsx");
const home = read("../src/components/home/PlasticHome.tsx");
const css = read("../src/app/globals.css");
const ids = HOME_PROJECTS.map((project) => project.id);

const STAGES = [
  { width: 1720, height: 798, compact: false },
  { width: 1280, height: 650, compact: false },
  { width: 390, height: 742, compact: true },
];

function sample(id: string, glowing: boolean): number[] {
  const figure = INK_FIGURES[id];
  const matrix = turnMatrix(figure);
  const tones: number[] = [];
  for (let v = -1.4; v <= 1.4; v += 0.08) {
    for (let u = -1.4; u <= 1.4; u += 0.08) {
      tones.push(figureTone(figure, matrix, u, v, 0, glowing));
    }
  }
  return tones;
}

test("every advertised product has a figure and a seat, and nothing else does", () => {
  assert.deepEqual(Object.keys(INK_FIGURES).sort(), [...ids].sort());
  assert.deepEqual(Object.keys(FIGURE_SEATS).sort(), [...ids].sort());
});

test("each figure prints a lit solid with paper around it, in both themes", () => {
  for (const id of ids) {
    for (const glowing of [false, true]) {
      const tones = sample(id, glowing);
      const ink = tones.filter((tone) => tone >= 0);
      const share = ink.length / tones.length;
      assert.ok(share > 0.1 && share < 0.7, `${id} covers ${share}`);
      assert.ok(ink.every((tone) => tone <= 1));
      assert.ok(Math.max(...ink) - Math.min(...ink) > 0.4, `${id} reads flat`);
    }
  }
});

test("a turn is a rotation: it keeps lengths", () => {
  const m = turnMatrix({ yaw: 0.7, pitch: -0.4, roll: 0.3 });
  for (const column of [0, 1, 2]) {
    assert.ok(Math.abs(Math.hypot(m[column], m[column + 3], m[column + 6]) - 1) < 1e-9);
  }
});

test("seats stay on the stage and apart from one another", () => {
  for (const { width, height, compact } of STAGES) {
    const span = figureSpan(width, height, compact);
    const seats = ids.map((id) => {
      const seat = compact ? FIGURE_SEATS[id].compact : FIGURE_SEATS[id].wide;
      return { id, x: (seat.x / 100) * width, y: (seat.y / 100) * height };
    });
    for (const seat of seats) {
      assert.ok(seat.x - span / 2 >= 0 && seat.x + span / 2 <= width, `${seat.id} at ${width}`);
      assert.ok(seat.y - span / 2 >= -span * 0.05, `${seat.id} top at ${width}`);
      assert.ok(seat.y + span / 2 + 32 <= height, `${seat.id} name at ${width}`);
    }
    for (const a of seats) {
      for (const b of seats) {
        if (a.id >= b.id) continue;
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > span * 0.95, `${a.id} on ${b.id} at ${width}`);
      }
    }
  }
});

test("a still page prints every figure at once and clears the wave around it", () => {
  const figures = new InkFigures(ids);
  figures.choose(-1);
  const cell = 10;
  const columns = 144;
  const rows = 80;
  figures.fill(columns, rows, cell, true);
  const radius = figureSpan(columns * cell, rows * cell, false) / 2;
  for (const id of ids) {
    const seat = FIGURE_SEATS[id].wide;
    let printed = 0;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const dx = (column + 0.5) * cell - (seat.x / 100) * columns * cell;
        const dy = (row + 0.5) * cell - (seat.y / 100) * rows * cell;
        if (Math.hypot(dx, dy) < radius && figures.tone[row * columns + column] >= 0) printed++;
      }
    }
    assert.ok(printed > 40, `${id} printed ${printed} cells`);
  }
  assert.ok(Math.min(...figures.keep) < 0.01);
  assert.equal(Math.max(...figures.keep), 1);
});

test("choosing a product repaints a still page and enlarges only that figure", () => {
  const figures = new InkFigures(ids);
  let repaints = 0;
  const unwatch = figures.watch(() => {
    repaints++;
  });
  const count = () => {
    figures.fill(144, 80, 10, true);
    return figures.tone.filter((tone) => tone > 0.7).length;
  };
  figures.choose(-1);
  const resting = count();
  figures.choose(ids.indexOf("bloxs"));
  assert.equal(repaints, 2);
  assert.ok(count() > resting);
  unwatch();
  figures.choose(-1);
  assert.equal(repaints, 2);
});

test("choosing a product leaves every other object as it was", () => {
  const figures = new InkFigures(ids);
  const cell = 10;
  const columns = 144;
  const print = () => {
    figures.fill(columns, 80, cell, true);
    return figures.tone.slice();
  };
  figures.choose(-1);
  const before = print();
  const chosen = ids.indexOf("qart");
  figures.choose(chosen);
  const after = print();
  const radius = figureSpan(columns * cell, 800, false) / 2;
  const own = FIGURE_SEATS.qart.wide;
  let compared = 0;
  before.forEach((tone, at) => {
    const dx = ((at % columns) + 0.5) * cell - (own.x / 100) * columns * cell;
    const dy = (Math.floor(at / columns) + 0.5) * cell - (own.y / 100) * 800;
    if (Math.hypot(dx, dy) < radius * 2) return;
    compared++;
    assert.equal(after[at], tone);
  });
  assert.ok(compared > 8000);
});

test("the background and the kinds keep their own time under a hand", () => {
  const home = read("../src/components/home/PlasticHome.tsx");
  const index = home.slice(home.indexOf("function PortfolioIndexSlide("));
  const wave = index.slice(index.indexOf("<DitherWave"), index.indexOf("/>"));
  assert.doesNotMatch(wave, /interactive/);
  assert.match(field, /KIND_HOLD,\n    \);\n    return [^\n]*\n  \}, \[isActive, reduceMotion\]\);/);
});

test("the headline's kinds cover each product exactly once", () => {
  for (const { id, category } of HOME_PROJECTS) {
    const kinds = STUDIO_KINDS.filter(({ categories }) =>
      (categories as readonly string[]).includes(category),
    );
    assert.equal(kinds.length, 1, `${id} belongs to one kind`);
  }
});

test("figures are named buttons and the field leaves the tour its gestures", () => {
  assert.match(field, /onClick=\{\(\) => onOpen\(index\)\}/);
  assert.match(field, /plastic-ink-product__name">\{project\.name\}/);
  assert.match(field, /onFocus=/);
  assert.doesNotMatch(field, /onWheel|onTouch|"wheel"/);
  assert.match(css, /\.plastic-ink-field \{[^}]*pointer-events: none;/);
  assert.doesNotMatch(field, /onPointerEnter/);
});

test("the index says the page continues, and the hint is a working control", () => {
  assert.match(field, /className="plastic-onward" onClick=\{onContinue\}/);
  assert.match(field, /Scroll to see each one/);
  assert.match(home, /onContinue=\{\(\) =>\s+navigate\(FIRST_PROJECT_SECTION/);
});

test("the heavy plates stay dynamic chunks", () => {
  for (const name of ["DitherWave", "StudioWaterFooter"]) {
    assert.match(home, new RegExp(`const ${name} = dynamic\\([\\s\\S]*?ssr:\\s*false`));
  }
});
