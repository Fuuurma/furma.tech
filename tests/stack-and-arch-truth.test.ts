import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { dependencies?: Record<string, string> };
const nextVersion = pkg.dependencies?.next;
assert.ok(
  typeof nextVersion === "string" && nextVersion.length > 0,
  'package.json must pin a "next" dependency version',
);
const nextMajor = /^(\d+)/.exec(nextVersion)?.[1];
assert.ok(
  nextMajor !== undefined,
  'package.json "next" pin must begin with a numeric major version',
);

function readRepoFile(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

const STACK_LINES: ReadonlyArray<readonly [string, RegExp]> = [
  ["AGENTS.md", /^\*\*Stack:\*\*/],
  ["README.md", /^Next\.js /],
];

for (const [file, marker] of STACK_LINES) {
  test(`${file} names the pinned Next.js version on its stack/framework line`, () => {
    const line = readRepoFile(file).split("\n").find((l) => marker.test(l));
    assert.ok(line, `${file} must carry a stack/framework line`);
    assert.ok(
      line.includes(`Next.js ${nextMajor}.`),
      `${file} must name Next.js ${nextMajor}.x (package.json pins ${nextVersion}), got: ${line.trim()}`,
    );
  });
}

test("ARCHITECTURE.md names the real water module and the real hook", () => {
  const text = readRepoFile("ARCHITECTURE.md");
  assert.match(text, /`water\.ts`/, "ARCHITECTURE.md must name src/lib/water.ts");
  assert.ok(!text.includes("fluid.ts"), "ARCHITECTURE.md must not name fluid.ts");
  const hooksLine = text.split("\n").find((l) => l.includes("`src/hooks/`"));
  assert.ok(hooksLine, "ARCHITECTURE.md must carry a src/hooks/ bullet");
  assert.ok(
    hooksLine.includes("useScroll.ts"),
    "the src/hooks/ bullet must name useScroll.ts",
  );
  assert.ok(
    !text.includes("use-mobile.ts") && !text.includes("useAgentNavigation.ts"),
    "ARCHITECTURE.md must not name use-mobile.ts or useAgentNavigation.ts",
  );
});

test("the modules ARCHITECTURE.md names exist on disk", () => {
  for (const path of ["src/lib/water.ts", "src/hooks/useScroll.ts"]) {
    assert.ok(
      existsSync(new URL(`../${path}`, import.meta.url)),
      `${path} must exist`,
    );
  }
});
