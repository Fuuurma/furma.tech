import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { V2_PROJECTS } = await import("../src/lib/v2-projects.ts");
const { portfolioExampleFor } = await import(
  "../src/lib/portfolio-examples.ts"
);

const componentSource = readFileSync(
  fileURLToPath(
    new URL("../src/components/v2/V2WorkIndex.tsx", import.meta.url),
  ),
  "utf8",
);

test("V2WorkIndex uses portfolioExampleFor to derive try links", () => {
  assert.match(
    componentSource,
    /portfolioExampleFor/,
    "component must derive try doors from portfolioExampleFor",
  );
  assert.match(
    componentSource,
    /from\s+["']@\/lib\/portfolio-examples["']/,
    "component must import from @/lib/portfolio-examples",
  );
});

test("V2WorkIndex renders a sibling try-example anchor, not nested inside the case Link", () => {
  assert.match(
    componentSource,
    /Try the example/,
    "component must render a 'Try the example' label",
  );

  const linkBlocks = [...componentSource.matchAll(/<Link\b[\s\S]*?<\/Link>/g)].map(
    (match) => match[0],
  );
  assert.ok(linkBlocks.length > 0, "component must render a case Link");

  for (const block of linkBlocks) {
    assert.doesNotMatch(
      block,
      /<a\b[\s\S]*Try the example/,
      "try-example anchor must not be nested inside the case Link",
    );
  }

  const tryAnchors = [
    ...componentSource.matchAll(/<a\b[\s\S]*?Try the example[\s\S]*?<\/a>/g),
  ].map((match) => match[0]);
  assert.ok(
    tryAnchors.length > 0,
    "component must render a try-example anchor element",
  );
  for (const anchor of tryAnchors) {
    assert.match(
      anchor,
      /aria-label=\{`Try the \$\{project\.name\} example`\}/,
      "try-example anchor must name the product in its aria-label",
    );
  }
});

test("the try anchor is a direct sibling of the case Link inside the row motion.li", () => {
  const rowBlocks = [
    ...componentSource.matchAll(/<motion\.li[\s\S]*?<\/motion\.li>/g),
  ].map((match) => match[0]);
  const row = rowBlocks.find((block) => block.includes("Try the example"));
  assert.ok(row, "the try anchor must live inside a motion.li work row");

  const liStart = row.indexOf("<motion.li");
  const linkStart = row.indexOf("<Link", liStart);
  assert.ok(linkStart > liStart, "the row must render a case Link");
  const beforeLink = row.slice(liStart, linkStart);
  assert.equal(
    (beforeLink.match(/<[a-zA-Z]/g) ?? []).length,
    1,
    "the case Link must be a direct child of motion.li",
  );

  assert.match(
    row,
    /<\/Link>\s*\{\s*exampleHref\s*\?\s*\(\s*<a\b/,
    "the try anchor must directly follow the case Link with no wrapper element",
  );
});

test("the try anchor binds href={exampleHref} inside the exampleHref conditional", () => {
  assert.match(
    componentSource,
    /const exampleHref = portfolioExampleFor\(project\.id\)\?\.href/,
    "exampleHref must be derived from portfolioExampleFor(project.id)",
  );

  const tryAnchors = [
    ...componentSource.matchAll(
      /<a\b[\s\S]*?Try the example[\s\S]*?<\/a>/g,
    ),
  ].map((match) => match[0]);
  assert.ok(
    tryAnchors.length > 0,
    "component must render a try-example anchor element",
  );
  for (const anchor of tryAnchors) {
    assert.match(
      anchor,
      /href=\{exampleHref\}/,
      "try-example anchor must bind href to the derived exampleHref value",
    );
  }

  assert.match(
    componentSource,
    /\{\s*exampleHref\s*\?\s*\(\s*<a\b[\s\S]*?Try the example[\s\S]*?<\/a>\s*\)\s*:/,
    "the try anchor must render only inside the exampleHref conditional",
  );
});

test("every v2 project resolves to a catalogue example href anchored to #example", () => {
  assert.equal(V2_PROJECTS.length, 6);
  for (const project of V2_PROJECTS) {
    const example = portfolioExampleFor(project.id);
    assert.ok(example, `${project.id} must resolve to a portfolio example`);
    assert.ok(
      example.href.endsWith("#example"),
      `${project.id} example href must end with #example`,
    );
    assert.ok(
      example.href.startsWith(project.href),
      `${project.id} example href must start with the project href`,
    );
  }
});
