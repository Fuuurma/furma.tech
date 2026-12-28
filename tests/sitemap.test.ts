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
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { buildSitemap } from "../src/lib/sitemap.ts";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";
import { PRODUCT_SCREENS } from "../src/lib/product-screens.ts";

const BASE = "https://furma.tech";
const sitemapRoute = readFileSync("src/app/sitemap.ts", "utf8");

const SMOKE_SCRIPT = fileURLToPath(new URL("../scripts/smoke.mjs", import.meta.url));
const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

const FIXTURE_H1_HEADINGS = [
  "Current work, in motion",
  ...HOME_PROJECTS.map((project) => project.name),
];

const FIXTURE_PAGE = `<!doctype html>
<html><head><meta name="robots" content="noindex,nofollow"/><title>furma.tech</title></head>
<body><main id="main-content">
${FIXTURE_H1_HEADINGS.map((heading) => `<h1 aria-label="${heading}">${heading}</h1>`).join("\n")}
<p>furma.tech products Aitlas Privacy policy</p>
<section id="contact"><label for="contact-name">Name</label><input id="contact-name"/><a href="mailto:hello@furma.tech">hello@furma.tech</a></section>
</main></body></html>`;

const LLMS_TXT = [
  "# furma.tech",
  "",
  ...HOME_PROJECTS.map((project) => `- ${project.name}: ${project.href}`),
  "",
].join("\n");

const CATALOGUE_JSON_BODY = JSON.stringify({
  schemaVersion: 1,
  studio: {
    name: "Furma.tech",
    url: "",
    contactUrl: "/#contact",
    legalEntity: "Furma.tech OÜ",
    description: "fixture",
  },
  products: HOME_PROJECTS.map((project) => ({
    id: project.id,
    name: project.name,
    category: project.category,
    status: project.status,
    description: project.description,
    caseUrl: project.href,
    liveUrl: project.live ?? null,
    example: null,
  })),
});

const CATALOGUE_MD_BODY = [
  "# Furma.tech",
  "",
  "- Contact: /#contact",
  "",
  "## Products",
  ...HOME_PROJECTS.flatMap((project) => [
    "",
    `### ${project.name}`,
    "",
    `- Status: ${project.status}`,
    `- Case page: ${project.href}`,
  ]),
  "",
].join("\n");

function betaSharePage(projectId: string): string {
  const screen = PRODUCT_SCREENS[projectId];
  assert.ok(screen !== undefined, `fixture has no screen for ${projectId}`);
  return FIXTURE_PAGE.replace(
    "</head>",
    `<meta property="og:image" content="${screen.src}"/></head>`,
  );
}

function sitemapXml(locations: readonly string[]): string {
  const entries = locations
    .map((loc) => `  <url><loc>${loc}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

const EMPTY_SITEMAP_XML = sitemapXml([]);
const CONFIGURED_SITEMAP_LOCATIONS = [
  "https://example.com",
  "https://example.com/portfolio",
  "https://example.com/showcase",
  "https://example.com/privacy",
  ...HOME_PROJECTS.map((project) => `https://example.com${project.href}`),
];
const CONFIGURED_SITEMAP_XML = sitemapXml(CONFIGURED_SITEMAP_LOCATIONS);

const UNCONFIGURED_ROBOTS_TXT = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /api/",
  "Disallow: /styleguide",
  "Disallow: /v2",
  "",
].join("\n");
const CONFIGURED_ROBOTS_TXT = `${UNCONFIGURED_ROBOTS_TXT}Sitemap: https://example.com/sitemap.xml\nHost: example.com\n`;

function send(
  res: ServerResponse,
  status: number,
  contentType: string,
  body: string,
  headers: Record<string, string> = {},
) {
  res.writeHead(status, { "content-type": contentType, ...headers });
  res.end(body);
}

function fixtureHandler(sitemapBody: string, robotsBody: string) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const path = (req.url ?? "/").split("?")[0];
    if (path === "/sitemap.xml") {
      send(res, 200, "application/xml", sitemapBody);
    } else if (path === "/robots.txt") {
      send(res, 200, "text/plain", robotsBody);
    } else if (path === "/og") {
      send(res, 200, "image/png", "fixture-png");
    } else if (path === "/llms.txt") {
      send(res, 200, "text/plain; charset=utf-8", LLMS_TXT, {
        "cache-control":
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600",
      });
    } else if (path === "/catalogue.json") {
      send(res, 200, "application/json", CATALOGUE_JSON_BODY);
    } else if (path === "/catalogue.md") {
      send(res, 200, "text/markdown; charset=utf-8", CATALOGUE_MD_BODY);
    } else if (path === "/portfolio/tic-tac-toe-disappear") {
      send(res, 200, "text/html", betaSharePage("tic-tac-toe"));
    } else if (path === "/portfolio/gambit-deck") {
      send(res, 200, "text/html", betaSharePage("gambit-deck"));
    } else {
      send(res, 200, "text/html", FIXTURE_PAGE);
    }
  };
}

interface SmokeResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runSmoke(baseUrl: string): Promise<SmokeResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SMOKE_SCRIPT, baseUrl], {
      cwd: REPO_ROOT,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`smoke gate did not exit within 20s against ${baseUrl}`));
    }, 20_000);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    });
  });
}

async function smokeAgainst(
  sitemapBody: string,
  robotsBody: string,
): Promise<SmokeResult> {
  const server = createServer(fixtureHandler(sitemapBody, robotsBody));
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("fixture server did not bind a TCP port");
  }
  try {
    return await runSmoke(`http://127.0.0.1:${address.port}`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
}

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

test("smoke gate: an empty sitemap passes when robots.txt agrees the build is unconfigured", async () => {
  const result = await smokeAgainst(EMPTY_SITEMAP_XML, UNCONFIGURED_ROBOTS_TXT);
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /sitemap\.xml \(empty, intentionally unconfigured/);
});

test("smoke gate: a populated sitemap keeps the strict catalogue assertions", async () => {
  const result = await smokeAgainst(CONFIGURED_SITEMAP_XML, CONFIGURED_ROBOTS_TXT);
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /sitemap\.xml \(canonical catalogue routes/);
});

test("smoke gate: a populated sitemap missing catalogue entries still fails", async () => {
  const locations = CONFIGURED_SITEMAP_LOCATIONS.filter(
    (location) => !location.endsWith("/showcase"),
  );
  const result = await smokeAgainst(sitemapXml(locations), CONFIGURED_ROBOTS_TXT);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /FAIL \/sitemap\.xml: sitemap missing \/showcase/);
});

test("smoke gate: an empty sitemap fails while robots.txt advertises a sitemap or host", async () => {
  for (const directive of [
    "Sitemap: https://example.com/sitemap.xml",
    "Host: example.com",
  ]) {
    const result = await smokeAgainst(
      EMPTY_SITEMAP_XML,
      `${UNCONFIGURED_ROBOTS_TXT}${directive}\n`,
    );
    assert.equal(result.status, 1, `robots.txt with "${directive}" must fail`);
    assert.match(result.stderr, /FAIL \/sitemap\.xml:.*robots\.txt/);
  }
});
