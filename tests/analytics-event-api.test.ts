import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ANALYTICS_EVENT_BODY_LIMIT,
  analyticsDataPoint,
  parseAnalyticsEventBody,
} from "../src/lib/analytics-events.ts";
import { POST } from "../src/app/api/events/route.ts";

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

test.afterEach(() => removeWorkerEnv());

function eventRequest(
  body: string,
  headers: Record<string, string> = {},
): Request {
  return new Request("https://furma.tech/api/events", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

function recordingLimiter(keys: string[], success = true) {
  return {
    async limit({ key }: { key: string }) {
      keys.push(key);
      return { success };
    },
  };
}

function recordingDataset(points: unknown[]) {
  return {
    writeDataPoint(point: unknown) {
      points.push(point);
    },
  };
}

function workerEnv(limiterKeys: string[], points: unknown[], success = true) {
  return {
    PUBLIC_EVENT_RATE_LIMITER: recordingLimiter(limiterKeys, success),
    FURMA_EVENTS: recordingDataset(points),
  };
}

test("parseAnalyticsEventBody normalizes a minimal event", () => {
  assert.deepEqual(parseAnalyticsEventBody('{"name":"home_entry_action"}'), {
    ok: true,
    event: { name: "home_entry_action" },
  });
});

test("parseAnalyticsEventBody keeps a validated data subset", () => {
  assert.deepEqual(
    parseAnalyticsEventBody(
      '{"name":"contact_form_submit","data":{"interest":"pond","hasTried":true,"hasBrief":false}}',
    ),
    {
      ok: true,
      event: {
        name: "contact_form_submit",
        data: { interest: "pond", hasTried: true, hasBrief: false },
      },
    },
  );
});

test("parseAnalyticsEventBody refuses malformed and out-of-contract bodies", () => {
  const refused = [
    "",
    "   ",
    "not json",
    "null",
    "true",
    "42",
    '"home_entry_action"',
    "[]",
    "[1,2]",
    "{}",
    '{"name":42}',
    '{"name":null}',
    '{"name":"page_view"}',
    '{"name":"constructor"}',
    '{"data":{"action":"projects"}}',
    '{"name":"home_entry_action","extra":1}',
    '{"name":"home_entry_action","data":null}',
    '{"name":"home_entry_action","data":[]}',
    '{"name":"home_entry_action","data":"x"}',
    '{"name":"home_entry_action","data":5}',
    '{"name":"home_entry_action","data":{"bogus":"x"}}',
    '{"name":"home_entry_action","data":{"action":{"nested":1}}}',
    '{"name":"home_entry_action","data":{"action":["projects"]}}',
    '{"name":"home_entry_action","data":{"action":1e999}}',
    '{"name":"home_entry_action","data":{"action":-1e999}}',
    `{"name":"home_entry_action","data":{"action":"${"a".repeat(97)}"}}`,
    '{"name":"home_entry_action","data":{"action":"a\\nb"}}',
    '{"name":"home_entry_action","data":{"action":"a\\u0000b"}}',
    '{"name":"home_entry_action","data":{"action":"a\\u007fb"}}',
  ];
  for (const body of refused) {
    assert.deepEqual(parseAnalyticsEventBody(body), { ok: false }, body);
  }
});

test("parseAnalyticsEventBody accepts boundary strings and full key sets", () => {
  const action = "a".repeat(96);
  const parsed = parseAnalyticsEventBody(
    `{"name":"contact_form_submit","data":{"interest":"${action}","hasTried":true,"hasBrief":false,"hasShortlist":null}}`,
  );
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.event.data?.hasTried, true);
    assert.equal(parsed.event.data?.hasShortlist, null);
  }
});

