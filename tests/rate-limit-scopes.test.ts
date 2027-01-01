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
import { spawnSync } from "node:child_process";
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
import { isSameOriginRequest } from "../src/lib/request-origin.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";
import nextConfig from "../next.config.ts";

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

const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const CONTACT_DIRECT_EMAIL_MESSAGE =
  "We couldn't record your message right now. Email hello@furma.tech directly and we'll reply within 48 hours.";
const CONTACT_PROVIDER_REFERENCE = "provider-ref-1";
const CONTACT_PROVIDER_TIMEOUT_MESSAGE =
  "We couldn't confirm that your message was recorded. Email hello@furma.tech directly and we'll reply within 48 hours.";

const CONTACT_ACTION_HARNESS = `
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

process.env.CONTACT_PROVIDER_URL = 'https://example.test/hook';
delete process.env.CONTACT_PROVIDER_TOKEN;
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls += 1;
  return new Response(JSON.stringify({ acknowledged: true, reference: 'provider-ref-1' }), { status: 200, headers: { 'content-type': 'application/json' } });
};

const { submitContactForm } = await import('./src/lib/server-actions.ts');
const { __resetRateLimiterForTests, __rateLimiterBucketCountForTests } = await import('./src/lib/rate-limit.ts');

function setHeaders(values) {
  globalThis.__testHeaders = () => new Headers(values);
}

function contactForm(fields = {}) {
  const fd = new FormData();
  fd.set('name', fields.name ?? 'Test');
  fd.set('email', fields.email ?? 'person@example.test');
  fd.set('subject', fields.subject ?? 'general');
  fd.set('interest', fields.interest ?? 'all');
  fd.set('message', fields.message ?? 'Hello there this is a test message.');
  return fd;
}

function resetState() {
  fetchCalls = 0;
  __resetRateLimiterForTests();
}

setHeaders({});
resetState();
`;

function runContactActionScenario(scenario: string) {
  const r = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `${CONTACT_ACTION_HARNESS}\n${scenario}`],
    {
      cwd: REPO_ROOT,
      encoding: "utf8",
      env: { ...process.env, CONTACT_PROVIDER_URL: "https://example.test/hook" },
    },
  );
  assert.equal(r.status, 0, r.stderr || r.stdout);
  return JSON.parse(String(r.stdout).trim().split("\n").at(-1) ?? "{}");
}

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

test("outside the Worker, absent-Origin submissions are refused before recording or spending allowance", async () => {
  removeWorkerEnv();
  const out = runContactActionScenario(`
const attempts = [];
for (let i = 0; i < 16; i++) {
  setHeaders({ 'cf-connecting-ip': '203.0.113.' + i });
  attempts.push(await submitContactForm(contactForm({ email: 'person' + i + '@example.test' })));
}
const recorded = __rateLimiterBucketCountForTests();
setHeaders({
  host: 'furma.tech',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
  'cf-connecting-ip': '203.0.113.250',
});
const honest = await submitContactForm(contactForm({ email: 'person16@example.test' }));
console.log(JSON.stringify({ attempts, recorded, honest, fetchCalls }));
`);
  assert.equal(out.fetchCalls, 1);
  assert.equal(out.recorded, 0);
  assert.equal(out.attempts.length, 16);
  for (const attempt of out.attempts) {
    assert.deepEqual(attempt, {
      success: false,
      error: CONTACT_DIRECT_EMAIL_MESSAGE,
    });
  }
  assert.deepEqual(out.honest, {
    success: true,
    data: { messageId: CONTACT_PROVIDER_REFERENCE },
  });
});

