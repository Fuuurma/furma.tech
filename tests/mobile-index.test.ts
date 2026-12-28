import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const read = (path: string): string =>
  readFileSync(new URL(path, import.meta.url), "utf8");

const field = read("../src/components/home/FloatingProjectCards.tsx");
const css = read("../src/app/globals.css");

const placementLines = field
  .split("\n")
  .filter((line) => line.includes("depth:") && line.includes("x:"));

const compactSeat = (line: string): { x: number; y: number } => {
  const match = line.match(/compact: \{ x: ([\d.]+), y: ([\d.]+) \}/);
  assert.ok(match, "every window needs a compact seat for narrow stages");
  return { x: Number(match[1]), y: Number(match[2]) };
};

test("every advertised project keeps a window on a phone", () => {
  assert.equal(
    placementLines.length,
    HOME_PROJECTS.length,
    "one placement per shown project",
  );
  for (const line of placementLines) {
    compactSeat(line);
  }
});

test("the narrow media rule display-hides no project slot", () => {
  const narrow = css.match(/@media \(max-width: 760px\) \{[\s\S]*?\n\}/);
  assert.ok(narrow, "the narrow media block exists");
  assert.doesNotMatch(
    narrow[0],
    /\.plastic-float-slot(\[[^\]]*\])?\s*\{[^}]*display:\s*none/,
    'no slot may be hidden for being data-narrow="false"',
  );
});

test("compact seats sit inside the stage, clear of the kind sentence", () => {
  for (const line of placementLines) {
    const { x, y } = compactSeat(line);
    assert.ok(
      x >= 18 && x <= 82,
      `compact x=${x} must keep the card inside the stage`,
    );
    assert.ok(
      y >= 10 && y <= 90,
      `compact y=${y} must keep the card inside the stage`,
    );
    assert.ok(
      y <= 38 || y >= 62,
      `compact y=${y} overlaps the central kind sentence`,
    );
  }
});

test("the still kind sentence stays one compact line on a phone", () => {
  const narrow = css.match(/@media \(max-width: 760px\) \{[\s\S]*?\n\}/);
  assert.ok(narrow);
  assert.match(
    narrow[0],
    /\.plastic-index__word--static \{\s*font-size: clamp\(/,
    "reduced motion wraps the sentence into the card field without this",
  );
});

test("compact seats drop the resting tilt so small names stay legible", () => {
  assert.match(field, /const restTilt = compact \? 0 : 1/);
  assert.match(field, /placement\.rotateY \* restTilt/);
  assert.match(field, /placement\.rotateX \* restTilt/);
});

test("the narrow card keeps its name clear of the open invitation", () => {
  const narrow = css.match(/@media \(max-width: 760px\) \{[\s\S]*?\n\}/);
  assert.ok(narrow, "the narrow media block exists");
  assert.match(
    narrow[0],
    /\.plastic-float-no,\s*\n\s*\.plastic-float-open\s*\{\s*display:\s*none/,
    "the absolute Open label would print across a narrow project's name",
  );
});

test("a narrow card still names its project and opens it", () => {
  assert.match(field, /className="plastic-float-name">\{project\.name\}/);
  assert.match(field, /\{project\.category\}/);
  assert.match(field, /onClick=\{\(\) => onOpen\(index\)\}/);
});
