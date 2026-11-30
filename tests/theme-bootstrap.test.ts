/**
 * Pre-paint theme bootstrap contract.
 *
 * Zero-dependency (node:test). A reader who picked the dark theme used to
 * watch the page paint light and then flip: ThemeProvider only wrote the
 * light/dark class in a passive effect after hydration. The fix is the
 * documented inline bootstrap — a synchronous <script> in <head> that reads
 * the stored theme before first paint — plus a useLayoutEffect in the
 * provider so development Strict Mode remounts cannot leave <html> bare.
 *
 * These tests pin the contract by reading the owned sources: the bootstrap
 * exists inside <head> ahead of the app chrome, reads exactly the
 * `furma-theme` key, accepts exactly "light" or "dark", falls back to
 * light, never evals or rewrites markup, and ThemeProvider still owns the
 * theme after hydration without fighting the pre-applied class.
 *
 * Run: `node --test tests/theme-bootstrap.test.ts`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LAYOUT = readFileSync(join(ROOT, "src/app/layout.tsx"), "utf8");
const PROVIDER = readFileSync(
  join(ROOT, "src/components/ThemeProvider.tsx"),
  "utf8",
);
const HEADERS = readFileSync(join(ROOT, "src/lib/security-headers.ts"), "utf8");

/** The JS source the layout's <head> script executes before first paint. */
function bootstrapScript(): string {
  const head = LAYOUT.match(/<head>([\s\S]*?)<\/head>/);
  assert.ok(head, "layout.tsx must render a <head> element");
  const htmlExpr = head[1].match(
    /dangerouslySetInnerHTML=\{\{\s*__html:\s*([^,}]+)/,
  );
  assert.ok(htmlExpr, "the bootstrap must be inlined via dangerouslySetInnerHTML");
  const expr = htmlExpr[1].trim();
  const inline = expr.match(/^`([^`]*)`$/);
  if (inline) return inline[1];
  const decl = LAYOUT.match(new RegExp(`const\\s+${expr}\\s*=\\s*\`([^\`]*)\``));
  assert.ok(decl, `cannot resolve the bootstrap source behind ${expr}`);
  return decl[1];
}

test("the bootstrap script sits in <head>, ahead of the app chrome", () => {
  const headIdx = LAYOUT.indexOf("<head>");
  const bodyIdx = LAYOUT.indexOf("<body");
  const chromeIdx = Math.min(
    LAYOUT.indexOf("<ThemeProvider"),
    LAYOUT.indexOf("<LayoutChrome"),
  );
  assert.ok(headIdx !== -1, "layout must render <head>");
  assert.ok(bodyIdx > headIdx, "<body> must follow <head>");
  assert.ok(chromeIdx > headIdx, "the app chrome must come after <head>");

  const head = LAYOUT.slice(headIdx, LAYOUT.indexOf("</head>"));
  const scriptTag = head.match(/<script\b[^>]*>/);
  assert.ok(scriptTag, "<head> must contain the bootstrap <script>");
  assert.ok(
    !/\b(src|async|defer)\b|type\s*=\s*["']module["']/.test(scriptTag[0]),
    "the bootstrap must be a synchronous inline script",
  );
});

test("the bootstrap reads only the furma-theme key", () => {
  const bootstrap = bootstrapScript();
  assert.match(bootstrap, /localStorage\.getItem\("furma-theme"\)/);
  assert.equal(
    bootstrap.match(/getItem\(/g)?.length,
    1,
    "the bootstrap must read exactly one storage key",
  );
  assert.ok(
    !/setItem|removeItem|localStorage\.clear/.test(bootstrap),
    "the bootstrap must not write to storage",
  );
});

test("the bootstrap accepts exactly light or dark and defaults to light", () => {
  const bootstrap = bootstrapScript();
  assert.match(bootstrap, /===\s*"light"/, "stored light must be accepted");
  assert.match(bootstrap, /===\s*"dark"/, "stored dark must be accepted");
  assert.match(
    bootstrap,
    /=\s*"light"/,
    "the fallback theme must be light",
  );
  const literals = [...bootstrap.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(
    [...new Set(literals)].sort(),
    ["dark", "furma-theme", "light"],
    "the bootstrap may only name the storage key and the two theme classes",
  );
});

test("the bootstrap survives storage failure and writes only the theme class", () => {
  const bootstrap = bootstrapScript();
  assert.match(bootstrap, /try\s*\{/, "storage reads must be guarded");
  assert.match(bootstrap, /catch\s*\(/, "storage failures must be caught");
  assert.match(bootstrap, /document\.documentElement/);
  assert.match(bootstrap, /classList\.(add|remove|toggle)/);
  for (const banned of [
    "eval(",
    "new Function",
    "document.write",
    "innerHTML",
    "outerHTML",
    "insertAdjacentHTML",
    "prefers-color-scheme",
    "matchMedia",
  ]) {
    assert.ok(!bootstrap.includes(banned), `bootstrap must not use ${banned}`);
  }
});

test("the CSP still permits the inline bootstrap without loosening", () => {
  assert.match(HEADERS, /script-src 'self' 'unsafe-inline'/);
  assert.ok(!HEADERS.includes("unsafe-eval"), "CSP must not gain unsafe-eval");
});

test("ThemeProvider applies the theme class before paint", () => {
  assert.match(PROVIDER, /useLayoutEffect/, "the class write must be a layout effect");
  const effect = PROVIDER.match(
    /useLayoutEffect\(\(\)\s*=>\s*\{([\s\S]*?)\},\s*\[[^\]]*\]\)/,
  );
  assert.ok(effect, "useLayoutEffect must write the theme class");
  assert.match(effect[1], /classList\.add\(theme\)/);
  assert.match(effect[1], /document\.documentElement/);
});

test("ThemeProvider stays the source of truth and keeps the bootstrap contract", () => {
  assert.match(PROVIDER, /useSyncExternalStore/, "storage must still drive the theme");
  assert.match(PROVIDER, /storageKey = 'furma-theme'/);
  assert.match(PROVIDER, /stored === 'light' \|\| stored === 'dark'/);
  assert.match(PROVIDER, /classList\.remove\('light', 'dark'\)/);
  assert.match(PROVIDER, /classList\.add\(theme\)/);
});

test("the html element keeps hydration-warning suppression", () => {
  const htmlTag = LAYOUT.match(/<html\s[^>]*>/);
  assert.ok(htmlTag, "layout must render <html>");
  assert.ok(
    htmlTag[0].includes("suppressHydrationWarning"),
    "suppressHydrationWarning must stay on <html>",
  );
});
