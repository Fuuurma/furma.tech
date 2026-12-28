import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ANALYTICS_EVENT_BODY_LIMIT } from "../src/lib/analytics-events.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const EVENTS_URL = "https://furma.test/api/events";
const CONTACT_URL = "https://furma.test/contact";

function loadBoundary() {
  return import("../src/lib/bounded-request-body.ts");
}

function eagerBody(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

function post(url: string, body: BodyInit): Request {
  return new Request(url, { method: "POST", body, duplex: "half" });
}

test("wrangler deploys the custom worker entrypoint", () => {
  const wrangler = JSON.parse(
    readFileSync(join(ROOT, "wrangler.jsonc"), "utf8"),
  );
  assert.equal(wrangler.main, "./src/worker.mjs");
});

test("the custom worker bounds bodies before the generated handler", () => {
  const source = readFileSync(join(ROOT, "src/worker.mjs"), "utf8");
  assert.match(
    source,
    /import\s+handler\s+from\s+["']\.\.\/\.open-next\/worker\.js["']/,
  );
  assert.match(
    source,
    /export\s+\*\s+from\s+["']\.\.\/\.open-next\/worker\.js["']/,
  );
  assert.match(
    source,
    /import\s*\{[^}]*boundRequestBody[^}]*\}\s*from\s*["']\.\/lib\/bounded-request-body\.ts["']/,
  );
  const boundaryAt = source.indexOf("boundRequestBody(request)");
  const handlerAt = source.indexOf("handler.fetch(");
  assert.ok(boundaryAt !== -1, "worker never runs the body boundary");
  assert.ok(handlerAt !== -1, "worker never calls the generated handler");
  assert.ok(boundaryAt < handlerAt, "boundary must run before handler.fetch");
});

test("GET and HEAD requests pass through as the identical object", async () => {
  const { boundRequestBody } = await loadBoundary();
  for (const method of ["GET", "HEAD"]) {
    const request = new Request(EVENTS_URL, { method });
    assert.equal(await boundRequestBody(request), request);
  }
});

test("a POST without a body passes through unchanged", async () => {
  const { boundRequestBody } = await loadBoundary();
  const request = new Request(CONTACT_URL, { method: "POST" });
  assert.equal(await boundRequestBody(request), request);
});

test("an exact-cap events body is forwarded", async () => {
  const { boundRequestBody } = await loadBoundary();
  const payload = "x".repeat(ANALYTICS_EVENT_BODY_LIMIT);
  const bounded = await boundRequestBody(
    post(EVENTS_URL, eagerBody([new TextEncoder().encode(payload)])),
  );
  assert.ok(bounded instanceof Request);
  assert.equal(await bounded.text(), payload);
});

test("a one-byte-over events body gets an empty 413", async () => {
  const { boundRequestBody } = await loadBoundary();
  const bounded = await boundRequestBody(
    post(
      EVENTS_URL,
      eagerBody([new Uint8Array(ANALYTICS_EVENT_BODY_LIMIT + 1)]),
    ),
  );
  assert.ok(bounded instanceof Response);
  assert.equal(bounded.status, 413);
  assert.equal(await bounded.text(), "");
});

test("an exact-cap non-event body is forwarded under the 32 KiB budget", async () => {
  const { boundRequestBody, REQUEST_BODY_LIMIT } = await loadBoundary();
  const payload = "y".repeat(REQUEST_BODY_LIMIT);
  const bounded = await boundRequestBody(
    post(CONTACT_URL, eagerBody([new TextEncoder().encode(payload)])),
  );
  assert.ok(bounded instanceof Request);
  assert.equal(await bounded.text(), payload);
});

test("a one-byte-over non-event body gets an empty 413", async () => {
  const { boundRequestBody, REQUEST_BODY_LIMIT } = await loadBoundary();
  const bounded = await boundRequestBody(
    post(CONTACT_URL, eagerBody([new Uint8Array(REQUEST_BODY_LIMIT + 1)])),
  );
  assert.ok(bounded instanceof Response);
  assert.equal(bounded.status, 413);
  assert.equal(await bounded.text(), "");
});

test("a declared over-limit length is rejected before any chunk is pulled", async () => {
  const { boundRequestBody } = await loadBoundary();
  let pulled = 0;
  let notifyFirstPull: () => void = () => {};
  const firstPull = new Promise<void>((resolve) => {
    notifyFirstPull = resolve;
  });
  const probe = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulled += 1;
      notifyFirstPull();
      controller.enqueue(new Uint8Array(64));
    },
  });
  const request = new Request(EVENTS_URL, {
    method: "POST",
    headers: { "content-length": String(ANALYTICS_EVENT_BODY_LIMIT + 1) },
    body: "placeholder",
  });
  Object.defineProperty(request, "body", { get: () => probe });
  await firstPull;
  const settledPulls = pulled;
  const bounded = await boundRequestBody(request);
  assert.ok(bounded instanceof Response);
  assert.equal(bounded.status, 413);
  assert.equal(pulled, settledPulls);
});

test("an undeclared events stream is cancelled before half of 64 chunks", async () => {
  const { boundRequestBody } = await loadBoundary();
  const CHUNK_COUNT = 64;
  const CHUNK_BYTES = 256;
  let pulled = 0;
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulled += 1;
      if (pulled <= CHUNK_COUNT) {
        controller.enqueue(new Uint8Array(CHUNK_BYTES));
      } else {
        controller.close();
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  const bounded = await boundRequestBody(post(EVENTS_URL, body));
  assert.ok(bounded instanceof Response);
  assert.equal(bounded.status, 413);
  assert.equal(cancelled, true);
  assert.ok(pulled < CHUNK_COUNT / 2, `stream was pulled ${pulled} times`);
});

test("a lying small content-length cannot smuggle an over-cap body", async () => {
  const { boundRequestBody } = await loadBoundary();
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(new Uint8Array(ANALYTICS_EVENT_BODY_LIMIT));
    },
    cancel() {
      cancelled = true;
    },
  });
  const bounded = await boundRequestBody(
    new Request(EVENTS_URL, {
      method: "POST",
      headers: { "content-length": "10" },
      body,
      duplex: "half",
    }),
  );
  assert.ok(bounded instanceof Response);
  assert.equal(bounded.status, 413);
  assert.equal(cancelled, true);
});

test("forwarded requests keep method, URL and headers", async () => {
  const { boundRequestBody } = await loadBoundary();
  const payload = "z".repeat(64);
  const request = new Request(`${EVENTS_URL}?src=test`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-marker": "keep-me",
    },
    body: eagerBody([new TextEncoder().encode(payload)]),
    duplex: "half",
  });
  const bounded = await boundRequestBody(request);
  assert.ok(bounded instanceof Request);
  assert.equal(bounded.method, "POST");
  assert.equal(bounded.url, request.url);
  assert.equal(bounded.headers.get("content-type"), "application/json");
  assert.equal(bounded.headers.get("x-marker"), "keep-me");
  assert.equal(await bounded.text(), payload);
});
