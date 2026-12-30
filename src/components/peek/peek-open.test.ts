import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TRACKED_EVENTS,
  parseAnalyticsEventBody,
} from "../../lib/analytics-events.ts";

const read = (path: string) =>
  readFileSync(new URL(`./${path}`, import.meta.url), "utf8");

const tracker = read("PeekOpenTracker.tsx");
const shell = read("PeekPage.tsx");

test("peek_open is catalogued with exactly the product field", () => {
  assert.deepEqual(TRACKED_EVENTS["peek_open"], ["product"]);
  assert.deepEqual(TRACKED_EVENTS["peek_link_copy"], ["product"]);
  const keys = Object.keys(TRACKED_EVENTS);
  assert.ok(keys.indexOf("peek_open") > keys.indexOf("peek_link_copy"));
  assert.ok(keys.indexOf("peek_open") < keys.indexOf("pond_calendar_download"));
});

test("peek_open accepts advertised products and refuses unknown ones", () => {
  assert.equal(
    parseAnalyticsEventBody(
      '{"name":"peek_open","data":{"product":"qart"}}',
    ).ok,
    true,
  );
  for (const body of [
    '{"name":"peek_open","data":{"product":"invented-product"}}',
    '{"name":"peek_open","data":{"product":42}}',
    '{"name":"peek_open","data":{"product":"qart","extra":true}}',
  ]) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

test("the peek tracker fires peek_open once per mount and renders nothing", () => {
  assert.match(tracker, /["']use client["']/);
  assert.match(tracker, /export function PeekOpenTracker/);
  assert.match(tracker, /useRef/);
  assert.match(tracker, /useEffect/);
  assert.match(
    tracker,
    /trackEvent\(\s*["']peek_open["']\s*,\s*\{\s*product:\s*projectId\s*\}\s*\)/,
  );
  assert.match(tracker, /return null;/);
});

test("the peek page mounts the tracker for its own product", () => {
  assert.match(
    shell,
    /import\s*\{\s*PeekOpenTracker\s*\}\s*from\s*["']@\/components\/peek\/PeekOpenTracker["']/,
  );
  assert.match(
    shell,
    /<PeekOpenTracker\s+projectId=\{project\.id\}\s*\/>/,
  );
  assert.doesNotMatch(shell, /["']use client["']/);
});
