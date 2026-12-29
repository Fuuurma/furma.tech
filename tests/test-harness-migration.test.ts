import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const TESTS_DIR = fileURLToPath(new URL(".", import.meta.url));
const INLINE_RESOLVE_HOOK = ["registerHooks", "("].join("");

function testFileSources(): [string, string][] {
  return readdirSync(TESTS_DIR)
    .filter((name) => name.endsWith(".test.ts"))
    .sort()
    .map((name) => [name, readFileSync(join(TESTS_DIR, name), "utf8")]);
}

function registersWith(name: string, options: string): void {
  const source = readFileSync(join(TESTS_DIR, name), "utf8");
  assert.ok(
    source.includes('import { registerTestHooks } from "./harness.ts";'),
    `${name} must import registerTestHooks from ./harness.ts`,
  );
  assert.ok(
    source.includes(`registerTestHooks(${options})`),
    `${name} must call registerTestHooks(${options})`,
  );
}

test("no test file defines an inline module-resolve hook", () => {
  const offenders = testFileSources()
    .filter(
      ([name, source]) =>
        name !== "harness.ts" && source.includes(INLINE_RESOLVE_HOOK),
    )
    .map(([name]) => name);
  assert.deepEqual(offenders, []);
});

test("tests/harness.ts owns the single registerHooks implementation", () => {
  const source = readFileSync(join(TESTS_DIR, "harness.ts"), "utf8");
  assert.match(source, /export function registerTestHooks/);
  assert.ok(source.includes(INLINE_RESOLVE_HOOK));
});

test("llms-txt.test.ts registers hooks through the shared harness", () => {
  registersWith("llms-txt.test.ts", '{ alias: "probe", relative: "probe" }');
});

test("project-menu-columns.test.ts registers hooks through the shared harness", () => {
  registersWith("project-menu-columns.test.ts", '{ alias: "ts" }');
});

test("renfe-own-times.test.ts registers hooks through the shared harness", () => {
  registersWith("renfe-own-times.test.ts", '{ alias: "ts", relative: "ts" }');
});

test("renfe-room-link.test.ts registers hooks through the shared harness", () => {
  registersWith("renfe-room-link.test.ts", '{ relative: "dot-only" }');
});

test("showcase-circuit.test.ts registers hooks through the shared harness", () => {
  registersWith(
    "showcase-circuit.test.ts",
    '{ alias: "probe-tsx", relative: "dot-only" }',
  );
});

test("showcase-items.test.ts registers hooks through the shared harness", () => {
  registersWith("showcase-items.test.ts", '{ relative: "dot-only" }');
});

test("showcase-try-door.test.ts registers hooks through the shared harness", () => {
  registersWith("showcase-try-door.test.ts", '{ relative: "dot-only" }');
});

test("studio-catalogue.test.ts registers hooks through the shared harness", () => {
  registersWith("studio-catalogue.test.ts", '{ alias: "probe", relative: "probe" }');
});

test("try-letter-brief.test.ts registers hooks through the shared harness", () => {
  registersWith("try-letter-brief.test.ts", '{ relative: "dot-only" }');
});

test("try-link.test.ts registers hooks through the shared harness", () => {
  registersWith("try-link.test.ts", '{ relative: "dot-only" }');
});

test("try-shortlist-letter.test.ts registers hooks through the shared harness", () => {
  registersWith("try-shortlist-letter.test.ts", '{ relative: "dot-only" }');
});

test("try-shortlist.test.ts registers hooks through the shared harness", () => {
  registersWith("try-shortlist.test.ts", '{ relative: "dot-only" }');
});

test("try-takeaway.test.ts registers hooks through the shared harness", () => {
  registersWith("try-takeaway.test.ts", '{ relative: "dot-only" }');
});

test("try-verdict-letter.test.ts registers hooks through the shared harness", () => {
  registersWith("try-verdict-letter.test.ts", '{ alias: "ts", relative: "ts" }');
});

test("ttt-handout.test.ts registers hooks through the shared harness", () => {
  registersWith("ttt-handout.test.ts", '{ relative: "dot-only" }');
});

test("v2-try-doors.test.ts registers hooks through the shared harness", () => {
  registersWith("v2-try-doors.test.ts", '{ relative: "dot-only" }');
});
