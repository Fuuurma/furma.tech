import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const serverActions = read("src/lib/server-actions.ts");
const readme = read("README.md");
const plasticHome = read("src/components/home/PlasticHome.tsx");
const v2Contact = read("src/components/v2/V2Contact.tsx");

const CANONICAL_PROMISE = "we'll reply within 48 hours";

test("the fail-closed action keeps the canonical 48-hour reply promise", () => {
  assert.ok(
    serverActions.includes(CANONICAL_PROMISE),
    "server-actions.ts must keep the documented failure sentence",
  );
});

test("README quotes the same fail-closed reply promise", () => {
  assert.ok(
    readme.includes(CANONICAL_PROMISE),
    "README must keep quoting the documented failure sentence",
  );
});

test("the v1 success panel promises a reply within 48 hours", () => {
  assert.ok(
    plasticHome.includes("within 48 hours"),
    "PlasticHome success copy must state the 48-hour promise",
  );
  assert.ok(
    !plasticHome.includes("two working days"),
    "PlasticHome must not keep the divergent working-days promise",
  );
});

test("the /v2 success panel promises a reply within 48 hours", () => {
  assert.ok(
    v2Contact.includes("we reply within 48 hours"),
    "V2Contact success copy must state the exact lowercase 48-hour phrase",
  );
  assert.ok(
    !v2Contact.includes("48h"),
    "V2Contact must not keep the 48h shorthand",
  );
});
