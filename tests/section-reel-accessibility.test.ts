import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../src/components/home/SectionReelBar.tsx", import.meta.url),
  "utf8",
);

function openingTagAround(needle: string): string {
  const at = source.indexOf(needle);
  assert.notEqual(at, -1, `the component must still contain ${needle}`);
  const start = source.lastIndexOf("<", at);
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (ch === ">" && depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`no JSX tag closes around ${needle}`);
}

const stripTag = openingTagAround('className="plastic-reel__strip"');
const mobileNavTag = openingTagAround("plastic-reel__mobile-nav");

test("every reel column renders one strip hidden from assistive technology", () => {
  const renders = source.match(/\{strip\}/g) ?? [];
  assert.equal(
    renders.length,
    3,
    "the adjacent buttons, the current column and the inert fallback each render the shared strip",
  );
  assert.match(
    stripTag,
    /aria-hidden="true"/,
    "the rows are reel material inside named controls — the strip must not reach browse mode",
  );
});

test("the adjacent columns stay buttons named by their destination", () => {
  const label = "aria-label={`Go to ${target.title}`}";
  const labelAt = source.indexOf(label);
  assert.notEqual(labelAt, -1, "each interactive column must keep its destination name");
  const buttonStart = source.lastIndexOf("<button", labelAt);
  const buttonEnd = source.indexOf("</button>", labelAt);
  assert.ok(buttonStart !== -1 && buttonEnd !== -1, "the column must be a button");
  assert.match(
    source.slice(buttonStart, buttonEnd),
    /\{strip\}/,
    "the hidden strip renders inside the button, never as its own control",
  );
});

test("reel rows stay presentational and are never focusable controls", () => {
  const rowStart = source.indexOf("function ReelRow");
  const rowEnd = source.indexOf("function ReelColumn");
  assert.ok(rowStart !== -1 && rowEnd > rowStart, "ReelRow must still be defined");
  const reelRow = source.slice(rowStart, rowEnd);
  assert.doesNotMatch(
    reelRow,
    /<button|<a[\s>]|tabIndex|href=/,
    "a row inside an aria-hidden strip must not be a control",
  );
});

test("the mobile arrows keep their destination-specific names", () => {
  assert.match(source, /`Previous: \$\{prevItem\.title\}`/);
  assert.match(source, /`Next: \$\{nextItem\.title\}`/);
  assert.match(source, /"No previous section"/);
  assert.match(source, /"No next section"/);
});

test("the mobile wrapper is a plain div with no dangling label", () => {
  assert.match(mobileNavTag, /^<div\b/, "the wrapper stays a plain div");
  assert.doesNotMatch(
    mobileNavTag,
    /aria-label/,
    "aria-label on a generic div names nothing — the two buttons already carry complete names",
  );
});
