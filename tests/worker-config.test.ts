import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = JSON.parse(
  readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"),
) as {
  workers_dev?: boolean;
  routes?: Array<{ pattern?: string; zone_name?: string }>;
  ratelimits?: Array<{ name?: string; namespace_id?: string }>;
  analytics_engine_datasets?: Array<{ binding?: string; dataset?: string }>;
};

test("workers.dev is not enabled", () => {
  assert.notEqual(config.workers_dev, true);
});

test("furma.tech route and bindings remain", () => {
  assert.deepEqual(config.routes, [
    { pattern: "furma.tech", zone_name: "furma.tech" },
  ]);
  assert.deepEqual(
    (config.ratelimits ?? []).map((entry) => entry.name),
    [
      "CONTACT_EMAIL_RATE_LIMITER",
      "CONTACT_CALLER_RATE_LIMITER",
      "PUBLIC_EVENT_RATE_LIMITER",
    ],
  );
  assert.deepEqual(config.analytics_engine_datasets, [
    { binding: "FURMA_EVENTS", dataset: "furma_site_events" },
  ]);
});
