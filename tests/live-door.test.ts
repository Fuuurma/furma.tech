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

test("every catalogue project without a live URL keeps its door shut", () => {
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
      `${project.href}/page.tsx must carry no external link: ${project.id} has no live URL, so a link out is a door that does not open`,
    );
    assert.doesNotMatch(
      source,
      /variant:\s*["']beta["']/,
      `${project.href}/page.tsx must not claim the beta chip: ${project.id} has no live URL, so a playable chip is a door that does not open`,
    );
    assert.doesNotMatch(
      source,
      /\blive=\{/,
      `${project.href}/page.tsx must not pass a live door to ProjectLayout: ${project.id} has no live URL, so the corner Play button is a door that does not open`,
    );
  }
});

test("every live catalogue project keeps the playable beta chip", () => {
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
      /variant:\s*["']beta["']/,
      `${project.href}/page.tsx must keep the beta chip: ${project.id} is open to a stranger at ${project.live}`,
    );
  }
});
