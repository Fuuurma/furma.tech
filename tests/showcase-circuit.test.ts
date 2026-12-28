import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { TRACKED_EVENTS } from "../src/lib/track-event.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const rest = specifier.slice(2);
      const base = new URL(`../src/${rest}`, context.parentURL);
      const href = base.href;
      if (/\.[a-zA-Z]+$/.test(href)) {
        return { url: href, shortCircuit: true };
      }
      const ts = `${href}.ts`;
      return {
        url: existsSync(fileURLToPath(ts)) ? ts : `${href}.tsx`,
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { buildShowcaseItems } = await import("../src/lib/showcase-films.ts");
const { portfolioExampleFor } = await import(
  "../src/lib/portfolio-examples.ts"
);

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function exists(relative: string): boolean {
  return existsSync(join(ROOT, relative));
}

function read(relative: string): string {
  return readFileSync(join(ROOT, relative), "utf8");
}

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

const SRC_FILES = sourceFiles(join(ROOT, "src"));
const pageSource = read("src/app/showcase/page.tsx");

function srcOffenders(pattern: RegExp): string[] {
  return SRC_FILES.filter((file) => pattern.test(readFileSync(file, "utf8"))).map(
    (file) => file.slice(ROOT.length),
  );
}

test("the circuit component file is deleted", () => {
  assert.equal(exists("src/components/showcase/ShowcaseCircuit.tsx"), false);
});

test("the circuit lib file is deleted", () => {
  assert.equal(exists("src/lib/showcase-circuit.ts"), false);
});

test("the showcase page does not import the circuit component", () => {
  assert.doesNotMatch(pageSource, /ShowcaseCircuit/);
});

test("the showcase page does not mount the circuit", () => {
  assert.doesNotMatch(pageSource, /<ShowcaseCircuit\b/);
});

test("the showcase page source has no circuit reference", () => {
  assert.doesNotMatch(pageSource, /showcase-circuit/);
  assert.doesNotMatch(pageSource, /showcase_circuit_/);
});

test("no source file references the circuit component", () => {
  assert.deepEqual(srcOffenders(/ShowcaseCircuit/), []);
});

test("no source file imports the circuit lib", () => {
  assert.deepEqual(srcOffenders(/showcase-circuit/), []);
});

test("no source file fires a showcase_circuit event", () => {
  assert.deepEqual(srcOffenders(/trackEvent\(\s*['"]showcase_circuit_/), []);
});

test("the only showcase_circuit strings left in src are the retired catalogue entries", () => {
  assert.deepEqual(srcOffenders(/showcase_circuit_/), [
    "src/lib/track-event.ts",
  ]);
});

test("the tracked events catalogue retains exactly the two retired circuit entries", () => {
  assert.deepEqual(
    Object.keys(TRACKED_EVENTS)
      .filter((name) => name.startsWith("showcase_circuit_"))
      .sort(),
    ["showcase_circuit_complete", "showcase_circuit_step_open"],
  );
});

test("the showcase page still renders project films", () => {
  assert.match(pageSource, /<ProjectFilm\b/);
});

test("the showcase page still links case studies", () => {
  assert.match(pageSource, /Case study/);
});

test("the showcase page still links try doors", () => {
  assert.match(pageSource, /Try the example/);
});

test("the showcase intro still leads into the products list", () => {
  const titleAt = pageSource.indexOf("Current work, in motion");
  const productsAt = pageSource.indexOf('<section aria-label="Products">');
  assert.ok(titleAt >= 0, "the intro heading must remain");
  assert.ok(productsAt > titleAt, "the products list follows the intro");
});

test("the film list still covers every advertised product", () => {
  const items = buildShowcaseItems(HOME_PROJECTS, portfolioExampleFor);
  assert.equal(items.length, HOME_PROJECTS.length);
  assert.deepEqual(
    items.map((item) => item.id),
    HOME_PROJECTS.map((project) => project.id),
  );
});

test("every showcase item still offers a try door or example", () => {
  const items = buildShowcaseItems(HOME_PROJECTS, portfolioExampleFor);
  for (const item of items) {
    assert.ok(
      item.tryHref ?? item.example?.href,
      `${item.id} must keep a door to its example`,
    );
  }
});

test("the showcase page still renders the film list items", () => {
  assert.match(pageSource, /SHOWCASE_ITEMS\.map\(/);
  assert.match(pageSource, /showcaseFilmSummaryId/);
});
