import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CURRENT_SHOWCASE } from "../src/lib/showcase-films.ts";

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const pageSource = read("../src/app/showcase/page.tsx");

function caseStudyLink(source: string): string {
  const links = source.match(/<Link\b[\s\S]*?<\/Link>/g) ?? [];
  const found = links.filter((el) => el.includes("Case study"));
  assert.equal(
    found.length,
    1,
    "the showcase page must render exactly one case-study link",
  );
  return found[0];
}

function accessibleNameTemplate(link: string): string {
  const template = link.match(/aria-label=\{`([^`]*)`\}/)?.[1];
  assert.ok(
    template,
    "the case-study link must carry an aria-label template",
  );
  return template;
}

test("the case-study link keeps its route, visible label and arrow", () => {
  const link = caseStudyLink(pageSource);
  assert.match(
    link,
    /href=\{item\.href\}/,
    "the link must keep the canonical item.href",
  );
  assert.match(
    pageSource,
    /\{item\.href\s*\?\s*\(\s*<Link/,
    "the case-study link must stay behind the item.href guard",
  );
  assert.match(
    link,
    /Case study\s*<span aria-hidden[^>]*>→<\/span>/,
    "the visible short label and decorative arrow must be preserved",
  );
});

test("the accessible name includes Case study and the same item's name", () => {
  const link = caseStudyLink(pageSource);
  const template = accessibleNameTemplate(link);
  assert.ok(
    template.includes("Case study"),
    "the accessible name must include the visible words Case study",
  );
  assert.ok(
    template.includes("${item.name}"),
    "the accessible name must name the same item that supplies the href",
  );
});

test("every routed entry resolves to a distinct accessible name", () => {
  const template = accessibleNameTemplate(caseStudyLink(pageSource));
  const routed = CURRENT_SHOWCASE.filter((entry) => entry.href !== undefined);
  assert.ok(routed.length > 1, "expected several routed showcase entries");
  const names = routed.map((entry) =>
    template.replaceAll("${item.name}", entry.name),
  );
  for (const [index, entry] of routed.entries()) {
    assert.ok(
      names[index].includes("Case study"),
      `${entry.href} name must include the visible words Case study`,
    );
    assert.ok(
      names[index].includes(entry.name),
      `${entry.href} name must include ${entry.name}`,
    );
  }
  assert.equal(
    new Set(names).size,
    names.length,
    "each case-study link must have a distinct accessible name",
  );
});
