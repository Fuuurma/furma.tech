/**
 * The sitemap must not claim that the site changes on every build.
 *
 * The generator stamped every URL with `new Date()` — the BUILD time — so
 * the whole site looked freshly modified on every deploy, and no entry
 * carried a truthful "this content changed then" signal. A `lastModified`
 * that moves on every build is noise to a crawler, and an untrustworthy one
 * is ignored outright.
 *
 * None of these pages has a content-modified date (the portfolio entries
 * come from HOME_PROJECTS, which carries none), so the field is omitted
 * rather than invented. The URL set, the change frequencies and the
 * priorities are unchanged — only the false dates are gone.
 *
 * Run: `node --test tests/`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSitemap } from "../src/lib/sitemap.ts";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";

const BASE = "https://furma.tech";
const sitemapRoute = readFileSync("src/app/sitemap.ts", "utf8");

test("sitemap: no entry claims a lastModified date", () => {
  for (const entry of buildSitemap(BASE, HOME_PROJECTS)) {
    assert.equal(
      entry.lastModified,
      undefined,
      `${entry.url} carries a lastModified — the build time is not a content date`,
    );
  }
});

test("sitemap: the URL set is preserved", () => {
  const urls = buildSitemap(BASE, HOME_PROJECTS).map((entry) => entry.url);
  assert.deepEqual(urls, [
    BASE,
    `${BASE}/portfolio`,
    `${BASE}/showcase`,
    `${BASE}/privacy`,
    ...HOME_PROJECTS.map((p) => `${BASE}${p.href}`),
  ]);
});

test("sitemap: the change frequencies and priorities are preserved", () => {
  const entries = buildSitemap(BASE, HOME_PROJECTS);
  const byUrl = new Map(entries.map((e) => [e.url, e]));
  assert.equal(byUrl.get(BASE)?.priority, 1);
  assert.equal(byUrl.get(BASE)?.changeFrequency, "weekly");
  assert.equal(byUrl.get(`${BASE}/portfolio`)?.priority, 0.9);
  assert.equal(byUrl.get(`${BASE}/privacy`)?.changeFrequency, "yearly");
  assert.equal(byUrl.get(`${BASE}/privacy`)?.priority, 0.3);
  assert.equal(byUrl.get(`${BASE}${HOME_PROJECTS[0].href}`)?.priority, 0.7);
  assert.equal(
    byUrl.get(`${BASE}/portfolio/${HOME_PROJECTS[1].id}`)?.priority,
    0.7,
  );
});

test("sitemap: the route feeds buildSitemap HOME_PROJECTS and nothing wider", () => {
  assert.match(
    sitemapRoute,
    /import \{ HOME_PROJECTS \} from "@\/lib\/home-projects"/,
    "src/app/sitemap.ts must import HOME_PROJECTS from @/lib/home-projects",
  );
  assert.match(
    sitemapRoute,
    /buildSitemap\([^)]*HOME_PROJECTS/,
    "src/app/sitemap.ts must call buildSitemap with HOME_PROJECTS",
  );
  assert.doesNotMatch(
    sitemapRoute,
    /ARCHIVED_PROJECTS|ALL_PROJECTS/,
    "src/app/sitemap.ts must not reach for the archived or combined catalogues",
  );
});

test("sitemap: the built URL set carries no archived project page", () => {
  const urls = buildSitemap(BASE, HOME_PROJECTS).map((entry) => entry.url);
  assert.equal(urls.length, 4 + HOME_PROJECTS.length);
  for (const project of ARCHIVED_PROJECTS) {
    assert.ok(
      !urls.includes(`${BASE}${project.href}`),
      `${project.href} is archived but still submitted to crawlers`,
    );
  }
});
