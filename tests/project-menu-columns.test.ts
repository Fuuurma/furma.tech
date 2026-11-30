import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const ALIAS = "@/lib/";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith(ALIAS)) return nextResolve(specifier, context);
    return {
      url: new URL(
        `../src/lib/${specifier.slice(ALIAS.length)}.ts`,
        import.meta.url,
      ).href,
      shortCircuit: true,
    };
  },
});

const { splitProjectColumns } = await import("../src/lib/portfolio-nav.ts");

const sourceOf = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the advertised catalogue splits into two columns of three, in order", () => {
  const [first, second] = splitProjectColumns(HOME_PROJECTS);
  assert.equal(first.length, 3);
  assert.equal(second.length, 3);
  assert.deepEqual(first, HOME_PROJECTS.slice(0, 3));
  assert.deepEqual(second, HOME_PROJECTS.slice(3));
  assert.deepEqual([...first, ...second], HOME_PROJECTS);
});

test("five entries split three and two", () => {
  const sample = ["a", "b", "c", "d", "e"];
  const [first, second] = splitProjectColumns(sample);
  assert.equal(first.length, 3);
  assert.equal(second.length, 2);
  assert.deepEqual([...first, ...second], sample);
});

test("one entry splits one and zero", () => {
  const [first, second] = splitProjectColumns(["only"]);
  assert.equal(first.length, 1);
  assert.equal(second.length, 0);
  assert.deepEqual(first, ["only"]);
});

test("an empty catalogue splits into two empty columns", () => {
  const [first, second] = splitProjectColumns([]);
  assert.equal(first.length, 0);
  assert.equal(second.length, 0);
});

test("the portfolio dropdown takes its columns from the helper", () => {
  const source = sourceOf("src/components/home/PortfolioNavDropdown.tsx");
  assert.match(source, /splitProjectColumns\(HOME_PROJECTS\)/);
  assert.ok(
    !source.includes("slice(0, 5)"),
    "the dropdown still cuts the catalogue at five",
  );
  assert.ok(
    !source.includes("slice(5)"),
    "the dropdown still splits the catalogue from the fifth entry",
  );
});

test("the dropdown renders the catalogue once, through the helper", () => {
  const source = sourceOf("src/components/home/PortfolioNavDropdown.tsx");
  assert.ok(
    !source.includes("HOME_PROJECTS.map("),
    "the dropdown maps the catalogue itself and would print every entry twice",
  );
  assert.equal(
    source.match(/splitProjectColumns\(/g)?.length,
    1,
    "the helper must be called once",
  );
  assert.match(source, /firstColumn\.map\(/);
  assert.match(source, /secondColumn\.map\(/);
});

test("the v2 footer lists every advertised project", () => {
  const source = sourceOf("src/components/v2/V2Footer.tsx");
  assert.match(source, /V2_PROJECTS\.map\(/);
  assert.ok(
    !source.includes("V2_PROJECTS.slice(0, 5)"),
    "the v2 footer still cuts the catalogue at five",
  );
  assert.match(source, /All \{V2_PROJECTS\.length\}/);
});
