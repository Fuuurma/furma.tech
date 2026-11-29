import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HOME_PROJECTS, liveUrlFor } from "../src/lib/home-projects.ts";

test("every live case page opens the catalogue URL through liveUrlFor", () => {
  for (const project of HOME_PROJECTS) {
    if (!project.live) continue;
    const pageUrl = new URL(
      `../src/app${project.href}/page.tsx`,
      import.meta.url,
    );
    assert.ok(
      existsSync(pageUrl),
      `${project.href}/page.tsx must exist for ${project.id}`,
    );
    const source = readFileSync(pageUrl, "utf8");
    assert.match(
      source,
      /import \{[^}]*\bliveUrlFor\b[^}]*\} from "@\/lib\/home-projects"/,
      `${project.href}/page.tsx must import liveUrlFor from "@/lib/home-projects"`,
    );
    assert.match(
      source,
      new RegExp(`liveUrlFor\\("${project.id}"\\)`),
      `${project.href}/page.tsx must call liveUrlFor("${project.id}")`,
    );
    assert.ok(
      !source.includes(project.live),
      `${project.href}/page.tsx must not repeat the live URL literal`,
    );
    assert.doesNotMatch(
      source,
      /\.pages\.dev/,
      `${project.href}/page.tsx must not hard-code a pages.dev host`,
    );
  }
});

test("liveUrlFor returns project.live for every live project", () => {
  for (const project of HOME_PROJECTS) {
    if (!project.live) continue;
    assert.equal(liveUrlFor(project.id), project.live);
  }
});

test("liveUrlFor throws for a project without live and for an unknown id", () => {
  assert.throws(() => liveUrlFor("pond"), /pond/);
  assert.throws(() => liveUrlFor("no-such-project"), /no-such-project/);
});

test("non-live catalogue pages have no external link and no playable chip", () => {
  for (const project of HOME_PROJECTS) {
    if (project.live) continue;
    const pageUrl = new URL(
      `../src/app${project.href}/page.tsx`,
      import.meta.url,
    );
    assert.ok(
      existsSync(pageUrl),
      `${project.href}/page.tsx must exist for ${project.id}`,
    );
    const source = readFileSync(pageUrl, "utf8");
    assert.doesNotMatch(
      source,
      /https?:\/\//,
      `${project.href}/page.tsx must not contain an external URL: ${project.id} has no live door`,
    );
    assert.doesNotMatch(
      source,
      /variant:\s*"beta"/,
      `${project.href}/page.tsx must not claim a playable beta chip: ${project.id} has no live door`,
    );
  }
});

test("live catalogue pages keep the playable beta chip", () => {
  for (const project of HOME_PROJECTS) {
    if (!project.live) continue;
    const pageUrl = new URL(
      `../src/app${project.href}/page.tsx`,
      import.meta.url,
    );
    assert.ok(
      existsSync(pageUrl),
      `${project.href}/page.tsx must exist for ${project.id}`,
    );
    const source = readFileSync(pageUrl, "utf8");
    assert.match(
      source,
      /variant:\s*"beta"/,
      `${project.href}/page.tsx must keep the playable beta chip: ${project.id} is live`,
    );
  }
});
