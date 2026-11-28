import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const PAGES = ["src/app/brand/page.tsx", "src/app/styleguide/page.tsx"];

test("neither brand nor styleguide names the retired Syne face", () => {
  for (const file of PAGES) {
    assert.doesNotMatch(
      read(file),
      /Syne/,
      `${file} still names Syne, a face that no longer ships`,
    );
  }
});

test("both brand and styleguide name the shipped sans face", () => {
  for (const file of PAGES) {
    assert.match(
      read(file),
      /Instrument Sans/,
      `${file} must name Instrument Sans, the sans face that ships`,
    );
  }
});

test("the styleguide typography line still names Cormorant and JetBrains Mono", () => {
  const line = read("src/app/styleguide/page.tsx")
    .split("\n")
    .find((l) => l.includes('title="Typography"'));
  assert.ok(line, "styleguide must carry a Typography SectionHeader");
  assert.match(line, /Cormorant/, "typography description must name Cormorant");
  assert.match(
    line,
    /JetBrains Mono/,
    "typography description must name JetBrains Mono",
  );
});

test("globals.css gives no Syne rationale", () => {
  assert.doesNotMatch(
    read("src/app/globals.css"),
    /Syne/i,
    "globals.css still names Syne, a face that no longer ships",
  );
});

test("the repo root holds no screenshots of the retired hero", () => {
  for (const file of ["hero-annotated.png", "hero-comparison.png"]) {
    assert.ok(
      !existsSync(new URL(`../${file}`, import.meta.url)),
      `${file} shows the retired hero and must not return to the repo root`,
    );
  }
});

test("the face the copy names is the face that ships", () => {
  assert.ok(
    existsSync(
      new URL("../src/app/fonts/instrument-sans-latin.woff2", import.meta.url),
    ),
    "src/app/fonts/instrument-sans-latin.woff2 must exist",
  );
});
