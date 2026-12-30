import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./PeekOpen.tsx", import.meta.url), "utf8");

test("PeekOpen fires peek_open once per mount inside an effect", () => {
  assert.match(source, /["']use client["']/);
  assert.match(source, /export function PeekOpen/);
  assert.match(source, /useRef/);
  assert.match(source, /useEffect/);
  const effectAt = source.indexOf("useEffect(");
  const trackAt = source.indexOf('trackEvent("peek_open"');
  assert.ok(effectAt !== -1, "peek_open fires inside an effect");
  assert.ok(trackAt > effectAt, "peek_open fires inside an effect");
  assert.match(source.slice(effectAt, trackAt), /if \([\s\S]*?\) return;/);
  assert.match(
    source,
    /trackEvent\(\s*["']peek_open["']\s*,\s*\{\s*product:\s*projectId\s*\}\s*\)/,
  );
  assert.match(source, /\},\s*\[projectId\]\s*\)/);
  assert.match(source, /return null/);
});
