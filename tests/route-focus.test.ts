import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ROUTE_FOCUS_TARGET_ID,
  shouldMoveRouteFocus,
} from "../src/lib/route-focus.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const routeFocus = read("src/components/studio/RouteFocus.tsx");
const template = read("src/app/template.tsx");

test("the route focus target is the main landmark", () => {
  assert.equal(ROUTE_FOCUS_TARGET_ID, "main-content");
});

test("initial page load does not move focus", () => {
  assert.equal(
    shouldMoveRouteFocus({ lastPathname: null, pathname: "/", hash: "" }),
    false,
  );
});

test("same-pathname navigation does not move focus", () => {
  assert.equal(
    shouldMoveRouteFocus({ lastPathname: "/", pathname: "/", hash: "" }),
    false,
  );
  assert.equal(
    shouldMoveRouteFocus({
      lastPathname: "/portfolio",
      pathname: "/portfolio",
      hash: "",
    }),
    false,
  );
});

test("a different pathname moves focus to the main landmark", () => {
  assert.equal(
    shouldMoveRouteFocus({
      lastPathname: "/",
      pathname: "/portfolio",
      hash: "",
    }),
    true,
  );
  assert.equal(
    shouldMoveRouteFocus({
      lastPathname: "/portfolio",
      pathname: "/",
      hash: "",
    }),
    true,
  );
});

test("a hash arrival on a new pathname keeps its own target handling", () => {
  assert.equal(
    shouldMoveRouteFocus({
      lastPathname: "/portfolio",
      pathname: "/",
      hash: "#contact",
    }),
    false,
  );
});

test("hash-only changes on the same pathname leave focus alone", () => {
  assert.equal(
    shouldMoveRouteFocus({ lastPathname: "/", pathname: "/", hash: "#team" }),
    false,
  );
});

test("RouteFocus moves focus without scrolling on pathname changes", () => {
  assert.match(routeFocus, /usePathname\(\)/);
  assert.match(routeFocus, /useEffect\(/);
  assert.match(routeFocus, /\}, \[pathname\]\)/);
  assert.match(routeFocus, /shouldMoveRouteFocus\(/);
  assert.match(routeFocus, /getElementById\(ROUTE_FOCUS_TARGET_ID\)/);
  assert.match(routeFocus, /\.focus\(\{ preventScroll: true \}\)/);
  assert.match(routeFocus, /^let lastPathname/m);
  assert.match(routeFocus, /return null/);
});

test("template mounts RouteFocus before the page children", () => {
  assert.match(
    template,
    /import \{ RouteFocus \} from "@\/components\/studio\/RouteFocus"/,
  );
  const mount = template.indexOf("<RouteFocus");
  const children = template.indexOf("{children}");
  assert.ok(mount >= 0, "template must render <RouteFocus />");
  assert.ok(children > mount, "RouteFocus must render before {children}");
});
