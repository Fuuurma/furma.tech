import { test } from "node:test";
import assert from "node:assert/strict";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { figureTone, missesFigure, turnMatrix } from "../src/lib/ink-figures.ts";
import {
  InkTravel,
  TRAVEL_SECONDS,
  meltFigure,
  travellerFigure,
  type InkMark,
} from "../src/lib/ink-traveller.ts";
import { FULL_DOT, PRINT_SECONDS, dryHeat, printedDot } from "../src/lib/picture-print.ts";

const LEFT = { x: 200, y: 200, radius: 120, presence: 1 };
const RIGHT = { x: 900, y: 240, radius: 140, presence: 1 };
const gaze = { x: 0, y: 0 };

function figureOf(id: string) {
  const figure = travellerFigure(id);
  assert.ok(figure, `${id} needs a figure`);
  return figure;
}

function marks(travel: InkTravel): InkMark[] {
  const found: InkMark[] = [];
  travel.print(7, 0, gaze, false, (mark) => found.push(mark));
  return found;
}

function centre(found: InkMark[]): number {
  return (found.reduce((sum, mark) => sum + mark.column + 0.5, 0) / found.length) * 7;
}

test("every advertised product and the letter can stand on the stage", () => {
  for (const id of [...HOME_PROJECTS.map((project) => project.id), "letter"]) {
    const travel = new InkTravel();
    travel.settle(figureOf(id), LEFT);
    const found = marks(travel);
    assert.ok(found.length > 120, `${id} prints ${found.length} dots`);
    assert.ok(Math.abs(centre(found) - LEFT.x) < 45, `${id} stands off its seat`);
  }
});

test("one object crosses the stage and never leaves the page on the way", () => {
  const ids = [...HOME_PROJECTS.map((project) => project.id), "letter"];
  for (let i = 1; i < ids.length; i++) {
    const travel = new InkTravel();
    travel.settle(figureOf(ids[i - 1]), LEFT);
    travel.send(figureOf(ids[i]), RIGHT);
    for (let step = 0; step < 10; step++) {
      assert.ok(marks(travel).length > 40, `${ids[i - 1]} to ${ids[i]} vanished at ${step}`);
      travel.step(TRAVEL_SECONDS / 9.5);
    }
    assert.equal(travel.travelling, false);
    assert.ok(Math.abs(centre(marks(travel)) - RIGHT.x) < 50);
  }
});

test("a turn taken mid-flight starts from where the object is", () => {
  const travel = new InkTravel();
  travel.settle(figureOf("qart"), LEFT);
  travel.send(figureOf("bloxs"), RIGHT);
  travel.step(TRAVEL_SECONDS / 2);
  const here = travel.stand;
  travel.send(figureOf("linkup"), LEFT);
  assert.ok(Math.abs(travel.stand.x - here.x) < 1);
  assert.ok(Math.abs(travel.stand.radius - here.radius) < 1);
});

test("an object that has left asks for no more frames", () => {
  const travel = new InkTravel();
  travel.settle(figureOf("letter"), LEFT);
  travel.send(figureOf("letter"), { ...RIGHT, presence: 0 });
  assert.equal(travel.visible, true);
  travel.step(TRAVEL_SECONDS);
  assert.equal(travel.visible, false);
  assert.equal(marks(travel).length, 0);
});

test("a melt begins and ends as the real figures", () => {
  const from = figureOf("qart");
  const to = figureOf("bloxs");
  assert.equal(meltFigure(from, to, 0), from);
  assert.equal(meltFigure(from, to, 1), to);
});

test("the printed picture goes from paper to a full sheet of colour", () => {
  for (const light of [0, 0.5, 1]) {
    for (const distance of [0, 0.5, 1]) {
      assert.equal(printedDot(0, distance, light, false).radius, 0);
      const end = printedDot(1, distance, light, false);
      assert.equal(end.colour, true);
      assert.ok(end.radius >= FULL_DOT - 1e-9 && end.radius > Math.SQRT1_2);
    }
  }
  assert.ok(PRINT_SECONDS <= 1.5);
});

test("ink left by the hand dries", () => {
  let heat = 1;
  for (let i = 0; i < 60; i++) heat = dryHeat(heat, 1 / 60);
  assert.equal(heat, 0);
});

test("a block skipped as empty never held a dot", () => {
  const ids = [...HOME_PROJECTS.map((project) => project.id), "letter"];
  const spread = 0.15;
  let skipped = 0;
  const check = (name: string, figure: ReturnType<typeof figureOf>, time: number) => {
    const matrix = turnMatrix({ yaw: figure.yaw + time, pitch: figure.pitch, roll: figure.roll });
    for (let u = -1.4; u <= 1.4; u += 0.2) {
      for (let v = -1.4; v <= 1.4; v += 0.2) {
        if (!missesFigure(figure, matrix, u, v, spread, time)) continue;
        skipped++;
        for (let du = -0.1; du <= 0.1; du += 0.05) {
          for (let dv = -0.1; dv <= 0.1; dv += 0.05) {
            assert.equal(figureTone(figure, matrix, u + du, v + dv, time, false), -1, name);
          }
        }
      }
    }
  };
  ids.forEach((id, i) => {
    const next = figureOf(ids[(i + 1) % ids.length]);
    for (const time of [0, 1.3]) {
      check(id, figureOf(id), time);
      check(`${id} melting`, meltFigure(figureOf(id), next, 0.5), time);
    }
  });
  assert.ok(skipped > 1000);
});
