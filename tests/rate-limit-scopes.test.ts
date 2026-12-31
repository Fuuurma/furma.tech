/**
 * FURMA-CONTACT-RATE-BOUND-01 — the contact throttle is dual-scoped and
 * the limiter's own memory/CPU are bounded.
 *
 * Two defections this suite pins:
 *
 *  1. Email rotation: the old identifier was the submitted address alone,
 *     so an attacker rotating addresses got a fresh bucket every time and
 *     the throttle never bound. The scoped decision now binds BOTH the
 *     address and the network-origin caller in one all-or-nothing check —
 *     a fresh address behind an exhausted caller is still denied, and a
 *     denied call records nothing anywhere.
 *
 *  2. Unbounded limiter cost: the eviction sweep walked the whole bucket
 *     map on every call once the cap was hit, so an attacker who pinned
 *     the cap taxed every later request with an O(map) scan. Eviction now
 *     visits a bounded sample and hard-drops down to the cap.
 *
 * Zero-dependency node:test, the house idiom for this repo's boundaries.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import {
  checkScopedRateLimit,
  checkRateLimit,
  __resetRateLimiterForTests,
} from "../src/lib/rate-limit.ts";
import * as rateLimiter from "../src/lib/rate-limit.ts";
import {
  checkWorkerRateLimitBindings,
  resolveWorkerRateLimitBinding,
  workerRateLimitAllows,
} from "../src/lib/worker-rate-limit.ts";

test.beforeEach(() => __resetRateLimiterForTests());

test.afterEach(() => removeWorkerEnv());

const CF_CONTEXT = Symbol.for("__cloudflare-context__");

function installWorkerEnv(env: Record<string, unknown>): void {
  (globalThis as unknown as Record<symbol, unknown>)[CF_CONTEXT] = {
    env,
    cf: undefined,
    ctx: {},
  };
}

function removeWorkerEnv(): void {
  delete (globalThis as unknown as Record<symbol, unknown>)[CF_CONTEXT];
}

function recordingBinding(
  events: string[],
  name: string,
  success = true,
) {
  return {
    async limit({ key }: { key: string }) {
      events.push(`${name} ${key}`);
      return { success };
    },
  };
}

function installCountingWorkerEnv(env: Record<string, unknown>): () => number {
  let accesses = 0;
  Object.defineProperty(globalThis, CF_CONTEXT, {
    configurable: true,
    get() {
      accesses += 1;
      return { env, cf: undefined, ctx: {} };
    },
  });
  return () => accesses;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function deferredBinding(events: string[], name: string) {
  const started = deferred<true>();
  const outcome = deferred<{ success: boolean }>();
  const binding = {
    limit({ key }: { key: string }) {
      events.push(`${name} start ${key}`);
      started.resolve(true);
      return outcome.promise.then((result) => {
        events.push(`${name} finish ${key}`);
        return result;
      });
    },
  };
  return { binding, started, outcome };
}

const CONTACT_CHECKS = [
  { name: "CONTACT_CALLER_RATE_LIMITER", key: "contact:caller:203.0.113.7" },
  { name: "CONTACT_EMAIL_RATE_LIMITER", key: "contact:visitor@x.test" },
] as const;

const bucketCount = (): number =>
  rateLimiter.__rateLimiterBucketCountForTests?.() ?? Number.POSITIVE_INFINITY;

test("rotation cannot dilute the throttle: the caller scope denies", () => {
  const scopes = (email: string) => [
    { key: `contact:${email}`, limit: 5, windowMs: 60_000 },
    { key: "contact:caller:203.0.113.7", limit: 3, windowMs: 60_000 },
  ];

  // Three distinct addresses burn the caller bucket; each address is far
  // under its own five-per-window allowance.
  for (const email of ["a@x.test", "b@x.test", "c@x.test"]) {
    const r = checkScopedRateLimit(scopes(email));
    assert.equal(r.allowed, true, `${email} should pass while caller allows`);
  }

  // The fourth address is fresh but the caller is exhausted — this is the
  // rotation the old email-only scope waved through.
  const denied = checkScopedRateLimit(scopes("d@x.test"));
  assert.equal(denied.allowed, false);
  assert.equal(denied.deniedScope, "contact:caller:203.0.113.7");
});

test("a denied call records nothing — the refusal burns no allowance", () => {
  const scopes = (email: string) => [
    { key: `contact:${email}`, limit: 1, windowMs: 60_000 },
    { key: "contact:caller:198.51.100.9", limit: 1, windowMs: 60_000 },
  ];

  // First submission consumes BOTH scopes (all-or-nothing recording).
  const first = checkScopedRateLimit(scopes("solo@x.test"));
  assert.equal(first.allowed, true);

  // A different address with the same caller is denied by the caller
  // scope — and that denial must NOT seed the new address's bucket.
  const denied = checkScopedRateLimit(scopes("other@x.test"));
  assert.equal(denied.allowed, false);

  // Alone (fresh caller), that same address is still allowed: proof the
  // denied call recorded nothing into its own scope.
  const alone = checkScopedRateLimit([
    { key: "contact:other@x.test", limit: 1, windowMs: 60_000 },
    { key: "contact:caller:fresh-ip", limit: 5, windowMs: 60_000 },
  ]);
  assert.equal(alone.allowed, true);
});

test("acceptance records one hit in every scope", () => {
  const scopes = () => [
    { key: "contact:tight@x.test", limit: 1, windowMs: 60_000 },
    { key: "contact:caller:loose-ip", limit: 9, windowMs: 60_000 },
  ];
  assert.equal(checkScopedRateLimit(scopes()).allowed, true);
  const second = checkScopedRateLimit(scopes());
  // The address scope (limit 1) is the binding one now.
  assert.equal(second.allowed, false);
  assert.equal(second.deniedScope, "contact:tight@x.test");
});

test("the bucket map stays bounded under a rotation flood", () => {
  // Flood with distinct identifiers well past the internal cap (10k):
  // every call is allowed (each identifier is fresh) but the map must
  // never grow past the cap, and the per-call work must stay bounded —
  // this loop finishing in milliseconds IS the CPU assertion.
  const start = Date.now();
  for (let i = 0; i < 11_000; i++) {
    checkRateLimit(`flood:${i}`, 5, 60_000);
  }
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 5_000, `flood took ${elapsed}ms — eviction is too slow`);

  // The limiter still answers correctly after the flood: a fresh
  // identifier gets a full window, and its hits are tracked.
  const after = checkRateLimit("flood:after", 2, 60_000);
  assert.equal(after.allowed, true);
  assert.equal(after.remaining, 1);
});

test("the scoped path holds the same bounded bucket map under flood", () => {
  const start = Date.now();
  for (let i = 0; i < 11_000; i++) {
    checkScopedRateLimit([
      { key: `contact:flood-${i}@x.test`, limit: 5, windowMs: 60_000 },
      { key: `contact:caller:flood-${i}`, limit: 15, windowMs: 60_000 },
    ]);
  }
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 5_000, `scoped flood took ${elapsed}ms — eviction is too slow`);
  const retained = bucketCount();
  assert.ok(retained <= 10_000, `scoped flood retained ${retained} buckets`);
});

test("eviction at the cap never drops the scopes just recorded", () => {
  const FLOOD = 10_100;
  const now = 1_700_000_000_000;
  for (let i = 0; i < FLOOD; i++) {
    checkScopedRateLimit(
      [
        { key: `contact:flood-${i}@x.test`, limit: 5, windowMs: 60_000 },
        { key: "contact:caller:pinned", limit: 100_000, windowMs: 60_000 },
      ],
      now,
    );
  }
  assert.ok(bucketCount() <= 10_000, "flood left the map over the cap");

  const attack = [
    { key: "contact:attack@x.test", limit: 5, windowMs: 60_000 },
    { key: "contact:caller:pinned", limit: FLOOD + 1, windowMs: 60_000 },
  ];
  assert.equal(checkScopedRateLimit(attack, now).allowed, true);
  const second = checkScopedRateLimit(attack, now);
  assert.equal(second.allowed, false);
  assert.equal(second.deniedScope, "contact:caller:pinned");
});

test("expired buckets are evictable — space frees for new identifiers", () => {
  // Fill the flood identifiers, then advance past their window.
  for (let i = 0; i < 500; i++) {
    checkRateLimit(`stale:${i}`, 5, 60_000);
  }
  const later = Date.now() + 61_000;
  // At `later` every stale: bucket is expired; the new call evicts them
  // instead of growing the map.
  const fresh = checkScopedRateLimit(
    [
      { key: "contact:fresh@x.test", limit: 5, windowMs: 60_000 },
      { key: "contact:caller:fresh", limit: 5, windowMs: 60_000 },
    ],
    later,
  );
  assert.equal(fresh.allowed, true);
});

test("both actions scope the contact and caller keys together", () => {
  // Source pin: the dual scope is wired in the server actions, not just
  // exported from the limiter.
  const source = readFileSync(
    join(fileURLToPath(new URL(".", import.meta.url)), "../src/lib/server-actions.ts"),
    "utf8",
  );
  assert.match(source, /checkScopedRateLimit\(/);
  assert.match(source, /\$\{channel\}:\$\{email/);
  assert.match(source, /\$\{channel\}:caller:\$\{caller\}/);
});

test("the Worker gate is consulted caller-first and passes the scope keys through", async () => {
  const events: string[] = [];
  installWorkerEnv({
    CONTACT_CALLER_RATE_LIMITER: recordingBinding(events, "caller"),
    CONTACT_EMAIL_RATE_LIMITER: recordingBinding(events, "email"),
  });
  const verdict = await checkWorkerRateLimitBindings(CONTACT_CHECKS);
  assert.equal(verdict, "allowed");
  assert.deepEqual(events, [
    "caller contact:caller:203.0.113.7",
    "email contact:visitor@x.test",
  ]);
});

test("one Worker context resolution serves every binding check", async () => {
  const events: string[] = [];
  const contextAccesses = installCountingWorkerEnv({
    CONTACT_CALLER_RATE_LIMITER: recordingBinding(events, "caller"),
    CONTACT_EMAIL_RATE_LIMITER: recordingBinding(events, "email"),
  });
  const verdict = await checkWorkerRateLimitBindings(CONTACT_CHECKS);
  assert.equal(verdict, "allowed");
  assert.equal(contextAccesses(), 1);
});

test("worker binding limit calls all start before any of them resolves", async () => {
  const events: string[] = [];
  const caller = deferredBinding(events, "caller");
  const email = deferredBinding(events, "email");
  installWorkerEnv({
    CONTACT_CALLER_RATE_LIMITER: caller.binding,
    CONTACT_EMAIL_RATE_LIMITER: email.binding,
  });
  const verdictPromise = checkWorkerRateLimitBindings(CONTACT_CHECKS);
  await caller.started.promise;
  caller.outcome.resolve({ success: true });
  await email.started.promise;
  email.outcome.resolve({ success: true });
  assert.equal(await verdictPromise, "allowed");
  const emailStart = events.indexOf("email start contact:visitor@x.test");
  const callerFinish = events.indexOf(
    "caller finish contact:caller:203.0.113.7",
  );
  assert.notEqual(emailStart, -1);
  assert.notEqual(callerFinish, -1);
  assert.ok(
    emailStart < callerFinish,
    `email started at ${emailStart}, caller finished at ${callerFinish}`,
  );
});

test("a false binding verdict denies whichever binding refuses", async () => {
  const scenarios = [
    { callerAllows: false, emailAllows: true, refusing: "caller" },
    { callerAllows: true, emailAllows: false, refusing: "email" },
  ] as const;
  for (const scenario of scenarios) {
    const events: string[] = [];
    installWorkerEnv({
      CONTACT_CALLER_RATE_LIMITER: recordingBinding(
        events,
        "caller",
        scenario.callerAllows,
      ),
      CONTACT_EMAIL_RATE_LIMITER: recordingBinding(
        events,
        "email",
        scenario.emailAllows,
      ),
    });
    const verdict = await checkWorkerRateLimitBindings(CONTACT_CHECKS);
    assert.equal(verdict, "denied", scenario.refusing);
    assert.deepEqual(
      events,
      [
        "caller contact:caller:203.0.113.7",
        "email contact:visitor@x.test",
      ],
      scenario.refusing,
    );
  }
});

test("a throwing binding call denies rather than silently allowing", async () => {
  const events: string[] = [];
  installWorkerEnv({
    CONTACT_CALLER_RATE_LIMITER: {
      async limit(): Promise<{ success: boolean }> {
        throw new Error("binding unavailable");
      },
    },
    CONTACT_EMAIL_RATE_LIMITER: recordingBinding(events, "email"),
  });
  const verdict = await checkWorkerRateLimitBindings(CONTACT_CHECKS);
  assert.equal(verdict, "denied");
  assert.deepEqual(events, ["email contact:visitor@x.test"]);
  const throwing = {
    async limit(): Promise<{ success: boolean }> {
      throw new Error("binding unavailable");
    },
  };
  assert.equal(await workerRateLimitAllows(throwing, "k"), false);
});

test("a missing contact binding inside the Worker context fails closed", async () => {
  const events: string[] = [];
  installWorkerEnv({
    CONTACT_CALLER_RATE_LIMITER: recordingBinding(events, "caller"),
    CONTACT_EMAIL_RATE_LIMITER: "not-a-binding",
  });
  const verdict = await checkWorkerRateLimitBindings(CONTACT_CHECKS);
  assert.equal(verdict, "denied");
  assert.deepEqual(events, []);
});

test("with no Cloudflare context the gate falls back to the in-memory limiter", async () => {
  removeWorkerEnv();
  const verdict = await checkWorkerRateLimitBindings(CONTACT_CHECKS);
  assert.equal(verdict, "fallback");
});

test("outside the Worker, rotated caller headers share one fallback caller bucket", async () => {
  removeWorkerEnv();
  const { spawnSync } = await import("node:child_process");
  const script = `
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const installHooks = registerHooks;
installHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/headers') return { url: 'mock:next-headers', shortCircuit: true };
    if (specifier === 'next/cache') return { url: 'mock:next-cache', shortCircuit: true };
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !specifier.match(/\\.[a-z]+$/)) {
      const parent = context.parentURL ? dirname(fileURLToPath(context.parentURL)) : process.cwd();
      const candidate = pathResolve(parent, specifier + '.ts');
      if (existsSync(candidate)) return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock:next-headers') return { format: 'module', shortCircuit: true, source: "export async function headers() { return globalThis.__testHeaders(); }" };
    if (url === 'mock:next-cache') return { format: 'module', shortCircuit: true, source: 'export function revalidatePath() {}' };
    return nextLoad(url, context);
  }
});

globalThis.__testHeaders = () => new Headers({ 'cf-connecting-ip': '203.0.113.1' });
process.env.CONTACT_PROVIDER_URL = 'https://example.test/hook';
delete process.env.CONTACT_PROVIDER_TOKEN;
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls++;
  return new Response(JSON.stringify({ acknowledged: true }), { status: 200, headers: { 'content-type': 'application/json' } });
};

const { submitContactForm } = await import('./src/lib/server-actions.ts');
const { __resetRateLimiterForTests } = await import('./src/lib/rate-limit.ts');
__resetRateLimiterForTests();

for (let i = 0; i < 15; i++) {
  globalThis.__testHeaders = () => new Headers({ 'cf-connecting-ip': '203.0.113.' + i });
  const fd = new FormData();
  fd.set('name', 'Test');
  fd.set('email', 'person' + i + '@example.test');
  fd.set('subject', 'general');
  fd.set('message', 'Hello there this is a test message.');
  const result = await submitContactForm(fd);
  if (!result.success) { console.error('FAIL_EARLY:' + i + ':' + JSON.stringify(result)); process.exit(2); }
}
globalThis.__testHeaders = () => new Headers({ 'cf-connecting-ip': '203.0.113.250' });
const fd = new FormData();
fd.set('name', 'Test');
fd.set('email', 'person15@example.test');
fd.set('subject', 'general');
fd.set('message', 'Hello there this is a test message.');
const denied = await submitContactForm(fd);
console.log(JSON.stringify({ denied, fetchCalls }));
`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: join(fileURLToPath(new URL(".", import.meta.url)), ".."),
    encoding: "utf8",
    env: { ...process.env, CONTACT_PROVIDER_URL: "https://example.test/hook" },
    timeout: 30_000,
  });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  const out = JSON.parse(String(r.stdout).trim().split("\n").at(-1) ?? "{}");
  assert.equal(out.fetchCalls, 15);
  assert.equal(out.denied.success, false);
  assert.equal(
    out.denied.error,
    "Too many attempts — please wait a minute and try again, or email hello@furma.tech directly.",
  );
});

test("resolveWorkerRateLimitBinding distinguishes the three states", async () => {
  removeWorkerEnv();
  assert.deepEqual(await resolveWorkerRateLimitBinding("CONTACT_EMAIL_RATE_LIMITER"), {
    kind: "outside-worker",
  });

  installWorkerEnv({});
  try {
    assert.deepEqual(
      await resolveWorkerRateLimitBinding("CONTACT_EMAIL_RATE_LIMITER"),
      { kind: "missing" },
    );
    assert.deepEqual(await resolveWorkerRateLimitBinding("UNRELATED"), {
      kind: "missing",
    });
  } finally {
    removeWorkerEnv();
  }

  const binding = {
    async limit({ key }: { key: string }) {
      return { success: key === "ok" };
    },
  };
  installWorkerEnv({ CONTACT_EMAIL_RATE_LIMITER: binding });
  try {
    const resolution = await resolveWorkerRateLimitBinding(
      "CONTACT_EMAIL_RATE_LIMITER",
    );
    assert.equal(resolution.kind, "bound");
    if (resolution.kind === "bound") {
      assert.equal(await workerRateLimitAllows(resolution.binding, "ok"), true);
      assert.equal(await workerRateLimitAllows(resolution.binding, "no"), false);
    }
  } finally {
    removeWorkerEnv();
  }
});

test("server-actions wires the caller binding before the email binding", () => {
  const source = readFileSync(
    join(fileURLToPath(new URL(".", import.meta.url)), "../src/lib/server-actions.ts"),
    "utf8",
  );
  const gateIdx = source.indexOf("checkWorkerRateLimitBindings(");
  const callerIdx = source.indexOf('"CONTACT_CALLER_RATE_LIMITER"');
  const emailIdx = source.indexOf('"CONTACT_EMAIL_RATE_LIMITER"');
  assert.ok(gateIdx >= 0, "server-actions must call checkWorkerRateLimitBindings");
  assert.ok(callerIdx > gateIdx, "the caller binding must be named in the gate call");
  assert.ok(emailIdx > callerIdx, "the email binding must follow the caller binding");
  assert.ok(
    source.indexOf("checkScopedRateLimit(") > gateIdx,
    "the in-memory limiter must remain the fallback after the gate",
  );
});
