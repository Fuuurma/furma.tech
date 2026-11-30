import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const layout = read("src/app/layout.tsx");
const provider = read("src/components/ThemeProvider.tsx");
const headers = read("src/lib/security-headers.ts");

function bootstrapSource(): string {
  const match =
    layout.match(/THEME_BOOTSTRAP\s*=\s*`([^`]*)`/) ??
    layout.match(/THEME_BOOTSTRAP\s*=\s*"((?:[^"\\]|\\.)*)"/) ??
    layout.match(/THEME_BOOTSTRAP\s*=\s*'((?:[^'\\]|\\.)*)'/);
  assert.ok(match, "src/app/layout.tsx must define THEME_BOOTSTRAP");
  return match[1];
}

test("the bootstrap is inlined in <head> before the body and app chrome", () => {
  const scriptAt = layout.indexOf("__html: THEME_BOOTSTRAP");
  assert.notEqual(
    scriptAt,
    -1,
    "the root layout must render THEME_BOOTSTRAP through dangerouslySetInnerHTML",
  );
  const headAt = layout.indexOf("<head>");
  const bodyAt = layout.indexOf("<body");
  assert.notEqual(headAt, -1, "the root layout must render a <head> element");
  assert.ok(headAt < bodyAt, "the <head> element must precede <body>");
  assert.ok(
    headAt < scriptAt && scriptAt < bodyAt,
    "the bootstrap script must sit inside <head>, before <body>",
  );
  for (const chrome of ["<ThemeProvider", "<LayoutChrome", "skip-link"]) {
    const pos = layout.indexOf(chrome);
    assert.ok(
      pos === -1 || scriptAt < pos,
      `the bootstrap must be placed before ${chrome} so it runs before first paint`,
    );
  }
});

test("the bootstrap reads only the furma-theme key", () => {
  const src = bootstrapSource();
  assert.match(
    src,
    /localStorage\.getItem\(\s*["']furma-theme["']\s*\)/,
    'the bootstrap must read localStorage.getItem("furma-theme")',
  );
  assert.equal(
    (src.match(/getItem\(/g) ?? []).length,
    1,
    "the bootstrap must read exactly one storage key",
  );
  assert.ok(
    !/getItem\(\s*["'](?!furma-theme["'])/.test(src),
    "the bootstrap must not read any other storage key",
  );
  assert.ok(
    !/localStorage\.(setItem|removeItem|clear)\(/.test(src),
    "the bootstrap must not write to storage",
  );
});

test("the bootstrap accepts exactly light or dark and defaults to light", () => {
  const src = bootstrapSource();
  assert.match(
    src,
    /\w+\s*===\s*["']light["']\s*\|\|\s*\w+\s*===\s*["']dark["']/,
    "the stored value must be accepted only when it is exactly light or dark",
  );
  assert.match(
    src,
    /(?:var|let|const)?\s*\w+\s*=\s*["']light["']/,
    "light must remain the fallback theme",
  );
  assert.match(
    src,
    /classList\.add\(\s*\w+\s*\)/,
    "the bootstrap must write the resolved theme through classList.add",
  );
  assert.ok(
    !/classList\.(remove|toggle|replace)\(/.test(src),
    "the bootstrap must only add the resolved theme class",
  );
  assert.ok(
    !/setAttribute\(/.test(src),
    "the bootstrap must not rewrite attributes wholesale",
  );
});

test("the bootstrap survives missing or throwing storage", () => {
  const src = bootstrapSource();
  assert.match(src, /try\s*\{/, "storage reads must be wrapped in try/catch");
  assert.match(src, /catch\s*\(/, "storage exceptions must be caught");
});

test("the bootstrap uses no eval and rewrites no markup", () => {
  const src = bootstrapSource();
  assert.ok(!/\beval\s*\(/.test(src), "the bootstrap must not use eval");
  assert.ok(!/new\s+Function/.test(src), "the bootstrap must not use new Function");
  assert.ok(
    !/setAttribute\(\s*["']class["']/.test(src),
    "the bootstrap must not rewrite the whole class attribute",
  );
  assert.ok(
    !/document\.write|innerHTML\s*=/.test(src),
    "the bootstrap must not rewrite markup",
  );
  assert.ok(
    !/matchMedia|prefers-color-scheme/.test(src),
    "the bootstrap must not add system-preference behaviour",
  );
});

test("the CSP already permits the inline bootstrap and is not loosened", () => {
  const scriptSrc = headers.match(/"(script-src[^"]*)"/)?.[1];
  assert.ok(scriptSrc, "security-headers.ts must define a script-src directive");
  assert.match(scriptSrc, /'self'/);
  assert.match(scriptSrc, /'unsafe-inline'/);
  assert.ok(!scriptSrc.includes("*"), "script-src must not gain a wildcard");
});

test("ThemeProvider applies the theme class before paint", () => {
  assert.match(
    provider,
    /useLayoutEffect\(\s*\(\)\s*=>\s*\{[\s\S]*?classList/,
    "the theme class must be applied in useLayoutEffect, not a passive effect",
  );
  assert.ok(
    !/useEffect\(\s*\(\)\s*=>\s*\{[\s\S]*?classList\.(add|remove|toggle)/.test(provider),
    "no passive effect may mutate the theme class",
  );
});

test("the pre-paint effect re-resolves the theme from storage at effect time", () => {
  const effect = provider.match(
    /useLayoutEffect\(\s*\(\)\s*=>\s*\{([\s\S]*?)\}\s*\)/,
  );
  assert.ok(effect, "ThemeProvider must write the theme class inside useLayoutEffect");
  const body = effect[1];
  assert.match(
    body,
    /getSnapshot\(\)|localStorage\.getItem/,
    "the effect must re-resolve the stored theme when it runs, not reuse the hydrated snapshot",
  );
  assert.match(
    body,
    /classList\.toggle\(\s*["']light["']\s*,/,
    "the effect must toggle the light class against the resolved theme",
  );
  assert.match(
    body,
    /classList\.toggle\(\s*["']dark["']\s*,/,
    "the effect must toggle the dark class against the resolved theme",
  );
  assert.ok(
    !/classList\.toggle\(\s*["']light["']\s*,\s*theme\s*===/.test(body) &&
      !/classList\.toggle\(\s*["']dark["']\s*,\s*theme\s*===/.test(body) &&
      !/classList\.add\(\s*theme\s*\)/.test(body),
    "the effect must not write the class from the hydrated theme value",
  );
});

test("no code path strips both theme classes or adds the raw snapshot", () => {
  assert.ok(
    !/classList\.remove\(\s*["']light["']\s*,\s*["']dark["']\s*\)/.test(provider) &&
      !/classList\.remove\(\s*["']dark["']\s*,\s*["']light["']\s*\)/.test(provider),
    "the provider must not remove both theme classes at once",
  );
  assert.ok(
    !/classList\.add\(\s*theme\s*\)/.test(provider),
    "the provider must not add the raw theme snapshot",
  );
});

test("ThemeProvider still owns the furma-theme contract after hydration", () => {
  assert.match(provider, /useSyncExternalStore/, "the provider must keep useSyncExternalStore");
  assert.match(provider, /["']furma-theme["']/, "the provider must keep the furma-theme key");
  assert.match(
    provider,
    /stored === 'light' \|\| stored === 'dark'/,
    "the provider must keep accepting exactly light or dark",
  );
});

test("the root element keeps its hydration-warning suppression", () => {
  assert.match(
    layout,
    /<html[^>]*suppressHydrationWarning/,
    "suppressHydrationWarning must stay on <html> for the pre-paint class write",
  );
});
