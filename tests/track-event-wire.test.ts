import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";

const originalWindow = (globalThis as Record<string, unknown>).window;
const originalFetch = globalThis.fetch;
let importSeq = 0;

async function loadTrackEvent() {
  importSeq += 1;
  const mod = await import(`../src/lib/track-event.ts?case=${importSeq}`);
  return mod.trackEvent as (eventName: string, data?: Record<string, unknown>) => void;
}

type FetchCall = { url: string; init: RequestInit };

function installWindow(win: Record<string, unknown>) {
  (globalThis as Record<string, unknown>).window = win;
}

function beaconWindow(blobs: Blob[], mode: "ok" | "refuse" | "throw" = "ok") {
  return {
    navigator: {
      sendBeacon(_url: string, data: Blob) {
        if (mode === "throw") throw new Error("beacon refused");
        if (mode === "ok") {
          blobs.push(data);
          return true;
        }
        return false;
      },
    },
  };
}

async function beaconPayloads(blobs: Blob[]): Promise<unknown[]> {
  return Promise.all(blobs.map(async (blob) => JSON.parse(await blob.text())));
}

afterEach(() => {
  mock.timers.reset();
  if (originalWindow === undefined) {
    delete (globalThis as Record<string, unknown>).window;
  } else {
    (globalThis as Record<string, unknown>).window = originalWindow;
  }
  globalThis.fetch = originalFetch;
});

test("posts the normalized event to /api/events through sendBeacon", async () => {
  const blobs: Blob[] = [];
  installWindow(beaconWindow(blobs));
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "pond" });

  assert.equal(blobs.length, 1);
  assert.equal(blobs[0].type, "application/json");
  assert.deepEqual(await beaconPayloads(blobs), [
    { name: "try_link_copy", data: { product: "pond" } },
  ]);
});

test("omits the data key when no data argument is passed", async () => {
  const blobs: Blob[] = [];
  installWindow(beaconWindow(blobs));
  const trackEvent = await loadTrackEvent();

  trackEvent("home_entry_action");

  assert.deepEqual(await beaconPayloads(blobs), [{ name: "home_entry_action" }]);
});

test("drops disallowed keys from the payload", async () => {
  const blobs: Blob[] = [];
  installWindow(beaconWindow(blobs));
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "qart", message: "visitor text" });

  assert.deepEqual(await beaconPayloads(blobs), [
    { name: "try_link_copy", data: { product: "qart" } },
  ]);
});

test("omits data when every key is disallowed for the event", async () => {
  const blobs: Blob[] = [];
  installWindow(beaconWindow(blobs));
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { message: "visitor text", secret: "x" });

  assert.deepEqual(await beaconPayloads(blobs), [{ name: "try_link_copy" }]);
});

test("normalizes data values without mutating the caller object", async () => {
  const blobs: Blob[] = [];
  installWindow(beaconWindow(blobs));
  const trackEvent = await loadTrackEvent();
  const input = {
    interest: ["pond", "qart"],
    hasTried: true,
    hasBrief: null,
    hasShortlist: 2,
    hasVerdict: true,
    dropped: undefined,
    nested: { nope: true },
    badArray: ["ok", { nope: true }],
    message: "visitor text",
  };
  const before = structuredClone(input);

  trackEvent("contact_form_submit", input);

  const [payload] = (await beaconPayloads(blobs)) as Array<{
    data?: Record<string, unknown>;
  }>;
  assert.deepEqual(payload?.data, {
    interest: "pond,qart",
    hasTried: true,
    hasBrief: null,
    hasShortlist: 2,
    hasVerdict: true,
  });
  assert.deepEqual(input, before);
});

test("falls back to a keepalive credentialless fetch when sendBeacon is missing", async () => {
  const calls: FetchCall[] = [];
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, init: init ?? {} });
    return Promise.resolve(new Response(null, { status: 204 }));
  }) as typeof fetch;
  installWindow({ navigator: {} });
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "pond" });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/events");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.keepalive, true);
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(
    calls[0].init.body,
    '{"name":"try_link_copy","data":{"product":"pond"}}',
  );
});