test("analyticsDataPoint writes the fixed blob, double and index schema", () => {
  const point = analyticsDataPoint({
    name: "synthetic_full",
    data: {
      product: "pond",
      kind: "import",
      verdict: "fits",
      action: "copy",
      piece: "piece-1",
      card: "card-9",
      outcome: "won",
      interest: "qart",
      hasTried: true,
      hasBrief: false,
      hasShortlist: null,
      version: 4,
      printWidthMm: 62.5,
      notes: 7,
    },
  });
  assert.deepEqual(point.blobs, [
    "synthetic_full",
    "pond",
    "import",
    "fits",
    "copy",
    "piece-1",
    "card-9",
    "won",
    "qart",
    "true",
    "false",
    null,
  ]);
  assert.deepEqual(point.doubles, [1, 4, 62.5, 7]);
  assert.deepEqual(point.indexes, ["synthetic_full"]);
});

test("analyticsDataPoint nulls absent fields and marks absent numbers -1", () => {
  const point = analyticsDataPoint({ name: "home_entry_action" });
  assert.deepEqual(point.blobs, [
    "home_entry_action",
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  assert.deepEqual(point.doubles, [1, -1, -1, -1]);
  assert.deepEqual(point.indexes, ["home_entry_action"]);
});

test("POST /api/events writes one data point for a valid event inside the Worker", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const response = await POST(
    eventRequest('{"name":"home_entry_action","data":{"action":"projects"}}', {
      "cf-connecting-ip": "203.0.113.7",
    }),
  );
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
  assert.deepEqual(keys, ["events:caller:203.0.113.7"]);
  assert.equal(points.length, 1);
  assert.deepEqual(points[0], {
    blobs: [
      "home_entry_action",
      null,
      null,
      null,
      "projects",
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ],
    doubles: [1, -1, -1, -1],
    indexes: ["home_entry_action"],
  });
});

test("POST /api/events returns 502 when the dataset write throws", async () => {
  const keys: string[] = [];
  installWorkerEnv({
    PUBLIC_EVENT_RATE_LIMITER: recordingLimiter(keys),
    FURMA_EVENTS: {
      writeDataPoint() {
        throw new Error("dataset unavailable");
      },
    },
  });
  const response = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(response.status, 502);
  assert.equal(await response.text(), "");
});

test("POST /api/events drops a valid event silently outside the Worker", async () => {
  removeWorkerEnv();
  const response = await POST(
    eventRequest('{"name":"home_entry_action","data":{"action":"contact"}}'),
  );
  assert.equal(response.status, 204);
  assert.equal(await response.text(), "");
});

test("POST /api/events throttles a caller to 30 per 60s outside the Worker", async () => {
  removeWorkerEnv();
  const body = '{"name":"home_entry_action"}';
  for (let i = 0; i < 30; i += 1) {
    const response = await POST(
      eventRequest(body, { "cf-connecting-ip": "192.0.2.60" }),
    );
    assert.equal(response.status, 204, `event ${i + 1}`);
  }
  const refused = await POST(
    eventRequest(body, { "cf-connecting-ip": "192.0.2.60" }),
  );
  assert.equal(refused.status, 429);
  assert.equal(await refused.text(), "");
  const other = await POST(
    eventRequest(body, { "cf-connecting-ip": "192.0.2.61" }),
  );
  assert.equal(other.status, 204);
});

test("POST /api/events returns 429 and writes nothing for a denied caller", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points, false));
  const response = await POST(
    eventRequest("not json at all", { "cf-connecting-ip": "198.51.100.9" }),
  );
  assert.equal(response.status, 429);
  assert.equal(await response.text(), "");
  assert.deepEqual(keys, ["events:caller:198.51.100.9"]);
  assert.deepEqual(points, []);
});

test("POST /api/events fails closed when the limiter binding is missing inside the Worker", async () => {
  const points: unknown[] = [];
  installWorkerEnv({ FURMA_EVENTS: recordingDataset(points) });
  const response = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(response.status, 429);
  assert.deepEqual(points, []);
});

test("POST /api/events returns 204 without a write when the dataset binding is missing", async () => {
  const keys: string[] = [];
  installWorkerEnv({ PUBLIC_EVENT_RATE_LIMITER: recordingLimiter(keys) });
  const response = await POST(eventRequest('{"name":"home_entry_action"}'));
  assert.equal(response.status, 204);
  assert.deepEqual(keys, ["events:caller:anonymous"]);
});

