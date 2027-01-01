import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");
const MASKED = SOURCE.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));

const THEME_FLOOR = 60;
const INVERSE_FLOOR = 55;
const INVERSE_TOKENS = new Set([
  "--background",
  "--plate-ink",
  "--plate-sunset-paper",
  "--plate-sunset-ink",
  "--plate-sunset-dim",
  "--surface-dark",
  "--surface-dark-foreground",
]);
const AUDITED = [
  ".plastic-index__detail",
  ".plastic-ink-product__name",
  ".plastic-onward",
  ".plastic-letter__input::placeholder",
  ".plastic-letter__hint",
  ".plastic-letter__receipt",
  ".plastic-letter__label",
  ".plastic-letter__lede",
  ".plastic-entry-kind",
  ".plastic-reel__portfolio",
  ".plastic-reel__project-meta",
  ".studio-chrome__views-label",
  ".studio-chrome__view-link",
  ".studio-chrome__action",
  ".studio-chrome__theme",
  ".studio-chrome__theme > button",
  ".plastic-label",
  ".plastic-mail__copy",
  ".plastic-field-error",
  ".portfolio-list-page__index",
  ".portfolio-list-page__tags",
  ".portfolio-list-page__status",
  ".portfolio-list-page__description",
  ".portfolio-list-page__cta",
  ".portfolio-page__section.bg-foreground .plastic-label",
  ".plastic-on-dark .plastic-label--inverse",
  ".plastic-on-dark .plastic-label--inverse-dim",
  ".plastic-on-dark .plastic-label--inverse-faint",
  ".studio-plate__dim",
];

const LINE_STARTS = [0];
for (let i = 0; i < MASKED.length; i++) {
  if (MASKED[i] === "\n") LINE_STARTS.push(i + 1);
}

