import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contactIdempotencyKey } from "../src/lib/contact-idempotency.ts";
import {
  submitToProvider,
  type ContactSubmission,
} from "../src/lib/contact-provider.ts";

const LETTER = {
  channel: "contact",
  name: "Ada Lovelace",
  email: "ada@example.com",
  subject: "general",
  interest: "all",
  message: "Hello — I would like to talk about a collaboration.",
  submittedAt: "2026-01-02T03:04:05.000Z",
} as const;

const SUBMISSION: ContactSubmission = {
  channel: "contact",
  name: "Ada Lovelace",
  email: "ada@example.com",
  subject: "general",
  interest: "all",
  message: "Hello — I would like to talk about a collaboration.",
};

const RESOLUTION = {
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
    headers?: Record<string, string>;
    body?: unknown;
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

test("the same letter derives the same key", () => {
  const key = contactIdempotencyKey(LETTER);
  assert.equal(contactIdempotencyKey(LETTER), key);
  assert.equal(contactIdempotencyKey({ ...LETTER }), key);
});

test("a different email, subject, interest or message derives a different key", () => {
  const key = contactIdempotencyKey(LETTER);
  const variants = [
    { ...LETTER, email: "grace@example.com" },
    { ...LETTER, subject: "partnership" },
    { ...LETTER, interest: "qart" },
    { ...LETTER, message: "A different letter entirely." },
  ];
  for (const variant of variants) {
    assert.notEqual(contactIdempotencyKey(variant), key);
  }
});

test("name and submittedAt are not part of the key", () => {
  const key = contactIdempotencyKey(LETTER);
  assert.equal(contactIdempotencyKey({ ...LETTER, name: "Grace Hopper" }), key);
  assert.equal(
    contactIdempotencyKey({
      ...LETTER,
      submittedAt: "1999-12-31T23:59:59.000Z",
    }),
    key,
  );
  assert.equal(
    contactIdempotencyKey({
      channel: LETTER.channel,
      email: LETTER.email,
      subject: LETTER.subject,
      interest: LETTER.interest,
      message: LETTER.message,
    }),
    key,
  );
});

test("email is trimmed and lowercased before hashing", () => {
  const key = contactIdempotencyKey(LETTER);
  assert.equal(
    contactIdempotencyKey({ ...LETTER, email: "  ADA@EXAMPLE.COM " }),
    key,
  );
});

test("subject defaults to general and interest defaults to all", () => {
  const bare = {
    channel: "contact",
    email: "ada@example.com",
    message: "Hello there.",
  };
  assert.equal(
    contactIdempotencyKey(bare),
    contactIdempotencyKey({ ...bare, subject: "general", interest: "all" }),
  );
});

test("CRLF and CR line endings and outer whitespace collapse to one key", () => {
  const lf = contactIdempotencyKey({
    ...LETTER,
    message: "line one\nline two",
  });
  assert.equal(
    contactIdempotencyKey({
      ...LETTER,
      message: "  line one\r\nline two\r\n  ",
    }),
    lf,
  );
  assert.equal(
    contactIdempotencyKey({ ...LETTER, message: "line one\rline two" }),
    lf,
  );
});

test("internal whitespace differences derive different keys", () => {
  const key = contactIdempotencyKey({
    ...LETTER,
    message: "line one\nline two",
  });
  assert.notEqual(
    contactIdempotencyKey({ ...LETTER, message: "line  one\nline two" }),
    key,
  );
  assert.notEqual(
    contactIdempotencyKey({ ...LETTER, message: "line one \nline two" }),
    key,
  );
});

test("the key matches contact-<32 lowercase hex>", () => {
  assert.match(contactIdempotencyKey(LETTER), /^contact-[0-9a-f]{32}$/);
});

test("submitToProvider sends the same key in the idempotency-key header and the idempotencyKey body field", async () => {
  const stub = stubFetch(() => jsonResponse({ acknowledged: true }));
  try {
    const result = await submitToProvider(SUBMISSION, RESOLUTION);
    assert.equal(result.ok, true);
    assert.equal(stub.calls.length, 1);
    const init = stub.calls[0]?.init;
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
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
    const header = init?.headers?.["idempotency-key"];
    assert.equal(typeof header, "string");
    assert.match(String(header), /^contact-[0-9a-f]{32}$/);
    assert.equal(header, body.idempotencyKey);
    assert.equal(body.idempotencyKey, contactIdempotencyKey(SUBMISSION));
  } finally {
    stub.restore();
  }
});

test("an acknowledgment carrying duplicate: true surfaces the flag", async () => {
  const stub = stubFetch(() =>
    jsonResponse({ acknowledged: true, reference: "r1", duplicate: true }),
  );
  try {
    const result = await submitToProvider(SUBMISSION, RESOLUTION);
    assert.deepEqual(result, { ok: true, reference: "r1", duplicate: true });
  } finally {
    stub.restore();
  }
});

test("duplicate flags that are not the boolean true are ignored", async () => {
  for (const duplicate of ["true", 1, false, null]) {
    const stub = stubFetch(() =>
      jsonResponse({ acknowledged: true, reference: "r1", duplicate }),
    );
    try {
      const result = await submitToProvider(SUBMISSION, RESOLUTION);
      assert.deepEqual(result, { ok: true, reference: "r1" });
    } finally {
      stub.restore();
    }
  }
});

test("contact-provider.ts carries no waitlist channel", () => {
  const source = readFileSync(
    new URL("../src/lib/contact-provider.ts", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(source, /waitlist/i);
});
