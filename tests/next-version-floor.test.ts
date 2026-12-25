import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const FLOOR: readonly [number, number, number] = [16, 5, 2];

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const lock = readFileSync(
  new URL("../pnpm-lock.yaml", import.meta.url),
  "utf8",
);

function parseExact(version: string): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function atLeastFloor(version: readonly [number, number, number]): boolean {
  for (let i = 0; i < FLOOR.length; i++) {
    if (version[i] !== FLOOR[i]) return version[i] > FLOOR[i];
  }
  return true;
}

function lockfileResolved(lockfile: string, dep: string): string | undefined {
  const start = lockfile.indexOf("importers:");
  const end = lockfile.indexOf("\npackages:", start);
  const body = lockfile.slice(start, end === -1 ? undefined : end);
  const escaped = dep.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(
    `^ {6}${escaped}:[\\s\\S]*?^ {8}version: (\\S+)`,
    "m",
  ).exec(body);
  return match?.[1]?.split("(")[0];
}

test("next and eslint-config-next share one exact pin at or above the 16.5.2 floor", () => {
  const nextSpec = pkg.dependencies?.next;
  const lintSpec = pkg.devDependencies?.["eslint-config-next"];
  if (typeof nextSpec !== "string" || typeof lintSpec !== "string") {
    assert.fail(
      'package.json must pin "next" and "eslint-config-next"',
    );
  }
  for (const [name, spec] of [
    ["next", nextSpec],
    ["eslint-config-next", lintSpec],
  ] as const) {
    const parsed = parseExact(spec);
    assert.ok(
      parsed !== null,
      `${name} must be pinned to an exact x.y.z version, got "${spec}"`,
    );
    assert.ok(
      atLeastFloor(parsed),
      `${name}@${spec} is below the 16.5.2 floor @opennextjs/cloudflare requires`,
    );
  }
  assert.equal(
    nextSpec,
    lintSpec,
    `next (${nextSpec}) and eslint-config-next (${lintSpec}) must be the same exact version`,
  );
});

test("the lockfile resolves both packages to the pinned version", () => {
  const nextSpec = pkg.dependencies?.next;
  const lintSpec = pkg.devDependencies?.["eslint-config-next"];
  assert.ok(typeof nextSpec === "string" && typeof lintSpec === "string");
  for (const [name, spec] of [
    ["next", nextSpec],
    ["eslint-config-next", lintSpec],
  ] as const) {
    const resolved = lockfileResolved(lock, name);
    assert.equal(
      resolved,
      spec,
      `pnpm-lock.yaml must resolve ${name} to the package.json pin ${spec}, got ${resolved ?? "nothing"}`,
    );
  }
});
