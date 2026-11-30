import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";

const publicDir = new URL("../public/", import.meta.url);

const STOCK_ASSETS = ["file.svg", "globe.svg", "next.svg", "vercel.svg", "window.svg"];

test("the public root serves exactly the intentional Furma assets", () => {
  const names = readdirSync(publicDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(names, [
    "favicon.svg",
    "logo-clean.svg",
    "logo-dark.svg",
    "logo-minimal.svg",
    "logo.svg",
    "og.png",
  ]);
});

test("no create-next-app stock assets remain at the public root", () => {
  const names = readdirSync(publicDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);
  for (const stock of STOCK_ASSETS) {
    assert.ok(!names.includes(stock), `${stock} is unused create-next-app residue`);
  }
});
