/**
 * Closed-door contract.
 *
 * Zero-dependency (node:test). An advertised product with no `live` URL in
 * HOME_PROJECTS keeps a closed door on its case page: no external link, no
 * beta chip, no corner Play button — while a product with a live URL keeps
 * its beta chip. Walking HOME_PROJECTS means a future non-live product is
 * covered from the day it is added.
 *
 * Run: `node --test tests/closed-door.test.ts`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HOME_PROJECTS, liveUrlFor } from "../src/lib/home-projects.ts";

function casePageSource(href: string, id: string): string {
  const pageUrl = new URL(`../src/app${href}/page.tsx`, import.meta.url);
  assert.ok(
    existsSync(pageUrl),
    `src/app${href}/page.tsx must exist for ${id}`,
  );
  return readFileSync(pageUrl, "utf8");
}

test("catalogue products without a live URL keep a closed door", () => {
  for (const project of HOME_PROJECTS) {
    if (project.live) continue;
    const source = casePageSource(project.href, project.id);
    assert.doesNotMatch(
      source,
      /https?:\/\//,
      `${project.href}/page.tsx must not contain an http(s) literal for ${project.id}`,
    );
    assert.doesNotMatch(
      source,
      /variant:\s*["']beta["']/,
      `${project.href}/page.tsx must not claim a beta chip for ${project.id}`,
    );
    assert.doesNotMatch(
      source,
      /<ProjectLayout\b[^>]*\blive\s*=\s*\{/,
      `${project.href}/page.tsx must not pass a live door to ProjectLayout for ${project.id}`,
    );
  }
});

test("catalogue products with a live URL keep their beta chip and live URL", () => {
  for (const project of HOME_PROJECTS) {
    if (!project.live) continue;
    const source = casePageSource(project.href, project.id);
    assert.match(
      source,
      /variant:\s*["']beta["']/,
      `${project.href}/page.tsx must claim variant: "beta" for ${project.id}`,
    );
    assert.equal(
      liveUrlFor(project.id),
      project.live,
      `liveUrlFor("${project.id}") must return project.live`,
    );
  }
});