function lineOf(offset: number): number {
  let lo = 0;
  let hi = LINE_STARTS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (LINE_STARTS[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

interface Decl {
  prop: string;
  value: string;
  offset: number;
}

interface Rule {
  selector: string;
  decls: Decl[];
  line: number;
}

function pushDecl(
  top: { decls: Decl[] },
  defs: Map<string, string>,
  text: string,
  offset: number,
): void {
  const trimmed = text.trim();
  if (!trimmed) return;
  const colon = trimmed.indexOf(":");
  if (colon < 0) return;
  const prop = trimmed.slice(0, colon).trim().toLowerCase();
  const value = trimmed.slice(colon + 1).trim();
  top.decls.push({ prop, value, offset });
  if (prop.startsWith("--")) defs.set(prop, value);
}

function parse(css: string): { rules: Rule[]; defs: Map<string, string> } {
  const rules: Rule[] = [];
  const defs = new Map<string, string>();
  const stack: { prelude: string; decls: Decl[]; line: number }[] = [];
  let buf = "";
  let segStart = 0;
  let i = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '"' || c === "'") {
      const quote = c;
      buf += c;
      i++;
      while (i < css.length) {
        if (css[i] === "\\") {
          buf += css[i] + (i + 1 < css.length ? css[i + 1] : "");
          i += 2;
          continue;
        }
        buf += css[i];
        if (css[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (c === "{") {
      stack.push({ prelude: buf.trim(), decls: [], line: lineOf(i) });
      buf = "";
      segStart = i + 1;
      i++;
      continue;
    }
    if (c === ";") {
      const top = stack[stack.length - 1];
      if (top) pushDecl(top, defs, buf, segStart);
      buf = "";
      segStart = i + 1;
      i++;
      continue;
    }
    if (c === "}") {
      const top = stack.pop();
      if (top) {
        pushDecl(top, defs, buf, segStart);
        if (top.prelude && !top.prelude.startsWith("@")) {
          rules.push({ selector: top.prelude, decls: top.decls, line: top.line });
        }
      }
      buf = "";
      segStart = i + 1;
      i++;
      continue;
    }
    buf += c;
    i++;
  }
  return { rules, defs };
}

function resolveVar(
  value: string,
  defs: Map<string, string>,
  depth = 0,
): string | null {
  const m = value.trim().match(/^var\(\s*(--[\w-]+)\s*\)$/);
  if (!m) return value.trim();
  if (depth >= 4) return null;
  const def = defs.get(m[1]);
  return def === undefined ? null : resolveVar(def, defs, depth + 1);
}

function splitSelectors(selector: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of selector) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

const MIX =
  /color-mix\(\s*in\s+[\w-]+\s*,\s*var\(\s*(--[\w-]+)\s*\)\s*,\s*transparent\s+(\d+(?:\.\d+)?)\s*%\s*\)/;

function audit(): { failures: string[]; seen: Set<string> } {
  const { rules, defs } = parse(MASKED);
  const failures: string[] = [];
  const seen = new Set<string>();
  for (const rule of rules) {
    const parts = splitSelectors(rule.selector);
    for (const decl of rule.decls) {
      if (decl.prop !== "color") continue;
      const resolved = resolveVar(decl.value, defs);
      if (resolved === null) continue;
      const m = resolved.match(MIX);
      if (!m) continue;
      const token = m[1];
      const opacity = 100 - Number(m[2]);
      const floor = INVERSE_TOKENS.has(token) ? INVERSE_FLOOR : THEME_FLOOR;
      for (const part of parts) seen.add(part);
      if (opacity < floor) {
        failures.push(
          `${parts.join(", ")} — ${token} at ${opacity}% opaque, ` +
            `floor is ${floor}% (globals.css:${lineOf(decl.offset)})`,
        );
      }
    }
  }
  return { failures, seen };
}

const AA_FLOOR = 4.5;

type Rgb = [number, number, number];

function encodeChannel(channel: number): number {
  const c = Math.max(0, channel);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

function oklchToSrgb(value: string): Rgb | null {
  const m = value
    .trim()
    .match(
      /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg|rad|grad|turn)?\s*\)$/,
    );
  if (!m) return null;
  const lightness = Number(m[1]) / (m[2] === "%" ? 100 : 1);
  const chroma = Number(m[3]);
  const hue = (Number(m[4]) * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const lPrimed = lightness + 0.3963377774 * a + 0.2158037573 * b;
  const mPrimed = lightness - 0.1055613458 * a - 0.0638541728 * b;
  const sPrimed = lightness - 0.0894841775 * a - 1.2914855480 * b;
  const l = lPrimed ** 3;
  const mid = mPrimed ** 3;
  const s = sPrimed ** 3;
  const linear: Rgb = [
    4.0767416621 * l - 3.3077115913 * mid + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mid - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mid + 1.7076147010 * s,
  ];
  return [
    Math.min(1, encodeChannel(linear[0])),
    Math.min(1, encodeChannel(linear[1])),
    Math.min(1, encodeChannel(linear[2])),
  ];
}

function luminance([r, g, b]: Rgb): number {
  const linear = (c: number): number =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

interface ThemePair {
  name: string;
  ink: Rgb;
  paper: Rgb;
}

function themePairs(): ThemePair[] {
  const { rules } = parse(MASKED);
  const bySelector = new Map<string, Map<string, string>>();
  for (const rule of rules) {
    for (const part of splitSelectors(rule.selector)) {
      if (part !== ":root" && part !== ".dark") continue;
      let defs = bySelector.get(part);
      if (!defs) {
        defs = new Map<string, string>();
        bySelector.set(part, defs);
      }
      for (const decl of rule.decls) {
        if (decl.prop.startsWith("--")) defs.set(decl.prop, decl.value);
      }
    }
  }
  const pairs: ThemePair[] = [];
  for (const [name, defs] of bySelector) {
    const inkValue = defs.get("--foreground");
    const paperValue = defs.get("--background");
    if (!inkValue || !paperValue) continue;
    const ink = oklchToSrgb(inkValue);
    const paper = oklchToSrgb(paperValue);
    if (ink && paper) pairs.push({ name, ink, paper });
  }
  return pairs;
}

function labelAlpha(): number | null {
  const { rules, defs } = parse(MASKED);
  for (const rule of rules) {
    if (!splitSelectors(rule.selector).includes(".plastic-label")) continue;
    for (const decl of rule.decls) {
      if (decl.prop !== "color") continue;
      const resolved = resolveVar(decl.value, defs);
      if (resolved === null) continue;
      const m = resolved.match(MIX);
      if (m && m[1] === "--foreground") return (100 - Number(m[2])) / 100;
    }
  }
  return null;
}

function contrastAt(theme: ThemePair, alpha: number): number {
  const blended: Rgb = [
    alpha * theme.ink[0] + (1 - alpha) * theme.paper[0],
    alpha * theme.ink[1] + (1 - alpha) * theme.paper[1],
    alpha * theme.ink[2] + (1 - alpha) * theme.paper[2],
  ];
  const inkLum = luminance(blended);
  const paperLum = luminance(theme.paper);
  const hi = Math.max(inkLum, paperLum);
  const lo = Math.min(inkLum, paperLum);
  return (hi + 0.05) / (lo + 0.05);
}

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

interface DimmedLabel {
  file: string;
  line: number;
  opacity: number;
}

function opacityOf(token: string): number | null {
  if (token.includes(":")) return null;
  const bare = token.replace(/!$/, "");
  const scale = bare.match(/^opacity-(\d+(?:\.\d+)?)$/);
  if (scale) return Number(scale[1]) / 100;
  const arbitrary = bare.match(/^opacity-\[(\d+(?:\.\d+)?)%?\]$/);
  if (arbitrary) {
    const v = Number(arbitrary[1]);
    return v > 1 ? v / 100 : v;
  }
  return null;
}

function scanLabels(): { dimmed: DimmedLabel[]; labelCount: number } {
  const dimmed: DimmedLabel[] = [];
  let labelCount = 0;
  for (const file of sourceFiles(join(ROOT, "src"))) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/"([^"\n]*)"|`([^`]*)`/g)) {
      const literal = match[1] ?? match[2] ?? "";
      const tokens = literal.split(/\s+/).filter(Boolean);
      const isLabel = tokens.some(
        (t) => t === "plastic-label" || t.endsWith(":plastic-label"),
      );
      if (!isLabel) continue;
      labelCount++;
      for (const token of tokens) {
        const opacity = opacityOf(token);
        if (opacity === null) continue;
        const line = text.slice(0, match.index).split("\n").length;
        dimmed.push({
          file: file.slice(ROOT.length + 1),
          line,
          opacity,
        });
      }
    }
  }
  return { dimmed, labelCount };
}

test("v1 chrome text colour clears the theme contrast floor", () => {
  const { failures } = audit();
  assert.deepEqual(
    failures,
    [],
    "text colour below the floor:\n  " + failures.join("\n  "),
  );
});

test("the audit reaches every named chrome text selector", () => {
  const { seen } = audit();
  const missing = AUDITED.filter((s) => !seen.has(s));
  assert.deepEqual(
    missing,
    [],
    "selectors whose colour the audit never resolved to a color-mix: " +
      missing.join(", "),
  );
});

test("plastic-label colour clears 4.5:1 in both themes", () => {
  const alpha = labelAlpha();
  assert.ok(alpha !== null, "could not resolve the .plastic-label colour");
  const baseAlpha: number = alpha ?? 0;
  const pairs = themePairs();
  assert.ok(
    pairs.some((p) => p.name === ":root") && pairs.some((p) => p.name === ".dark"),
    "expected foreground/background pairs for :root and .dark",
  );
  const failures = pairs
    .filter((p) => contrastAt(p, baseAlpha) < AA_FLOOR)
    .map(
      (p) =>
        `.plastic-label is ${contrastAt(p, baseAlpha).toFixed(2)}:1 in ${p.name} (floor ${AA_FLOOR}:1)`,
    );
  assert.deepEqual(failures, [], failures.join("\n"));
});

test("a plastic-label dimmed by opacity clears 4.5:1 in both themes", () => {
  const alpha = labelAlpha();
  assert.ok(alpha !== null, "could not resolve the .plastic-label colour");
  const baseAlpha: number = alpha ?? 0;
  const pairs = themePairs();
  assert.ok(
    pairs.some((p) => p.name === ":root") && pairs.some((p) => p.name === ".dark"),
    "expected foreground/background pairs for :root and .dark",
  );
  const { dimmed, labelCount } = scanLabels();
  assert.ok(labelCount > 0, "the opacity scan never found a plastic-label");
  const failures: string[] = [];
  for (const use of dimmed) {
    const effective = baseAlpha * use.opacity;
    for (const pair of pairs) {
      const ratio = contrastAt(pair, effective);
      if (ratio < AA_FLOOR) {
        failures.push(
          `${use.file}:${use.line} — plastic-label at ${Math.round(effective * 100)}% effective opacity is ${ratio.toFixed(2)}:1 in ${pair.name} (floor ${AA_FLOOR}:1)`,
        );
      }
    }
  }
  assert.deepEqual(failures, [], failures.join("\n"));
});
