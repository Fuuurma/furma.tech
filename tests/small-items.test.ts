/**
 * Small verified items (FT-DEEP-09).
 *
 * Zero-dependency (node:test). Pins the four mechanical fixes:
 * AnimatedNumber deleted with framer-motion confined to /v2, .gitignore free
 * of merge-conflict markers, /contact redirecting to /#contact, and robots.ts
 * not allowing a nonexistent /og/ route.
 *
 * Run: `node --test tests/`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const FRAMER_MOTION_IMPORT =
  /(?:\bfrom|\bimport)\s*\(?\s*["']framer-motion["']/;
const MOTION_DIRS = ["app/v2/", "components/v2/", "components/peek/"];

test("AnimatedNumber is deleted and framer-motion stays off the home", () => {
  assert.ok(
    !existsSync("src/components/motion/AnimatedNumber.tsx"),
    "src/components/motion/AnimatedNumber.tsx still exists",
  );

  const offenders: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(path);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        if (MOTION_DIRS.some((v2) => path.startsWith(`src/${v2}`))) continue;
        if (FRAMER_MOTION_IMPORT.test(readFileSync(path, "utf8"))) {
          offenders.push(path);
        }
      }
    }
  };
  walk("src");
  assert.deepEqual(offenders, [], "framer-motion imported outside /v2 and the product scenes");
});

test(".gitignore carries no merge-conflict markers", () => {
  const src = readFileSync(".gitignore", "utf8");
  for (const marker of ["<<<<<<<", "=======", ">>>>>>>"]) {
    assert.ok(!src.includes(marker), `.gitignore still contains ${marker}`);
  }
});

test("/contact redirects to the homepage contact section", () => {
  const src = readFileSync("next.config.ts", "utf8");
  assert.match(src, /source:\s*"\/contact",\s*destination:\s*"\/#contact"/);
});

test("robots.ts does not allow the nonexistent /og/ path", () => {
  const src = readFileSync("src/app/robots.ts", "utf8");
  assert.ok(!src.includes("'/og/'"), "robots.ts still allows /og/");
});

test("optimizePackageImports includes lucide-react", () => {
  const src = readFileSync("next.config.ts", "utf8");
  assert.match(src, /optimizePackageImports:\s*\[[^\]]*"lucide-react"/);
});