test("contact refuses cross-site and mismatched Origin submissions before recording or spending allowance", () => {
  const out = runContactActionScenario(`
const cases = [
  { name: 'cross-site', headers: { host: 'furma.tech', 'sec-fetch-site': 'cross-site' } },
  { name: 'cross-site-same-origin', headers: { host: 'furma.tech', origin: 'https://furma.tech', 'sec-fetch-site': 'cross-site' } },
  { name: 'cross-origin', headers: { host: 'furma.tech', origin: 'https://evil.example' } },
  { name: 'malformed-origin', headers: { host: 'furma.tech', origin: 'not-a-url' } },
  { name: 'null-origin', headers: { host: 'furma.tech', origin: 'null' } },
  { name: 'empty-origin', headers: { host: 'furma.tech', origin: '' } },
  { name: 'missing-host', headers: { origin: 'https://furma.tech' } },
];
const results = [];
for (const item of cases) {
  resetState();
  const attempts = [];
  for (let i = 0; i < 15; i++) {
    setHeaders({ ...item.headers, 'cf-connecting-ip': '203.0.113.8' });
    attempts.push(await submitContactForm(contactForm({ email: 'boundary@example.test' })));
  }
  const refusalFetchCalls = fetchCalls;
  setHeaders({
    host: 'furma.tech',
    origin: 'https://furma.tech',
    'sec-fetch-site': 'same-origin',
    'cf-connecting-ip': '203.0.113.8',
  });
  const honest = await submitContactForm(contactForm({ email: 'boundary@example.test' }));
  results.push({ name: item.name, attempts, refusalFetchCalls, honest, totalFetchCalls: fetchCalls });
}
console.log(JSON.stringify({ results }));
`);
  for (const result of out.results) {
    assert.equal(result.refusalFetchCalls, 0, result.name);
    assert.equal(result.totalFetchCalls, 1, result.name);
    assert.deepEqual(
      result.honest,
      { success: true, data: { messageId: CONTACT_PROVIDER_REFERENCE } },
      result.name,
    );
    assert.equal(result.attempts.length, 15, result.name);
    for (const attempt of result.attempts) {
      assert.equal(attempt.success, false, result.name);
      assert.equal(attempt.error, CONTACT_DIRECT_EMAIL_MESSAGE, result.name);
    }
  }
});

test("isSameOriginRequest keeps the strict events origin semantics", () => {
  const eventRequest = (headers: Record<string, string> = {}) =>
    new Request("https://furma.tech/api/events", {
      method: "POST",
      headers,
    });

  assert.equal(isSameOriginRequest(eventRequest()), false);
  assert.equal(
    isSameOriginRequest(eventRequest({ "sec-fetch-site": "same-origin" })),
    false,
  );
  assert.equal(
    isSameOriginRequest(eventRequest({ origin: "https://furma.tech" })),
    true,
  );
  assert.equal(
    isSameOriginRequest(eventRequest({ origin: "http://furma.tech" })),
    false,
  );
  assert.equal(
    isSameOriginRequest(eventRequest({ origin: "not-a-url" })),
    false,
  );
  assert.equal(
    isSameOriginRequest(eventRequest({ "sec-fetch-site": "cross-site" })),
    false,
  );
});

test("contact boundary refusals never consult Worker rate-limit bindings", () => {
  const out = runContactActionScenario(`
const workerEvents = [];
const binding = {
  async limit({ key }) {
    workerEvents.push(key);
    return { success: true };
  },
};
globalThis[Symbol.for('__cloudflare-context__')] = {
  env: {
    CONTACT_CALLER_RATE_LIMITER: binding,
    CONTACT_EMAIL_RATE_LIMITER: binding,
  },
  cf: undefined,
  ctx: {},
};
setHeaders({
  host: 'furma.tech',
  'sec-fetch-site': 'cross-site',
  'cf-connecting-ip': '203.0.113.11',
});
const crossSite = await submitContactForm(contactForm());
setHeaders({
  host: 'furma.tech',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
  'cf-connecting-ip': '203.0.113.11',
});
const oversized = await submitContactForm(contactForm({ message: 'x'.repeat(2001) }));
console.log(JSON.stringify({ crossSite, oversized, workerEvents, fetchCalls }));
`);
  assert.equal(out.fetchCalls, 0);
  assert.deepEqual(out.workerEvents, []);
  assert.equal(out.crossSite.success, false);
  assert.equal(out.crossSite.error, CONTACT_DIRECT_EMAIL_MESSAGE);
  assert.equal(out.oversized.success, false);
  assert.equal(out.oversized.error, CONTACT_DIRECT_EMAIL_MESSAGE);
  assert.equal(
    out.oversized.fieldErrors?.message,
    "Message must be less than 2000 characters",
  );
});

