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
    layout.match(/THEME_BOOTSTRAP\s*=\s*"([^"]*)"/) ??
    layout.match(/THEME_BOOTSTRAP\s*=\s*'([^']*)'/);
  assert.ok(match, "src/app/layout.tsx must define THEME_BOOTSTRAP");
  return match[1];
}

test("the theme bootstrap is inlined before the app chrome", () => {
  const at = layout.indexOf("__html: THEME_BOOTSTRAP");
  assert.notEqual(
    at,
    -1,
    "the root layout must render THEME_BOOTSTRAP through dangerouslySetInnerHTML",
  );
  for (const chrome of ["<body", "<ThemeProvider", "<LayoutChrome", "skip-link"]) {
    const pos = layout.indexOf(chrome);
    assert.ok(
      pos === -1 || at < pos,
      `the bootstrap must be placed before ${chrome} so it runs before first paint`,
    );
  }
});

test("the bootstrap reads only the furma-theme key", () => {
  const src = bootstrapSource();
  assert.match(
    src,
    /localStorage\.getItem\(\s*["']furma-theme["']\s*\)/,
    "the bootstrap must read localStorage.getItem(\"furma-theme\")",
  );
  const reads = src.match(/getItem\(/g) ?? [];
  assert.equal(reads.length, 1, "the bootstrap must read exactly one storage key");
  assert.ok(
    !/getItem\(\s*["'](?!furma-theme)/.test(src),
    "the bootstrap must not read any other storage key",
  );
});

test("the bootstrap accepts exactly light or dark and defaults to light", () => {
  const src = bootstrapSource();
  assert.match(
    src,
    /\w+\s*===\s*["']light["']\s*\|\|\s*\w+\s*===\s*["']dark["']|["']dark["']\s*===\s*\w+\s*\|\|\s*["']light["']\s*===\s*\w+/,
    "the stored value must be accepted only when it is exactly light or dark",
  );
  assert.match(
    src,
    /["']light["']/,
    "light must remain the fallback theme",
  );
  assert.match(
    src,
    /classList\.add\(\s*\w+\s*\)/,
    "the bootstrap must write the resolved theme through classList.add",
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
  assert.ok(!/document\.write|innerHTML\s*=/.test(src), "the bootstrap must not rewrite markup");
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

test("ThemeProvider preserves a valid pre-applied theme class", () => {
  assert.match(
    provider,
    /classList\.toggle\(\s*["'](?:light|dark)["']\s*,/,
    "the provider must toggle each theme class against the resolved theme",
  );
  assert.ok(
    !/classList\.remove\(\s*["']light["']\s*,\s*["']dark["']\s*\)/.test(provider),
    "the provider must not strip a valid pre-applied class",
  );
});

test("ThemeProvider still owns the furma-theme contract after hydration", () => {
  assert.match(provider, /["']furma-theme["']/, "the provider must keep the furma-theme key");
  assert.match(
    provider,
    /stored === 'light' \|\| stored === 'dark'/,
    "the provider must keep accepting exactly light or dark",
  );
});
