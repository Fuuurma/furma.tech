/**
 * Security-header contracts (FT-DEEP-05).
 *
 * Zero-dependency (node:test). Pins the response-header policy that
 * next.config.ts serves on every route: the headers exist, carry the values
 * the audit requires, and the CSP actually forbids the dangerous defaults it
 * claims to forbid.
 *
 * Run: `node --test tests/`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import pathToRegexpModule from "next/dist/compiled/path-to-regexp/index.js";
import nextConfig from "../next.config.ts";
import { SECURITY_HEADERS, contentSecurityPolicy } from "../src/lib/security-headers.ts";

const { pathToRegexp } = pathToRegexpModule;

const byKey = new Map(SECURITY_HEADERS.map((h) => [h.key, h.value]));

test("every audited header is present", () => {
  for (const key of [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
  ]) {
    assert.ok(byKey.has(key), `missing ${key}`);
  }
});

test("HSTS covers subdomains for at least one year", () => {
  const value = byKey.get("Strict-Transport-Security") ?? "";
  assert.match(value, /max-age=(\d+)/);
  assert.ok(Number(value.match(/max-age=(\d+)/)?.[1]) >= 31_536_000);
  assert.match(value, /includeSubDomains/);
});

test("framing is denied in both modern and legacy headers", () => {
  assert.equal(byKey.get("X-Frame-Options"), "DENY");
  assert.match(byKey.get("Content-Security-Policy") ?? "", /frame-ancestors 'none'/);
});

test("the CSP forbids the escalation paths the audit targets", () => {
  const csp = byKey.get("Content-Security-Policy") ?? "";
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /form-action 'self'/);
});

test("eval is allowed only by the development server", () => {
  assert.match(contentSecurityPolicy(true), /'unsafe-eval'/);
  assert.doesNotMatch(contentSecurityPolicy(false), /unsafe-eval/);
  assert.doesNotMatch(byKey.get("Content-Security-Policy") ?? "", /unsafe-eval/);
});

test("MIME sniffing is off and referrer leakage is bounded", () => {
  assert.equal(byKey.get("X-Content-Type-Options"), "nosniff");
  assert.equal(byKey.get("Referrer-Policy"), "strict-origin-when-cross-origin");
});

test("showcase media responses carry a bounded one-day cache and all security headers", async () => {
  const rules = await nextConfig.headers();
  const showcase = rules.find((rule) => rule.source === "/showcase/:file.:ext(mp4|jpg)");
  assert.ok(showcase, "missing /showcase media header rule");

  const showcaseHeaders = new Map(showcase.headers.map((header) => [header.key, header.value]));
  assert.equal(showcaseHeaders.get("Cache-Control"), "public, max-age=86400");

  for (const { key, value } of SECURITY_HEADERS) {
    assert.equal(
      showcaseHeaders.get(key),
      value,
      `showcase media missing security header ${key}`,
    );
  }
});

test("the showcase cache rule covers media files, never the /showcase page", async () => {
  const rules = await nextConfig.headers();
  const showcase = rules.find((rule) => rule.source.startsWith("/showcase"));
  assert.ok(showcase, "missing /showcase header rule");

  const match = pathToRegexp(showcase.source, [], {
    delimiter: "/",
    sensitive: false,
    strict: true,
  });

  assert.equal(match.test("/showcase"), false, "the /showcase page must keep its default cache header");
  assert.equal(match.test("/showcase/"), false);
  assert.equal(match.test("/showcase/notes"), false);
  assert.equal(match.test("/showcase/notes.html"), false);

  for (const slug of ["tictactoe", "qart", "puta-renfe"]) {
    assert.equal(match.test(`/showcase/${slug}.mp4`), true, `missing cache for ${slug}.mp4`);
    assert.equal(match.test(`/showcase/${slug}.jpg`), true, `missing cache for ${slug}.jpg`);
  }
});
