import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { resolveCallerOrigin } from "../src/lib/caller-origin.ts";

const h = (values: Record<string, string | null | undefined>) => ({
  get(name: string) {
    return Object.prototype.hasOwnProperty.call(values, name)
      ? values[name] ?? null
      : null;
  },
});

test("leftmost forged x-forwarded-for is ignored and rightmost hop wins", () => {
  assert.equal(
    resolveCallerOrigin(h({ "x-forwarded-for": "203.0.113.66, 198.51.100.7" })),
    "198.51.100.7",
  );
  assert.equal(
    resolveCallerOrigin(
      h({ "x-forwarded-for": "10.0.0.1, 10.0.0.2, 203.0.113.9" }),
    ),
    "203.0.113.9",
  );
});

test("cf-connecting-ip overrides x-forwarded-for", () => {
  assert.equal(
    resolveCallerOrigin(
      h({
        "cf-connecting-ip": "203.0.113.10",
        "x-forwarded-for": "198.51.100.1, 198.51.100.2",
      }),
    ),
    "203.0.113.10",
  );
});

test("x-vercel-forwarded-for overrides x-forwarded-for", () => {
  assert.equal(
    resolveCallerOrigin(
      h({
        "x-vercel-forwarded-for": "203.0.113.20",
        "x-forwarded-for": "198.51.100.1, 198.51.100.2",
      }),
    ),
    "203.0.113.20",
  );
});

test("x-real-ip is used only as last resort", () => {
  assert.equal(
    resolveCallerOrigin(h({ "x-real-ip": "203.0.113.30" })),
    "203.0.113.30",
  );
  assert.equal(
    resolveCallerOrigin(
      h({
        "x-forwarded-for": "198.51.100.1, 198.51.100.2",
        "x-real-ip": "203.0.113.30",
      }),
    ),
    "198.51.100.2",
  );
});

test("absent headers yield anonymous", () => {
  assert.equal(resolveCallerOrigin(h({})), "anonymous");
  assert.equal(
    resolveCallerOrigin(h({ "x-forwarded-for": null, "x-real-ip": undefined })),
    "anonymous",
  );
});

test("malformed present headers yield anonymous without falling through", () => {
  assert.equal(
    resolveCallerOrigin(
      h({
        "cf-connecting-ip": "not-an-ip",
        "x-forwarded-for": "198.51.100.1, 198.51.100.2",
      }),
    ),
    "anonymous",
  );
  assert.equal(
    resolveCallerOrigin(
      h({
        "x-vercel-forwarded-for": "garbage",
        "x-forwarded-for": "198.51.100.2",
        "x-real-ip": "203.0.113.30",
      }),
    ),
    "anonymous",
  );
  assert.equal(
    resolveCallerOrigin(
      h({
        "x-forwarded-for": "evil, also-evil",
        "x-real-ip": "203.0.113.30",
      }),
    ),
    "anonymous",
  );
  assert.equal(
    resolveCallerOrigin(h({ "x-real-ip": "bad value" })),
    "anonymous",
  );
});

test("ipv4 ipv6 port and bracket forms normalize", () => {
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "203.0.113.4" })), "203.0.113.4");
  assert.equal(
    resolveCallerOrigin(h({ "cf-connecting-ip": "203.0.113.4:8080" })),
    "203.0.113.4",
  );
  assert.equal(
    resolveCallerOrigin(h({ "cf-connecting-ip": "[2001:DB8::1]" })),
    "2001:db8::1",
  );
  assert.equal(
    resolveCallerOrigin(h({ "cf-connecting-ip": "[2001:db8::1]:443" })),
    "2001:db8::1",
  );
  assert.equal(
    resolveCallerOrigin(h({ "cf-connecting-ip": "2001:DB8::1" })),
    "2001:db8::1",
  );
  assert.equal(
    resolveCallerOrigin(h({ "cf-connecting-ip": "::ffff:127.0.0.1" })),
    "::ffff:127.0.0.1",
  );
  assert.equal(
    resolveCallerOrigin(h({ "x-forwarded-for": "198.51.100.1, 2001:DB8::2" })),
    "2001:db8::2",
  );
});

test("junk overlong and control character input is rejected", () => {
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "999.1.1.1" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "01.2.3.4" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "1.2.3" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "1.2.3.4.5" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "hello world" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "1.2.3.4\n" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "1.2.3.4\u0000" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": "1.2.3.4\t5" })), "anonymous");
  assert.equal(resolveCallerOrigin(h({ "cf-connecting-ip": `2001:db8::${"a".repeat(60)}` })), "anonymous");
  assert.equal(
    resolveCallerOrigin(h({ "cf-connecting-ip": "a".repeat(46) })),
    "anonymous",
  );
});

test("server-actions uses resolveCallerOrigin and does not read x-forwarded-for directly", () => {
  const source = readFileSync(
    join(
      fileURLToPath(new URL(".", import.meta.url)),
      "../src/lib/server-actions.ts",
    ),
    "utf8",
  );
  assert.ok(source.includes("resolveCallerOrigin("));
  assert.ok(!source.includes('h.get("x-forwarded-for")'));
  assert.ok(!source.includes("x-forwarded-for"));
  assert.ok(!source.includes('h.get("x-real-ip")'));
});