test("POST /api/events refuses invalid bodies without writing", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  for (const body of [
    "not json",
    '{"name":"page_view"}',
    '{"name":"home_entry_action","data":{"bogus":1}}',
    '{"name":"home_entry_action","extra":1}',
  ]) {
    const response = await POST(eventRequest(body));
    assert.equal(response.status, 400, body);
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(points, []);
});

test("POST /api/events enforces the 2048 byte body cap", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));

  const exact = `{"name":"home_entry_action","data":{"action":"projects"}}`;
  const padded = exact + " ".repeat(ANALYTICS_EVENT_BODY_LIMIT - exact.length);
  assert.equal(new TextEncoder().encode(padded).byteLength, ANALYTICS_EVENT_BODY_LIMIT);
  const accepted = await POST(eventRequest(padded));
  assert.equal(accepted.status, 204);
  assert.equal(points.length, 1);

  const oversized = padded + " ";
  const refused = await POST(eventRequest(oversized));
  assert.equal(refused.status, 413);
  assert.equal(await refused.text(), "");
  assert.equal(points.length, 1);
});

test("POST /api/events never echoes payload content in refusals", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const secret = "visitor-typed-secret-text";
  const response = await POST(
    eventRequest(
      `{"name":"home_entry_action","data":{"action":"${secret}","bogus":"${secret}"}}`,
    ),
  );
  assert.equal(response.status, 400);
  const body = await response.text();
  assert.equal(body.includes(secret), false);
  assert.equal(points.length, 0);
});

test("POST /api/events rejects cross-origin, malformed Origin and cross-site requests with 403 before rate limiting", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const cases: Array<Record<string, string>> = [
    { origin: "https://evil.example" },
    { origin: "http://furma.tech" },
    { origin: "null" },
    { origin: "not-a-url" },
    { origin: "" },
    { "sec-fetch-site": "cross-site" },
    { origin: "https://furma.tech", "sec-fetch-site": "cross-site" },
  ];
  for (const headers of cases) {
    const response = await POST(
      eventRequest('{"name":"home_entry_action"}', headers),
    );
    assert.equal(response.status, 403, JSON.stringify(headers));
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(keys, []);
  assert.deepEqual(points, []);
});

test("POST /api/events rejects non-JSON Content-Type with 415 before rate limiting", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));
  const cases: Array<Record<string, string>> = [
    {},
    { "content-type": "text/plain" },
    { "content-type": "text/plain; charset=utf-8" },
    { "content-type": "application/x-www-form-urlencoded" },
    { "content-type": "multipart/form-data; boundary=abc" },
    { "content-type": "application/json-patch+json" },
  ];
  for (const headers of cases) {
    const request = new Request("https://furma.tech/api/events", {
      method: "POST",
      headers,
      body: '{"name":"home_entry_action"}',
    });
    const response = await POST(request);
    assert.equal(response.status, 415, JSON.stringify(headers));
    assert.equal(await response.text(), "");
  }
  assert.deepEqual(keys, []);
  assert.deepEqual(points, []);
});

test("POST /api/events accepts same-origin JSON, charset parameters and JSON Blob bodies", async () => {
  const keys: string[] = [];
  const points: unknown[] = [];
  installWorkerEnv(workerEnv(keys, points));

  const sameOrigin = await POST(
    eventRequest('{"name":"home_entry_action"}', {
      origin: "https://furma.tech",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json; charset=utf-8",
    }),
  );
  assert.equal(sameOrigin.status, 204);
  assert.equal(await sameOrigin.text(), "");

  const beaconRequest = new Request("https://furma.tech/api/events", {
    method: "POST",
    headers: { origin: "https://furma.tech" },
    body: new Blob(['{"name":"home_entry_action"}'], { type: "application/json" }),
  });
  const beacon = await POST(beaconRequest);
  assert.equal(beacon.status, 204);
  assert.equal(await beacon.text(), "");

  assert.equal(points.length, 2);
});