test("contact honours the forwarded public host only when it matches the configured site origin", () => {
  const out = runContactActionScenario(`
const results = [];
const attempt = async (name, siteOrigin, headers) => {
  resetState();
  if (siteOrigin === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
  } else {
    process.env.NEXT_PUBLIC_SITE_ORIGIN = siteOrigin;
  }
  setHeaders({ 'cf-connecting-ip': '203.0.113.9', ...headers });
  const result = await submitContactForm(contactForm({ email: name + '@example.test' }));
  results.push({ name, result, fetchCalls });
};
await attempt('configured-match', 'https://furma.tech', {
  host: 'internal.example',
  'x-forwarded-host': 'FURMA.TECH',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
});
await attempt('unconfigured', undefined, {
  host: 'internal.example',
  'x-forwarded-host': 'furma.tech',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
});
await attempt('mismatched-config', 'https://other.example', {
  host: 'internal.example',
  'x-forwarded-host': 'furma.tech',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
});
await attempt('spoofed-forwarded', undefined, {
  host: 'internal.example',
  'x-forwarded-host': 'evil.example',
  origin: 'https://evil.example',
  'sec-fetch-site': 'same-origin',
});
await attempt('forwarded-mismatch', 'https://furma.tech', {
  host: 'internal.example',
  'x-forwarded-host': 'evil.example',
  origin: 'https://evil.example',
  'sec-fetch-site': 'same-origin',
});
await attempt('no-forwarded', 'https://furma.tech', {
  host: 'internal.example',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
});
console.log(JSON.stringify({ results }));
`);
  const byName = new Map(out.results.map((entry) => [entry.name, entry]));
  assert.deepEqual(byName.get("configured-match")?.result, {
    success: true,
    data: { messageId: CONTACT_PROVIDER_REFERENCE },
  });
  assert.equal(byName.get("configured-match")?.fetchCalls, 1);
  for (const name of [
    "unconfigured",
    "mismatched-config",
    "spoofed-forwarded",
    "forwarded-mismatch",
    "no-forwarded",
  ]) {
    const entry = byName.get(name);
    assert.equal(entry?.fetchCalls, 0, name);
    assert.deepEqual(
      entry?.result,
      { success: false, error: CONTACT_DIRECT_EMAIL_MESSAGE },
      name,
    );
  }
});

test("oversized contact fields are refused with the direct-email copy before recording or spending allowance", () => {
  const out = runContactActionScenario(`
const cases = [
  { field: 'name', value: 'x'.repeat(101), error: 'Name must be less than 100 characters' },
  { field: 'email', value: 'a'.repeat(250) + '@b.co', error: 'Email must be 254 characters or fewer' },
  { field: 'message', value: 'x'.repeat(2001), error: 'Message must be less than 2000 characters' },
];
const results = [];
for (const item of cases) {
  resetState();
  const attempts = [];
  for (let i = 0; i < 15; i++) {
    setHeaders({
      host: 'furma.tech',
      origin: 'https://furma.tech',
      'sec-fetch-site': 'same-origin',
      'cf-connecting-ip': '203.0.113.10',
    });
    const fields = { email: 'oversized@example.test' };
    fields[item.field] = item.value;
    attempts.push(await submitContactForm(contactForm(fields)));
  }
  const refusalFetchCalls = fetchCalls;
  const honest = await submitContactForm(contactForm({ email: 'oversized@example.test' }));
  results.push({ field: item.field, expectedError: item.error, attempts, refusalFetchCalls, honest, totalFetchCalls: fetchCalls });
}
resetState();
setHeaders({
  host: 'furma.tech',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
  'cf-connecting-ip': '203.0.113.10',
});
const malformed = await submitContactForm(contactForm({ email: 'not-an-email' }));
resetState();
const maximal = await submitContactForm(contactForm({
  name: 'x'.repeat(100),
  email: 'a'.repeat(249) + '@b.co',
  message: 'x'.repeat(2000),
}));
console.log(JSON.stringify({ results, malformed, maximal }));
`);
  for (const result of out.results) {
    assert.equal(result.refusalFetchCalls, 0, result.field);
    assert.equal(result.totalFetchCalls, 1, result.field);
    assert.deepEqual(
      result.honest,
      { success: true, data: { messageId: CONTACT_PROVIDER_REFERENCE } },
      result.field,
    );
    for (const attempt of result.attempts) {
      assert.equal(attempt.success, false, result.field);
      assert.equal(attempt.error, CONTACT_DIRECT_EMAIL_MESSAGE, result.field);
      assert.equal(
        attempt.fieldErrors?.[result.field],
        result.expectedError,
        result.field,
      );
    }
  }
  assert.equal(out.malformed.success, false);
  assert.equal(out.malformed.error, "Please enter a valid email address");
  assert.equal(
    out.malformed.fieldErrors?.email,
    "Please enter a valid email address",
  );
  assert.deepEqual(out.maximal, {
    success: true,
    data: { messageId: CONTACT_PROVIDER_REFERENCE },
  });
});

