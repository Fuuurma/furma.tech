import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const specUrl = new URL("../PRODUCT-SPEC.md", import.meta.url);

function readSpec(): string {
  return readFileSync(specUrl, "utf8");
}

test("PRODUCT-SPEC.md exists at the repo root", () => {
  assert.ok(
    existsSync(specUrl),
    "PRODUCT-SPEC.md must exist at the repository root",
  );
});

test("PRODUCT-SPEC.md names every advertised project id from HOME_PROJECTS", () => {
  const text = readSpec();
  for (const project of HOME_PROJECTS) {
    assert.ok(
      text.includes(project.id),
      `PRODUCT-SPEC.md must name the catalogue id ${project.id} (${project.name})`,
    );
  }
});

test("PRODUCT-SPEC.md names the portfolio index and the contact anchor", () => {
  const text = readSpec();
  assert.ok(
    text.includes("/portfolio"),
    "PRODUCT-SPEC.md must name /portfolio",
  );
  assert.ok(
    text.includes("/#contact"),
    "PRODUCT-SPEC.md must name /#contact",
  );
});

test("PRODUCT-SPEC.md names the live host of every playable project", () => {
  const text = readSpec();
  for (const project of HOME_PROJECTS) {
    if (!project.live) continue;
    const host = new URL(project.live).host;
    assert.ok(
      text.includes(host),
      `PRODUCT-SPEC.md must name ${host} for ${project.name}`,
    );
  }
});

test("PRODUCT-SPEC.md records the bring-your-own Pond and Renfe proofs", () => {
  const text = readSpec().replace(/\s+/g, " ");
  assert.ok(
    text.includes("their own note"),
    "PRODUCT-SPEC.md must record that a Pond visitor can capture, search and plan their own note",
  );
  assert.ok(
    text.includes("their own scheduled and observed times"),
    "PRODUCT-SPEC.md must record that a Renfe visitor can check their own scheduled and observed times",
  );
});

test("PRODUCT-SPEC.md records the /v2 work-row try door", () => {
  const text = readSpec().replace(/\s+/g, " ");
  assert.ok(
    text.includes("work row"),
    "PRODUCT-SPEC.md must record the /v2 work row",
  );
  assert.ok(
    text.includes("tryable example"),
    "PRODUCT-SPEC.md must record the try door to each product's tryable example",
  );
});

test("PRODUCT-SPEC.md records the evaluation room as a cross-product journey", () => {
  const text = readSpec().replace(/\s+/g, " ");
  assert.ok(
    text.includes("carry their own verdicts"),
    "PRODUCT-SPEC.md must record that a visitor can carry their own verdicts as a shareable evaluation room",
  );
  assert.ok(
    text.includes("reopens side-by-side on /portfolio"),
    "PRODUCT-SPEC.md must record that the evaluation room reopens side-by-side on /portfolio",
  );
  assert.ok(
    text.includes("seeds the studio letter"),
    "PRODUCT-SPEC.md must record that the evaluation room seeds the studio letter",
  );
  assert.ok(
    text.includes("persists nothing besides the URL"),
    "PRODUCT-SPEC.md must record that the evaluation room persists nothing besides the URL",
  );
});

test("PRODUCT-SPEC.md stays within its 80-line cap", () => {
  const text = readSpec();
  const lineCount = text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
  assert.ok(
    lineCount <= 80,
    `PRODUCT-SPEC.md is ${lineCount} lines, over the 80-line cap; trim section 5 first`,
  );
});
