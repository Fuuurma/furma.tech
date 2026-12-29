import { registerHooks } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

export interface TestHooksOptions {
  alias?: "ts" | "probe" | "probe-tsx";
  relative?: "dot-only" | "ts" | "probe";
}

const SRC_ALIAS = /^@\//;
const DOT_SPECIFIER = /^\.\//;
const DOTDOT_SPECIFIER = /^\.\.\//;
const HAS_FILE_EXTENSION = /\.[a-zA-Z]+$/;
const MODULE_FILE = /\.(?:ts|js|mjs|cjs|json)$/;
const JSX_FILE = /\.(?:tsx|jsx)$/;
const ASSET_FILE = /\.(?:css|svg|png|jpg|ico)$/;
const SOURCE_TS_FILE = /\.ts$/;
const SOURCE_TSX_FILE = /\.tsx$/;

export function registerTestHooks(options: TestHooksOptions = {}): void {
  const { alias, relative: relativeMode } = options;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (alias === "ts" && SRC_ALIAS.test(specifier)) {
        return {
          url: new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
          shortCircuit: true,
        };
      }
      if (alias === "probe" && SRC_ALIAS.test(specifier)) {
        const target = specifier.slice(2);
        const base = new URL(`../src/${target}`, import.meta.url);
        if (!MODULE_FILE.test(target) && !JSX_FILE.test(target)) {
          try {
            return nextResolve(`${base.href}.ts`, context);
          } catch {
            return nextResolve(base.href, context);
          }
        }
        return nextResolve(base.href, context);
      }
      if (alias === "probe-tsx" && SRC_ALIAS.test(specifier)) {
        const target = specifier.slice(2);
        const base = new URL(`../src/${target}`, import.meta.url);
        const href = base.href;
        if (/\.[a-zA-Z]+$/.test(href)) {
          return { url: href, shortCircuit: true };
        }
        const ts = `${href}.ts`;
        return {
          url: existsSync(fileURLToPath(ts)) ? ts : `${href}.tsx`,
          shortCircuit: true,
        };
      }
      if (
        relativeMode === "dot-only" &&
        DOT_SPECIFIER.test(specifier) &&
        !HAS_FILE_EXTENSION.test(specifier)
      ) {
        return {
          url: new URL(`${specifier}.ts`, context.parentURL).href,
          shortCircuit: true,
        };
      }
      if (
        relativeMode === "ts" &&
        (DOT_SPECIFIER.test(specifier) || DOTDOT_SPECIFIER.test(specifier)) &&
        context.parentURL !== undefined &&
        !HAS_FILE_EXTENSION.test(specifier)
      ) {
        return {
          url: new URL(`${specifier}.ts`, context.parentURL).href,
          shortCircuit: true,
        };
      }
      if (
        relativeMode === "probe" &&
        (DOT_SPECIFIER.test(specifier) || DOTDOT_SPECIFIER.test(specifier)) &&
        !MODULE_FILE.test(specifier) &&
        !ASSET_FILE.test(specifier)
      ) {
        try {
          return nextResolve(`${specifier}.ts`, context);
        } catch {
          return nextResolve(specifier, context);
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

export function collectSources(): [string, string][] {
  const sources: [string, string][] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (SOURCE_TS_FILE.test(entry.name) || SOURCE_TSX_FILE.test(entry.name)) {
        sources.push([relative(SRC_DIR, path), readFileSync(path, "utf8")]);
      }
    }
  };
  walk(SRC_DIR);
  return sources;
}

let cachedSources: [string, string][] | undefined;

export function srcFiles(): [string, string][] {
  cachedSources ??= collectSources();
  return cachedSources;
}

export function readSource(path: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../${path}`, import.meta.url)),
    "utf8",
  );
}
