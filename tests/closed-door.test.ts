import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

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
