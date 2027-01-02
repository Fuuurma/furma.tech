import { test } from "node:test";
import assert from "node:assert/strict";
import { WordSwarm, wordShape } from "../src/lib/ink-word.ts";

const block = (left: number, width: number) =>
  wordShape((x) => (x > 20 && x < width - 20 ? 1 : 0), { left, top: 100, width, height: 60 }, 400);

const settle = (swarm: WordSwarm) => {
  let seconds = 0;
  while (!swarm.settled && seconds < 6) {
    swarm.step(1 / 60);
    seconds += 1 / 60;
  }
  return seconds;
};

test("a word is covered by about the dots asked for, all inside its letters", () => {
  const shape = block(300, 400);
  assert.ok(Math.abs(shape.count - 400) < 60, `${shape.count} dots`);
  for (const x of shape.x) assert.ok(x > 320 && x < 680);
});

test("the same dots regroup from one word to the next, without hurry or delay", () => {
  const swarm = new WordSwarm(420, () => 0.5);
  swarm.place(block(300, 400));
  swarm.gather(block(200, 600));
  const seconds = settle(swarm);
  assert.ok(seconds > 0.8 && seconds < 2.6, `${seconds.toFixed(2)}s`);
  assert.ok(Math.min(...swarm.x) < 260);
});

test("no dot jumps, even when the word changes on the way", () => {
  const swarm = new WordSwarm(420, () => 0.5);
  swarm.place(block(300, 400));
  swarm.gather(block(200, 600));
  for (let i = 0; i < 90; i++) {
    if (i === 25) swarm.gather(block(450, 220));
    const before = swarm.x.slice();
    swarm.step(1 / 60);
    swarm.x.forEach((x, dot) => assert.ok(Math.abs(x - before[dot]) < 22));
  }
});
