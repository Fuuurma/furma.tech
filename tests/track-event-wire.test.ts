import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, mock, test } from "node:test";

const originalWindow = (globalThis as Record<string, unknown>).window;
let importSeq = 0;

async function loadTrackEvent() {
  importSeq += 1;
  const mod = await import(`../src/lib/track-event.ts?case=${importSeq}`);
  return mod.trackEvent as (eventName: string, data?: Record<string, unknown>) => void;
}

afterEach(() => {
  mock.timers.reset();
  if (originalWindow === undefined) {
    delete (globalThis as Record<string, unknown>).window;
  } else {
    (globalThis as Record<string, unknown>).window = originalWindow;
  }
});

test("sends the SDK wire shape with name and data when window.va is present", async () => {
  const calls: unknown[][] = [];
  (globalThis as Record<string, unknown>).window = {
    va: (...args: unknown[]) => {
      calls.push(args);
    },
  };
  const trackEvent = await loadTrackEvent();

  trackEvent("x", { product: "pond" });

  assert.deepEqual(calls, [["event", { name: "x", data: { product: "pond" } }]]);
  assert.equal("eventName" in ((calls[0]?.[1] as Record<string, unknown>) ?? {}), false);
});

test("omits data when no data argument is passed", async () => {
  const calls: unknown[][] = [];
  (globalThis as Record<string, unknown>).window = {
    va: (...args: unknown[]) => {
      calls.push(args);
    },
  };
  const trackEvent = await loadTrackEvent();

  trackEvent("x");

  assert.deepEqual(calls, [["event", { name: "x" }]]);
  assert.equal("data" in ((calls[0]?.[1] as Record<string, unknown>) ?? {}), false);
});

test("normalizes data values without mutating the caller object", async () => {
  const calls: unknown[][] = [];
  (globalThis as Record<string, unknown>).window = {
    va: (...args: unknown[]) => {
      calls.push(args);
    },
  };
  const trackEvent = await loadTrackEvent();
  const input = {
    name: "pond",
    count: 2,
    enabled: true,
    missing: null,
    dropped: undefined,
    nested: { nope: true },
    ids: ["pond", "qart"],
    mixed: [1, "a", false],
    badArray: ["ok", { nope: true }],
  };
  const before = structuredClone(input);

  trackEvent("x", input);

  assert.deepEqual(calls, [
    [
      "event",
      {
        name: "x",
        data: {
          name: "pond",
          count: 2,
          enabled: true,
          missing: null,
          ids: "pond,qart",
          mixed: "1,a,false",
        },
      },
    ],
  ]);
  assert.deepEqual(input, before);
});

test("does not install a window.va queue while waiting for the SDK", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const win: Record<string, unknown> = {};
  (globalThis as Record<string, unknown>).window = win;
  const trackEvent = await loadTrackEvent();

  trackEvent("queued", { n: 1 });

  assert.equal("va" in win, false);
});

test("retries at 0 ms and flushes queued events in order when window.va appears", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const calls: unknown[][] = [];
  (globalThis as Record<string, unknown>).window = {};
  const trackEvent = await loadTrackEvent();

  trackEvent("first", { a: 1 });
  trackEvent("second");
  assert.deepEqual(calls, []);

  (globalThis as { window: { va?: (...args: unknown[]) => void } }).window.va = (...args: unknown[]) => {
    calls.push(args);
  };

  mock.timers.tick(0);
  assert.deepEqual(calls, [
    ["event", { name: "first", data: { a: 1 } }],
    ["event", { name: "second" }],
  ]);

  mock.timers.tick(2000);
  assert.deepEqual(calls, [
    ["event", { name: "first", data: { a: 1 } }],
    ["event", { name: "second" }],
  ]);
});

test("retries every 250 ms for at most 8 further times then discards pending events and stops", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  (globalThis as Record<string, unknown>).window = {};
  const trackEvent = await loadTrackEvent();

  trackEvent("lost", { x: 1 });

  mock.timers.tick(0);
  for (let i = 0; i < 8; i += 1) {
    mock.timers.tick(250);
  }

  const calls: unknown[][] = [];
  (globalThis as { window: { va?: (...args: unknown[]) => void } }).window.va = (...args: unknown[]) => {
    calls.push(args);
  };

  mock.timers.tick(2000);
  assert.deepEqual(calls, []);
});

test("flushes on the last scheduled retry", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  (globalThis as Record<string, unknown>).window = {};
  const trackEvent = await loadTrackEvent();

  trackEvent("late");

  mock.timers.tick(0);
  for (let i = 0; i < 7; i += 1) {
    mock.timers.tick(250);
  }

  const calls: unknown[][] = [];
  (globalThis as { window: { va?: (...args: unknown[]) => void } }).window.va = (...args: unknown[]) => {
    calls.push(args);
  };

  mock.timers.tick(250);
  assert.deepEqual(calls, [["event", { name: "late" }]]);
});

test("flushes pending events before a call made after window.va appears", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const calls: unknown[][] = [];
  (globalThis as Record<string, unknown>).window = {};
  const trackEvent = await loadTrackEvent();

  trackEvent("queued", { n: 1 });
  (globalThis as { window: { va?: (...args: unknown[]) => void } }).window.va = (...args: unknown[]) => {
    calls.push(args);
  };
  trackEvent("current", { n: 2 });

  assert.deepEqual(calls, [
    ["event", { name: "queued", data: { n: 1 } }],
    ["event", { name: "current", data: { n: 2 } }],
  ]);
});

test("does nothing on the server and never throws or starts a timer", async () => {
  delete (globalThis as Record<string, unknown>).window;
  let timerCalls = 0;
  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
    timerCalls += 1;
    return originalSetTimeout(handler, timeout, ...(args as []));
  }) as typeof setTimeout;
  try {
    const trackEvent = await loadTrackEvent();
    assert.doesNotThrow(() => trackEvent("server", { ok: true }));
    assert.doesNotThrow(() => trackEvent("server-no-data"));
    assert.equal(timerCalls, 0);
  } finally {
    globalThis.setTimeout = originalSetTimeout;
  }
});

test("pins the wire contract to the installed @vercel/analytics track implementation", () => {
  const source = readFileSync(new URL("../node_modules/@vercel/analytics/dist/index.mjs", import.meta.url), "utf8");
  assert.match(source, /"event",\s*\{\s*name:\s*name2/);
  assert.doesNotMatch(source, /eventName/);
});
