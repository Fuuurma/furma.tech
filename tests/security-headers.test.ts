import { test } from "node:test";
import assert from "node:assert/strict";
import pathToRegexpModule from "next/dist/compiled/path-to-regexp/index.js";
import { NextRequest } from "next/server.js";
import nextConfig from "../next.config.ts";
import { proxy } from "../src/proxy.ts";
import {
  CSP_NONCE_PLACEHOLDER,
  NONCE_HEADER,
  SECURITY_HEADERS,
  SVG_CONTENT_SECURITY_POLICY,
  contentSecurityPolicy,
  generateNonce,
} from "../src/lib/security-headers.ts";

const { pathToRegexp } = pathToRegexpModule;

const byKey = new Map(SECURITY_HEADERS.map((h) => [h.key, h.value]));
const nonCspHeaders = SECURITY_HEADERS.filter((header) => header.key !== "Content-Security-Policy");
const scriptSrc = (policy: string) =>
  policy.split("; ").find((directive) => directive.startsWith("script-src ")) ?? "";

test("every audited header is present", () => {
  for (const key of [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Cross-Origin-Opener-Policy",
    "Cross-Origin-Resource-Policy",
    "X-Permitted-Cross-Domain-Policies",
  ]) {
    assert.ok(byKey.has(key), `missing ${key}`);
  }
});

