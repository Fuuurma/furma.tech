import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HOME_PROJECTS, liveUrlFor } from "../src/lib/home-projects.ts";

const LIVE_PROJECTS = HOME_PROJECTS.filter((p) => p.live);

function pageSource(project: (typeof HOME_PROJECTS)[number]): string {
  const url = new URL(`../src/app${project.href}/page.tsx`, import.meta.url);
  assert.ok(
    existsSync(url),
    `${project.href} must have a page at src/app${project.href}/page.tsx`,
  );
  return readFileSync(url, "utf8");
}

test("every live project page sources its doors from the catalogue", () => {
  assert.ok(
    LIVE_PROJECTS.length > 0,
    "HOME_PROJECTS must carry at least one live project for this suite to mean anything",
  );
  for (const project of LIVE_PROJECTS) {
    const source = pageSource(project);
    assert.match(
      source,
      /import\s*\{[^}]*\bliveUrlFor\b[^}]*\}\s*from\s*["']@\/lib\/home-projects["']/,
      `${project.href}/page.tsx must import liveUrlFor from "@/lib/home-projects"`,
    );
    assert.match(
      source,
      new RegExp(`liveUrlFor\\(\\s*["']${project.id}["']\\s*\\)`),
      `${project.href}/page.tsx must call liveUrlFor("${project.id}")`,
    );
    assert.ok(
      !source.includes(".pages.dev"),
      `${project.href}/page.tsx must not repeat a .pages.dev host literal; the URL comes from HOME_PROJECTS`,
    );
  }
});

test("liveUrlFor returns the catalogue live URL for every live project", () => {
  for (const project of LIVE_PROJECTS) {
    assert.equal(liveUrlFor(project.id), project.live);
  }
});

test("liveUrlFor throws, naming the id, for a project without live", () => {
  const pond = HOME_PROJECTS.find((p) => p.id === "pond");
  assert.ok(pond && !pond.live, "pond must be advertised without a live URL");
  assert.throws(() => liveUrlFor("pond"), /pond/);
});

test("liveUrlFor throws, naming the id, for an unknown id", () => {
  assert.throws(() => liveUrlFor("not-a-project"), /not-a-project/);
});
