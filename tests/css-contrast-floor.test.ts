import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  ".plastic-float-card",
  ".plastic-float-no",
  ".plastic-float-name",
  ".plastic-float-meta",
  ".plastic-letter__input::placeholder",
  ".plastic-letter__hint",
  ".plastic-letter__elsewhere",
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