test("falls back to keepalive fetch when sendBeacon refuses the event", async () => {
  const blobs: Blob[] = [];
  const calls: FetchCall[] = [];
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, init: init ?? {} });
    return Promise.resolve(new Response(null, { status: 204 }));
  }) as typeof fetch;
  installWindow(beaconWindow(blobs, "refuse"));
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "pond" });

  assert.deepEqual(blobs, []);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/events");
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(calls[0].init.headers, { "content-type": "application/json" });
  assert.equal(calls[0].init.keepalive, true);
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(
    calls[0].init.body,
    '{"name":"try_link_copy","data":{"product":"pond"}}',
  );
});

test("falls back to keepalive fetch when sendBeacon throws", async () => {
  const blobs: Blob[] = [];
  const calls: FetchCall[] = [];
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, init: init ?? {} });
    return Promise.resolve(new Response(null, { status: 204 }));
  }) as typeof fetch;
  installWindow(beaconWindow(blobs, "throw"));
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "pond" });

  assert.deepEqual(blobs, []);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/events");
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(calls[0].init.headers, { "content-type": "application/json" });
  assert.equal(calls[0].init.keepalive, true);
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(
    calls[0].init.body,
    '{"name":"try_link_copy","data":{"product":"pond"}}',
  );
});

test("does not fetch when sendBeacon accepts the event", async () => {
  const blobs: Blob[] = [];
  const calls: FetchCall[] = [];
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, init: init ?? {} });
    return Promise.resolve(new Response(null, { status: 204 }));
  }) as typeof fetch;
  installWindow(beaconWindow(blobs));
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "pond" });

  assert.equal(blobs.length, 1);
  assert.deepEqual(calls, []);
});

test("drops uncatalogued event names without touching the network", async () => {
  const blobs: Blob[] = [];
  const calls: FetchCall[] = [];
  installWindow(beaconWindow(blobs));
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, init: init ?? {} });
    return Promise.resolve(new Response(null));
  }) as typeof fetch;
  const trackEvent = await loadTrackEvent();
  const retired = ["showcase", "circuit_complete"].join("_");

  trackEvent("page_view", { product: "pond" });
  trackEvent("constructor");
  trackEvent(retired);

  assert.deepEqual(blobs, []);
  assert.deepEqual(calls, []);
});

test("never calls window.va and installs no queue", async () => {
  const vaCalls: unknown[][] = [];
  const blobs: Blob[] = [];
  const win: Record<string, unknown> = {
    va: (...args: unknown[]) => {
      vaCalls.push(args);
    },
    navigator: {
      sendBeacon(_url: string, data: Blob) {
        blobs.push(data);
        return true;
      },
    },
  };
  installWindow(win);
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "pond" });

  assert.equal(blobs.length, 1);
  assert.deepEqual(vaCalls, []);
  assert.equal(typeof win.va, "function");
});

test("sends each event once and schedules no timer retries", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const blobs: Blob[] = [];
  installWindow(beaconWindow(blobs));
  const trackEvent = await loadTrackEvent();

  trackEvent("try_link_copy", { product: "pond" });
  trackEvent("gambit_rulesheet_download", { product: "gambit-deck" });

  assert.equal(blobs.length, 2);
  mock.timers.tick(60_000);
  assert.equal(blobs.length, 2);
});

test("does nothing on the server and never throws", async () => {
  delete (globalThis as Record<string, unknown>).window;
  const trackEvent = await loadTrackEvent();
  assert.doesNotThrow(() => trackEvent("try_link_copy", { product: "pond" }));
  assert.doesNotThrow(() => trackEvent("try_link_copy"));
});

test("never throws when the transport fails", async () => {
  installWindow(beaconWindow([], "throw"));
  const trackEvent = await loadTrackEvent();
  assert.doesNotThrow(() => trackEvent("try_link_copy", { product: "pond" }));

  globalThis.fetch = (() => Promise.reject(new Error("offline"))) as typeof fetch;
  installWindow({ navigator: {} });
  const retry = await loadTrackEvent();
  assert.doesNotThrow(() => retry("try_link_copy", { product: "pond" }));
  await Promise.resolve();
});
