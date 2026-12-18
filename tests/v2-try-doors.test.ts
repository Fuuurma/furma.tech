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
