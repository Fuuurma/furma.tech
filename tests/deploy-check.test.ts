import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  compressedWorkerSizeCheck,
  parseWranglerGzipBytes,
} from "../scripts/deploy-check.mjs";
import {
  SITE_ORIGIN_ENV,
  getSiteOrigin,
  readSiteOrigin,
  siteOrigin,
  validateSiteOrigin,
} from "../src/lib/site-origin.ts";
import { SECURITY_HEADERS } from "../src/lib/security-headers.ts";

const WORKER_FREE_COMPRESSED_LIMIT = 3 * 1024 * 1024;

test("the Worker deployment contract is the furma-tech workers.dev service", () => {
  const wrangler = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
  assert.equal(wrangler.name, "furma-tech");
  assert.equal(wrangler.main, ".open-next/worker.js");
  assert.equal(wrangler.workers_dev, true);
  assert.equal(wrangler.route, undefined);
  assert.equal(wrangler.routes, undefined);
  assert.deepEqual(wrangler.assets, {
    directory: ".open-next/assets",
    binding: "ASSETS",
  });
});

test("the deploy commands use the adapter check before wrangler deploy", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(pkg.scripts["deploy:check"], "node scripts/deploy-check.mjs");
  assert.match(pkg.scripts["deploy:site"], /pnpm deploy:check && wrangler deploy/);
  assert.equal(typeof pkg.devDependencies["@opennextjs/cloudflare"], "string");
  assert.equal(typeof pkg.devDependencies.wrangler, "string");
  assert.equal(pkg.dependencies["@vercel/analytics"], undefined);
  assert.equal(pkg.dependencies["@vercel/speed-insights"], undefined);
});

test("the served CSP has no Vercel analytics origins", () => {
  const csp =
    SECURITY_HEADERS.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
  assert.equal(csp.includes("va.vercel-scripts.com"), false);
  assert.equal(csp.includes("vitals.vercel-insights.com"), false);
});

test("an explicit https public origin is normalized without a trailing slash", () => {
  assert.deepEqual(validateSiteOrigin("https://furma-tech.example.workers.dev/"), {
    ok: true,
    origin: "https://furma-tech.example.workers.dev",
  });
});

test("the studio domain is used only when the public variable explicitly says so", () => {
  assert.deepEqual(readSiteOrigin({}), { ok: false, reason: "missing" });
  assert.deepEqual(getSiteOrigin({}), null);
  assert.deepEqual(readSiteOrigin({ [SITE_ORIGIN_ENV]: "https://furma.tech" }), {
    ok: true,
    origin: "https://furma.tech",
  });
  assert.equal(getSiteOrigin({ [SITE_ORIGIN_ENV]: "https://furma.tech/" }), "https://furma.tech");
});

test("siteOrigin follows the same strict rule as the deploy gate", () => {
  const original = process.env.NEXT_PUBLIC_SITE_ORIGIN;
  try {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    assert.equal(siteOrigin(), null);
    process.env.NEXT_PUBLIC_SITE_ORIGIN = "http://furma-tech.example.workers.dev";
    assert.equal(siteOrigin(), null);
    process.env.NEXT_PUBLIC_SITE_ORIGIN = "https://127.0.0.1";
    assert.equal(siteOrigin(), null);
    process.env.NEXT_PUBLIC_SITE_ORIGIN = "https://furma-tech.example.workers.dev/";
    assert.equal(siteOrigin(), "https://furma-tech.example.workers.dev");
  } finally {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SITE_ORIGIN = original;
    }
  }
});

test("missing, non-https and loopback public origins are rejected", () => {
  assert.deepEqual(validateSiteOrigin(undefined), { ok: false, reason: "missing" });
  assert.deepEqual(validateSiteOrigin(""), { ok: false, reason: "missing" });
  assert.deepEqual(validateSiteOrigin("http://furma-tech.example.workers.dev"), {
    ok: false,
    reason: "not-https",
  });
  for (const origin of [
    "https://localhost",
    "https://localhost.",
    "https://preview.localhost",
    "https://127.0.0.1",
    "https://127.1",
    "https://[::1]",
    "https://[0:0:0:0:0:0:0:1]",
    "https://[::ffff:127.0.0.1]",
  ]) {
    assert.deepEqual(validateSiteOrigin(origin), { ok: false, reason: "loopback" }, origin);
  }
});

test("invalid input and URLs with origin-external parts are rejected", () => {
  assert.deepEqual(validateSiteOrigin("not a url"), { ok: false, reason: "invalid" });
  for (const origin of [
    "https://user@example.com",
    "https://example.com/path",
    "https://example.com?x=1",
    "https://example.com#fragment",
  ]) {
    assert.deepEqual(validateSiteOrigin(origin), { ok: false, reason: "not-origin" }, origin);
  }
});

test("wrangler gzip sizes parse from binary units", () => {
  assert.equal(
    parseWranglerGzipBytes("Total Upload: 8916.85 KiB / gzip: 1645.88 KiB"),
    Math.round(1645.88 * 1024),
  );
  assert.equal(
    parseWranglerGzipBytes("Total Upload: 4.25 MiB / gzip: 1.5 MiB"),
    Math.round(1.5 * 1024 * 1024),
  );
  assert.equal(parseWranglerGzipBytes("Total Upload: 900 B / gzip: 512 B"), 512);
  assert.equal(parseWranglerGzipBytes("no size here"), null);
});

test("the compressed worker gate holds exactly at 3 MiB and fails above it", () => {
  assert.deepEqual(compressedWorkerSizeCheck(WORKER_FREE_COMPRESSED_LIMIT), {
    ok: true,
    limit: WORKER_FREE_COMPRESSED_LIMIT,
  });
  assert.deepEqual(compressedWorkerSizeCheck(WORKER_FREE_COMPRESSED_LIMIT + 1), {
    ok: false,
    limit: WORKER_FREE_COMPRESSED_LIMIT,
  });
  assert.deepEqual(compressedWorkerSizeCheck(null), {
    ok: false,
    limit: WORKER_FREE_COMPRESSED_LIMIT,
  });
});