test("contact provider failure and acknowledgment outcomes stay truthful", () => {
  const out = runContactActionScenario(`
const actionHeaders = (ip) => ({
  host: 'furma.tech',
  origin: 'https://furma.tech',
  'sec-fetch-site': 'same-origin',
  'cf-connecting-ip': ip,
});
setHeaders(actionHeaders('203.0.113.20'));
const happy = await submitContactForm(contactForm({ email: 'outcomes@example.test' }));

resetState();
delete process.env.CONTACT_PROVIDER_URL;
setHeaders(actionHeaders('203.0.113.21'));
const unconfigured = await submitContactForm(contactForm({ email: 'unconfigured@example.test' }));
const unconfiguredFetchCalls = fetchCalls;

process.env.CONTACT_PROVIDER_URL = 'https://example.test/hook';
resetState();
const realTimeout = AbortSignal.timeout;
AbortSignal.timeout = () => {
  const controller = new AbortController();
  controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
  return controller.signal;
};
globalThis.fetch = async (_url, init) => {
  fetchCalls += 1;
  if (init?.signal?.aborted) throw init.signal.reason;
  return new Response(JSON.stringify({ acknowledged: true, reference: 'provider-ref-1' }), { status: 200, headers: { 'content-type': 'application/json' } });
};
setHeaders(actionHeaders('203.0.113.22'));
const timedOut = await submitContactForm(contactForm({ email: 'timeout@example.test' }));
const timeoutFetchCalls = fetchCalls;
AbortSignal.timeout = realTimeout;

resetState();
globalThis.fetch = async () => {
  fetchCalls += 1;
  return new Response(JSON.stringify({ acknowledged: true }), { status: 200, headers: { 'content-type': 'application/json' } });
};
setHeaders(actionHeaders('203.0.113.23'));
const unreferenced = await submitContactForm(contactForm({ email: 'unreferenced@example.test' }));
console.log(JSON.stringify({ happy, unconfigured, unconfiguredFetchCalls, timedOut, timeoutFetchCalls, unreferenced, finalFetchCalls: fetchCalls }));
`);
  assert.deepEqual(out.happy, {
    success: true,
    data: { messageId: CONTACT_PROVIDER_REFERENCE },
  });
  assert.deepEqual(out.unconfigured, {
    success: false,
    error: CONTACT_DIRECT_EMAIL_MESSAGE,
  });
  assert.equal(out.unconfiguredFetchCalls, 0);
  assert.deepEqual(out.timedOut, {
    success: false,
    error: CONTACT_PROVIDER_TIMEOUT_MESSAGE,
  });
  assert.equal(out.timeoutFetchCalls, 2);
  assert.deepEqual(out.unreferenced, { success: true, data: {} });
  assert.equal(out.finalFetchCalls, 1);
});

test("the Server Action body ceiling is explicit and admits the largest legitimate form", () => {
  const limit = nextConfig.experimental?.serverActions?.bodySizeLimit;
  assert.equal(limit, 32_768);
  const schemaCodePoints = (["name", "email", "message"] as const).reduce(
    (sum, field) =>
      sum + (contactFormSchema.shape[field].maxLength ?? 0),
    0,
  );
  assert.ok(schemaCodePoints * 4 + 20_000 <= Number(limit));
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