test("cross-origin isolation and legacy plugin headers are pinned", () => {
  assert.equal(byKey.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(byKey.get("Cross-Origin-Resource-Policy"), "same-site");
  assert.equal(byKey.get("X-Permitted-Cross-Domain-Policies"), "none");
});

test("permissions policy denies device and payment capabilities", () => {
  assert.equal(
    byKey.get("Permissions-Policy"),
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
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

test("production script-src allows only self and the per-request nonce", () => {
  const policy = contentSecurityPolicy(false);
  assert.doesNotMatch(scriptSrc(policy), /unsafe-inline|unsafe-eval/);
  assert.match(scriptSrc(policy), /'self'/);
  assert.match(scriptSrc(policy), new RegExp(`'nonce-${CSP_NONCE_PLACEHOLDER}'`));
  assert.match(policy, /style-src 'self' 'unsafe-inline'/);

  const withNonce = contentSecurityPolicy(false, "request-nonce-123");
  assert.equal(scriptSrc(withNonce), "script-src 'self' 'nonce-request-nonce-123'");
  assert.ok(!withNonce.includes(CSP_NONCE_PLACEHOLDER));
  assert.doesNotMatch(scriptSrc(withNonce), /unsafe-inline|unsafe-eval/);
});

test("development CSP keeps its permissive policy unchanged", () => {
  assert.equal(
    contentSecurityPolicy(true),
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  );
  assert.equal(contentSecurityPolicy(true, "ignored"), contentSecurityPolicy(true));
});

test("generated nonces are fresh and fit the CSP nonce grammar", () => {
  const nonces = new Set(Array.from({ length: 8 }, () => generateNonce()));
  assert.equal(nonces.size, 8);
  for (const nonce of nonces) {
    assert.match(nonce, /^[A-Za-z0-9+/_-]+={0,2}$/);
  }
});

test("proxy sets a fresh nonce CSP per request and forwards the nonce to the app", () => {
  const first = proxy(new NextRequest("http://127.0.0.1:3080/"));
  const second = proxy(new NextRequest("http://127.0.0.1:3080/"));

  const firstPolicy = first.headers.get("Content-Security-Policy") ?? "";
  const secondPolicy = second.headers.get("Content-Security-Policy") ?? "";
  const firstNonce = firstPolicy.match(/'nonce-([^']+)'/)?.[1];
  const secondNonce = secondPolicy.match(/'nonce-([^']+)'/)?.[1];

  assert.ok(firstNonce, "the proxy response must carry a nonce CSP");
  assert.ok(secondNonce);
  assert.notEqual(firstNonce, secondNonce, "each request must get a fresh nonce");
  assert.equal(firstPolicy, contentSecurityPolicy(false, firstNonce));
  assert.equal(scriptSrc(firstPolicy), `script-src 'self' 'nonce-${firstNonce}'`);
  assert.doesNotMatch(scriptSrc(firstPolicy), /unsafe-inline|unsafe-eval/);
  assert.equal(first.headers.get(`x-middleware-request-${NONCE_HEADER}`), firstNonce);
  assert.equal(first.headers.get("x-middleware-request-content-security-policy"), firstPolicy);
});

test("MIME sniffing is off and referrer leakage is bounded", () => {
  assert.equal(byKey.get("X-Content-Type-Options"), "nosniff");
  assert.equal(byKey.get("Referrer-Policy"), "strict-origin-when-cross-origin");
});

test("static config headers keep the pinned non-CSP headers and emit CSP only on public SVG assets", async () => {
  const rules = await nextConfig.headers();
  const globalRule = rules.find((rule) => rule.source === "/(.*)");
  assert.ok(globalRule, "missing global header rule");

  const globalHeaders = new Map(globalRule.headers.map((header) => [header.key, header.value]));
  for (const { key, value } of nonCspHeaders) {
    assert.equal(globalHeaders.get(key), value, `global rule missing security header ${key}`);
  }

  const cspSources = rules
    .filter((rule) => rule.headers.some((header) => header.key === "Content-Security-Policy"))
    .map((rule) => rule.source)
    .sort();
  assert.deepEqual(cspSources, [
    "/:file.:ext(svg)",
    "/peek/:file.:ext(webp|svg)",
    "/peek/labs/:file.:ext(svg)",
  ]);
});

test("showcase media responses carry a bounded one-day cache and all security headers", async () => {
  const rules = await nextConfig.headers();
  const showcase = rules.find((rule) => rule.source === "/showcase/:file.:ext(mp4|jpg)");
  assert.ok(showcase, "missing /showcase media header rule");

  const showcaseHeaders = new Map(showcase.headers.map((header) => [header.key, header.value]));
  assert.equal(showcaseHeaders.get("Cache-Control"), "public, max-age=86400");
  assert.equal(showcaseHeaders.has("Content-Security-Policy"), false);

  for (const { key, value } of nonCspHeaders) {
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

test("peek media responses carry a bounded one-day cache and all security headers", async () => {
  const rules = await nextConfig.headers();
  const expectedSources = ["/peek/:file.:ext(webp|svg)", "/peek/labs/:file.:ext(svg)"];

  for (const source of expectedSources) {
    const rule = rules.find((item) => item.source === source);
    assert.ok(rule, `missing ${source} header rule`);

    const headers = new Map(rule.headers.map((header) => [header.key, header.value]));
    assert.equal(headers.get("Cache-Control"), "public, max-age=86400");
    const cspHeaders = rule.headers.filter((header) => header.key === "Content-Security-Policy");
    assert.equal(cspHeaders.length, 1, `${source} must emit exactly one CSP`);
    assert.equal(cspHeaders[0].value, SVG_CONTENT_SECURITY_POLICY);

    for (const { key, value } of nonCspHeaders) {
      assert.equal(headers.get(key), value, `${source} missing security header ${key}`);
    }
  }
});

test("the peek cache rules cover media files, never non-media paths", async () => {
  const rules = await nextConfig.headers();
  const peekRules = rules.filter((rule) => rule.source.startsWith("/peek"));
  assert.ok(peekRules.length > 0, "missing /peek header rules");

  const matchers = peekRules.map((rule) =>
    pathToRegexp(rule.source, [], {
      delimiter: "/",
      sensitive: false,
      strict: true,
    }),
  );
  const matchesAny = (pathname: string) => matchers.some((match) => match.test(pathname));

  for (const pathname of [
    "/peek",
    "/peek/",
    "/peek/notes",
    "/peek/notes.html",
    "/peek/labs/notes.html",
  ]) {
    assert.equal(matchesAny(pathname), false, `${pathname} must not match /peek cache rules`);
  }

  for (const pathname of [
    "/peek/burned-screen.webp",
    "/peek/qart-plain.svg",
    "/peek/qart-fuji.webp",
    "/peek/labs/anthropic.svg",
  ]) {
    assert.equal(matchesAny(pathname), true, `missing cache rule match for ${pathname}`);
  }
});

test("root-level SVG assets carry the sandboxing CSP and no cache override", async () => {
  assert.equal(SVG_CONTENT_SECURITY_POLICY, "default-src 'none'; sandbox");

  const rules = await nextConfig.headers();
  const rule = rules.find((item) => item.source === "/:file.:ext(svg)");
  assert.ok(rule, "missing root SVG header rule");

  const cspHeaders = rule.headers.filter((header) => header.key === "Content-Security-Policy");
  assert.equal(cspHeaders.length, 1, "the root SVG rule must emit exactly one CSP");
  assert.equal(cspHeaders[0].value, SVG_CONTENT_SECURITY_POLICY);

  const headers = new Map(rule.headers.map((header) => [header.key, header.value]));
  assert.equal(headers.has("Cache-Control"), false);
  for (const { key, value } of nonCspHeaders) {
    assert.equal(headers.get(key), value, `root SVG rule missing security header ${key}`);
  }

  const match = pathToRegexp(rule.source, [], {
    delimiter: "/",
    sensitive: false,
    strict: true,
  });

  for (const pathname of [
    "/favicon.svg",
    "/logo.svg",
    "/logo-clean.svg",
    "/logo-dark.svg",
    "/logo-minimal.svg",
  ]) {
    assert.equal(match.test(pathname), true, `missing SVG header match for ${pathname}`);
  }
  for (const pathname of [
    "/logo",
    "/logo.png",
    "/peek/qart-plain.svg",
    "/peek/labs/openai.svg",
    "/showcase/qart.svg",
  ]) {
    assert.equal(match.test(pathname), false, `${pathname} must not match the root SVG rule`);
  }
});
