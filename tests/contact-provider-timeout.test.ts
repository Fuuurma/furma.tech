import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as contactProvider from "../src/lib/contact-provider.ts";
import type { ContactSubmission } from "../src/lib/contact-provider.ts";

const { submitToProvider } = contactProvider;

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const serverActions = read("src/lib/server-actions.ts");

const SUBMISSION: ContactSubmission = {
  channel: "contact",
  name: "A",
  email: "a@b.test",
  message: "hi",
};

const RESOLUTION = {
  configured: true,
  url: "https://hook.test/inbox",
} as const;

const SHORT_TIMEOUT_MS = 25;
const RED_TIMEOUT_MS = 5_000;

const TIMEOUT_SENTENCE =
  "We couldn't confirm that your message was recorded. Email hello@furma.tech directly and we'll reply within 48 hours.";

function neverSettlesUntilAbort(init: RequestInit | undefined): Promise<never> {
  return new Promise((_, reject) => {
    const signal = init?.signal;
    if (!signal) return;
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
  });
}

interface FetchStub {
  calls: RequestInit[];
  restore: () => void;
}

function stubFetch(
  respond: (init: RequestInit | undefined) => Response | Promise<Response>,
): FetchStub {
  const calls: RequestInit[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    calls.push(init ?? {});
    return respond(init);
  }) as typeof fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

test("CONTACT_PROVIDER_TIMEOUT_MS is the documented 8 second deadline", () => {
  assert.equal(contactProvider.CONTACT_PROVIDER_TIMEOUT_MS, 8_000);
});

test(
  "a request that never answers ends as provider-timeout after one bounded retry",
  { timeout: RED_TIMEOUT_MS },
  async () => {
    const stub = stubFetch((init) => neverSettlesUntilAbort(init));
    try {
      const result = await submitToProvider(
        SUBMISSION,
        RESOLUTION,
        SHORT_TIMEOUT_MS,
      );
      assert.equal(result.ok, false);
      assert.equal(result.message, "provider-timeout");
      assert.equal(result.reference, undefined);
      assert.equal(stub.calls.length, 2);
      assert.ok(stub.calls[0]?.signal instanceof AbortSignal);
      assert.ok(stub.calls[1]?.signal instanceof AbortSignal);
      assert.notEqual(stub.calls[0]?.signal, stub.calls[1]?.signal);
    } finally {
      stub.restore();
    }
  },
);

test(
  "headers followed by a body that never ends hit the same deadline",
  { timeout: RED_TIMEOUT_MS },
  async () => {
    const stub = stubFetch((init) => {
      const stalled = {
        ok: true,
        status: 200,
        text: () => neverSettlesUntilAbort(init),
      };
      return stalled as unknown as Response;
    });
    try {
      const result = await submitToProvider(
        SUBMISSION,
        RESOLUTION,
        SHORT_TIMEOUT_MS,
      );
      assert.equal(result.ok, false);
      assert.equal(result.message, "provider-timeout");
      assert.equal(result.reference, undefined);
      assert.equal(stub.calls.length, 2);
    } finally {
      stub.restore();
    }
  },
);

test("a fast acknowledged response still succeeds with the provider reference", async () => {
  const stub = stubFetch(
    () =>
      new Response(
        JSON.stringify({ acknowledged: true, reference: "rec_fast_1" }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
  );
  try {
    const result = await submitToProvider(
      SUBMISSION,
      RESOLUTION,
      SHORT_TIMEOUT_MS,
    );
    assert.equal(result.ok, true);
    assert.equal(result.reference, "rec_fast_1");
    assert.equal(stub.calls.length, 1);
  } finally {
    stub.restore();
  }
});

test("an ordinary network failure stays provider-unreachable after the retry, never provider-timeout", async () => {
  const stub = stubFetch(() => Promise.reject(new TypeError("socket hangup")));
  try {
    const result = await submitToProvider(
      SUBMISSION,
      RESOLUTION,
      SHORT_TIMEOUT_MS,
    );
    assert.equal(result.ok, false);
    assert.equal(result.message, "provider-unreachable: TypeError");
    assert.equal(result.reference, undefined);
    assert.equal(stub.calls.length, 2);
  } finally {
    stub.restore();
  }
});

test("submitContactForm routes provider-timeout to the unconfirmed-receipt sentence", () => {
  assert.ok(serverActions.includes('"provider-timeout"'));
  assert.ok(serverActions.includes(TIMEOUT_SENTENCE));
  assert.ok(
    serverActions.includes("We couldn't record your message right now"),
    "the generic provider failure sentence must remain for other failures",
  );
});

test("the timeout branch keeps other provider failures on PROVIDER_UNAVAILABLE_MESSAGE", () => {
  assert.match(
    serverActions,
    /result\.message === "provider-timeout"[\s\S]*PROVIDER_TIMEOUT_MESSAGE[\s\S]*PROVIDER_UNAVAILABLE_MESSAGE/,
  );
});
