/**
 * Honest-delivery + rate-limit unit gate.
 *
 * Zero-dependency (node:test). Proves the boundaries that VAL-STATIC-FUR-002 /
 * 003 depend on:
 *  - The provider resolver fails closed for missing / unsafe config.
 *  - submitToProvider never fabricates a reference or success.
 *  - The rate limiter actually denies once the window is exhausted.
 *
 * Run: `node --test tests/`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  resolveContactProvider,
  submitToProvider,
} from "../src/lib/contact-provider.ts";
import {
  checkRateLimit,
  __resetRateLimiterForTests,
} from "../src/lib/rate-limit.ts";

const readme = readFileSync(
  new URL("../README.md", import.meta.url),
  "utf8",
);

const CONTACT_SUBMISSION = {
  channel: "contact",
  name: "A",
  email: "a@b.test",
  message: "hi",
} as const;

const CONFIGURED_RESOLUTION = {
  configured: true,
  url: "https://hook.test/inbox",
} as const;

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

interface StubbedRequest {
  url: unknown;
  init?: {
    method?: string;
    redirect?: string;
    headers?: Record<string, string>;
    body?: unknown;
    signal?: AbortSignal;
  };
}

function stubFetch(
  respond: (request: StubbedRequest) => Response | Promise<Response>,
): { calls: StubbedRequest[]; restore: () => void } {
  const calls: StubbedRequest[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: unknown, init?: StubbedRequest["init"]) => {
    const request: StubbedRequest = { url, init };
    calls.push(request);
    return respond(request);
  }) as typeof fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

test("resolveContactProvider: unconfigured when URL is absent or blank", () => {
  for (const resolution of [
    resolveContactProvider({}),
    resolveContactProvider({ CONTACT_PROVIDER_URL: "   " }),
  ]) {
    assert.equal(resolution.configured, false);
    assert.equal(resolution.url, undefined);
    assert.equal(resolution.token, undefined);
  }
});

test("resolveContactProvider: rejects non-http(s) schemes (fail closed)", () => {
  assert.equal(
    resolveContactProvider({ CONTACT_PROVIDER_URL: "file:///etc/passwd" })
      .configured,
    false,
  );
  assert.equal(
    resolveContactProvider({ CONTACT_PROVIDER_URL: "javascript:alert(1)" })
      .configured,
    false,
  );
});

test("resolveContactProvider: accepts https + optional token", () => {
  const env = { CONTACT_PROVIDER_URL: "https://hook.example.test/inbox" };
  const withToken = resolveContactProvider({ ...env, CONTACT_PROVIDER_TOKEN: "tok" });
  assert.equal(withToken.configured, true);
  assert.equal(withToken.url, "https://hook.example.test/inbox");
  assert.equal(withToken.token, "tok");

  const withoutToken = resolveContactProvider(env);
  assert.equal(withoutToken.configured, true);
  assert.equal(withoutToken.url, "https://hook.example.test/inbox");
  assert.equal(withoutToken.token, undefined);
});

test("submitToProvider: fail closed with NO fabricated reference when unconfigured", async () => {
  const stub = stubFetch(() => jsonResponse({}));
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, { configured: false });
    assert.equal(result.ok, false);
    assert.equal(result.message, "not-configured");
    assert.equal(result.reference, undefined, "no fabricated reference");
    assert.equal(stub.calls.length, 0, "fail closed must not touch the network");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: provider HTTP failure is non-success without a fabricated id", async () => {
  const stub = stubFetch(() => new Response("err", { status: 500 }));
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, false);
    assert.equal(result.reference, undefined);
    assert.equal(result.message, "provider-status-500");
    assert.equal(stub.calls.length, 1);
    assert.equal(stub.calls[0].url, "https://hook.test/inbox");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: provider unreachable is non-success without a fabricated id after the retry", async () => {
  let attempts = 0;
  const stub = stubFetch(() => {
    attempts += 1;
    if (attempts <= 2) return Promise.reject(new TypeError("socket hangup"));
    return jsonResponse({ acknowledged: true, reference: "rec_must_not_send" });
  });
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, false);
    assert.equal(result.reference, undefined);
    assert.equal(result.message, "provider-unreachable: TypeError");
    assert.equal(stub.calls.length, 2);
  } finally {
    stub.restore();
  }
});

test("submitToProvider: retries an unreachable provider once with the same idempotency key and accepts a duplicate acknowledgment", async () => {
  let attempts = 0;
  const stub = stubFetch(() => {
    attempts += 1;
    if (attempts === 1) return Promise.reject(new TypeError("socket hangup"));
    return jsonResponse({
      acknowledged: true,
      reference: "rec_retry",
      duplicate: true,
    });
  });
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.deepEqual(result, {
      ok: true,
      reference: "rec_retry",
      duplicate: true,
    });
  } finally {
    stub.restore();
  }

  assert.equal(stub.calls.length, 2);
  const keys = stub.calls.map(
    (call) => call.init?.headers?.["idempotency-key"],
  );
  assert.equal(typeof keys[0], "string");
  assert.equal(keys[1], keys[0]);
  const bodyKeys = stub.calls.map(
    (call) =>
      (JSON.parse(String(call.init?.body)) as Record<string, unknown>)
        .idempotencyKey,
  );
  assert.equal(bodyKeys[0], keys[0]);
  assert.equal(bodyKeys[1], keys[0]);
  assert.ok(stub.calls[0].init?.signal instanceof AbortSignal);
  assert.ok(stub.calls[1].init?.signal instanceof AbortSignal);
  assert.notEqual(stub.calls[0].init?.signal, stub.calls[1].init?.signal);
});

test("submitToProvider: acknowledgment-missing is final even when a retry would succeed", async () => {
  let attempts = 0;
  const stub = stubFetch(() => {
    attempts += 1;
    if (attempts === 1) return jsonResponse({ status: "received" });
    return jsonResponse({ acknowledged: true, reference: "rec_not_retried" });
  });
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, false);
    assert.equal(result.message, "provider-acknowledgment-missing");
    assert.equal(result.reference, undefined);
    assert.equal(stub.calls.length, 1);
  } finally {
    stub.restore();
  }
});

test("submitToProvider: success only when provider acknowledges persistence; reference comes from provider", async () => {
  // The legacy `{ id: ... }` shape is NOT enough on its own — the provider
  // must also return the documented acknowledgment flag. This test proves
  // the documented happy path: provider returns `{ acknowledged: true,
  // reference: "rec_123" }` and the boundary returns success with the
  // provider-supplied reference.
  const stub = stubFetch(() => jsonResponse({ acknowledged: true, reference: "rec_123" }));
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, true);
    assert.equal(result.reference, "rec_123");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: legacy `ok: true` + `reference` alias is honored", async () => {
  // Backwards-compat: a provider that returns the legacy `{ ok: true,
  // reference: "..." }` shape (without the canonical `acknowledged` flag)
  // is still treated as a durable acknowledgment.
  const stub = stubFetch(() => jsonResponse({ ok: true, reference: "rec_legacy" }));
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, true);
    assert.equal(result.reference, "rec_legacy");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: ok without reference when provider acknowledges persistence", async () => {
  // The provider must return the documented acknowledgment schema
  // (an explicit `acknowledged: true` flag). When it does, success is
  // reported without a fabricated reference.
  const stub = stubFetch(() => jsonResponse({ acknowledged: true }));
  try {
    const result = await submitToProvider(
      { channel: "contact", name: "", email: "a@b.test", message: "" },
      CONFIGURED_RESOLUTION,
    );
    assert.equal(result.ok, true);
    assert.equal(result.reference, undefined, "no id invented");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: REGRESSION 2xx with empty or non-JSON body is NOT durable success", async () => {
  // The previous contract accepted any 2xx response as durable success.
  // The new contract requires the documented acknowledgment schema; an
  // empty body must NOT be reported as recorded.
  const responses = [
    new Response("", {
      status: 200,
      headers: { "content-type": "text/plain" },
    }),
    new Response("<html><body>OK</body></html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    }),
  ];
  const stub = stubFetch(() => responses.shift() as Response);
  try {
    for (let i = 0; i < 2; i++) {
      const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
      assert.equal(result.ok, false, "non-acknowledging 2xx is not success");
      assert.equal(result.reference, undefined, "no reference invented");
      assert.equal(result.message, "provider-acknowledgment-missing");
    }
    assert.equal(stub.calls.length, 2);
  } finally {
    stub.restore();
  }
});

test("submitToProvider: REGRESSION bare `{ ok: true }` with no reference is NOT durable success", async () => {
  // A generic webhook/CRM reply `{ ok: true }` carries no proof of
  // persistence. The contract accepts the legacy `ok` alias ONLY with a
  // non-empty `reference`/`id` (file header :37, function doc :176); the
  // canonical `acknowledged: true` flag is the shape that suffices alone.
  const stub = stubFetch(() => jsonResponse({ ok: true }));
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, false, "bare `ok: true` is not success");
    assert.equal(result.reference, undefined, "no reference invented");
    assert.equal(result.message, "provider-acknowledgment-missing");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: REGRESSION `ok: true` with a blank reference is NOT durable success", async () => {
  // Same gap, thinner disguise: `{ ok: true, reference: "   " }` still
  // carries no provider id, so it is not a durable acknowledgment either.
  const stub = stubFetch(() => jsonResponse({ ok: true, reference: "   " }));
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, false, "blank reference under `ok: true` is not success");
    assert.equal(result.reference, undefined);
    assert.equal(result.message, "provider-acknowledgment-missing");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: REGRESSION 2xx with unrelated payload is NOT durable success", async () => {
  // A 2xx body that doesn't match the acknowledgment schema (no
  // `acknowledged: true`, no `reference`, no `id`, no `ok: true`) must
  // not be reported as durable success. Even a body that LOOKS healthy
  // but lacks the explicit acknowledgment is treated as unrecorded.
  const stub = stubFetch(() => jsonResponse({ status: "received", echo: true, value: 42 }));
  try {
    const result = await submitToProvider(
      { channel: "contact", name: "A", email: "a@b.test", message: "" },
      CONFIGURED_RESOLUTION,
    );
    assert.equal(result.ok, false, "unrelated 2xx is not success");
    assert.equal(result.reference, undefined);
    assert.equal(result.message, "provider-acknowledgment-missing");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: legacy `id` field is honored as the provider reference", async () => {
  const stub = stubFetch(() => jsonResponse({ ok: true, id: "rec_id_9" }));
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, true);
    assert.equal(result.reference, "rec_id_9");
  } finally {
    stub.restore();
  }
});

test("submitToProvider: the request carries exactly the letter's fields to the configured endpoint", async () => {
  const stub = stubFetch(() => jsonResponse({ acknowledged: true }));
  const resolution = { ...CONFIGURED_RESOLUTION, token: "tok-123" };
  try {
    const result = await submitToProvider(
      { ...CONTACT_SUBMISSION, interest: "qart" },
      resolution,
    );
    assert.equal(result.ok, true);
  } finally {
    stub.restore();
  }

  assert.equal(stub.calls.length, 1);
  const [call] = stub.calls;
  assert.equal(call.url, "https://hook.test/inbox");
  assert.equal(call.init?.method, "POST");
  assert.equal(call.init?.redirect, "error");
  assert.equal(call.init?.headers?.["content-type"], "application/json");
  assert.equal(call.init?.headers?.authorization, "Bearer tok-123");

  const body = JSON.parse(String(call.init?.body)) as Record<string, unknown>;
  assert.deepEqual(Object.keys(body).sort(), [
    "channel",
    "email",
    "idempotencyKey",
    "interest",
    "message",
    "name",
    "subject",
    "submittedAt",
  ]);
  assert.equal(body.channel, "contact");
  assert.equal(body.name, "A");
  assert.equal(body.email, "a@b.test");
  assert.equal(body.message, "hi");
  assert.equal(body.subject, "general");
  assert.equal(body.interest, "qart");
  assert.ok(!Number.isNaN(Date.parse(String(body.submittedAt))), "submittedAt parses");
});

test("checkRateLimit: allows up to limit then fails closed", () => {
  __resetRateLimiterForTests();
  const windowMs = 1000;
  const first = checkRateLimit("ip-1", 2, windowMs, 100);
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);
  assert.equal(first.resetAt, 1100);
  const second = checkRateLimit("ip-1", 2, windowMs, 200);
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);
  assert.equal(second.resetAt, 1100);
  const denied = checkRateLimit("ip-1", 2, windowMs, 300);
  assert.equal(denied.allowed, false, "third request in the window must be denied");
  assert.equal(denied.remaining, 0);
  assert.equal(denied.resetAt, 1100);
  const afterDenial = checkRateLimit("ip-1", 2, windowMs, 1101);
  assert.equal(afterDenial.allowed, true, "a denied call records no hit");
  // Distinct identifiers are independent.
  assert.equal(checkRateLimit("ip-2", 2, windowMs, 300).allowed, true);
});

test("checkRateLimit: window slides so requests recover after it expires", () => {
  __resetRateLimiterForTests();
  const windowMs = 100;
  const admitted = checkRateLimit("ip-3", 1, windowMs, 1000);
  assert.equal(admitted.allowed, true);
  assert.equal(admitted.remaining, 0);
  assert.equal(admitted.resetAt, 1100);
  const denied = checkRateLimit("ip-3", 1, windowMs, 1050);
  assert.equal(denied.allowed, false);
  assert.equal(denied.resetAt, 1100);
  const recovered = checkRateLimit("ip-3", 1, windowMs, 1200);
  assert.equal(recovered.allowed, true, "window expiry frees the identifier");
  assert.equal(recovered.resetAt, 1300);
});

test("README documents the env vars that enable the durable provider", () => {
  assert.ok(readme.includes("CONTACT_PROVIDER_URL"));
  assert.ok(readme.includes("CONTACT_PROVIDER_TOKEN"));
});

test("submitToProvider: 2xx with oversized content-length is not durable success and no reference is fabricated", async () => {
  const stub = stubFetch(
    () =>
      new Response(JSON.stringify({ acknowledged: true, reference: "rec_big" }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-length": "20000",
        },
      }),
  );
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, false);
    assert.equal(result.message, "provider-acknowledgment-missing");
    assert.equal(result.reference, undefined);
    assert.equal(stub.calls.length, 1);
  } finally {
    stub.restore();
  }
});

test("submitToProvider: 2xx streamed body over the byte limit without content-length is not durable success", async () => {
  const chunk = new Uint8Array(10_000);
  let reads = 0;
  const stub = stubFetch(() => {
    const response = {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      body: {
        getReader() {
          return {
            read() {
              reads += 1;
              if (reads <= 2) {
                return Promise.resolve({ done: false, value: chunk });
              }
              return Promise.resolve({ done: true, value: undefined });
            },
            cancel() {
              return Promise.resolve();
            },
          };
        },
      },
    };
    return response as unknown as Response;
  });
  try {
    const result = await submitToProvider(CONTACT_SUBMISSION, CONFIGURED_RESOLUTION);
    assert.equal(result.ok, false);
    assert.equal(result.message, "provider-acknowledgment-missing");
    assert.equal(result.reference, undefined);
    assert.equal(stub.calls.length, 1);
  } finally {
    stub.restore();
  }
});

test("README documents the acknowledgment contract and fail-closed copy", () => {
  assert.ok(readme.includes("acknowledged"));
  assert.ok(readme.includes("provider-acknowledgment-missing"));
  assert.ok(readme.includes("hello@furma.tech"));
});
