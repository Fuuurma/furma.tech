import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SITE_ORIGIN_ENV,
  LOCAL_SITE_ORIGIN,
  readSiteOrigin,
  validatePublicSiteOrigin,
} from "../src/lib/site-origin.ts";
import {
  WORKER_SIZE_LIMIT_BYTES,
  parseCompressedWorkerSizeBytes,
  workerSizeCheck,
} from "../scripts/deploy-check.mjs";

test("readSiteOrigin uses the configured public origin without a trailing slash", () => {
  assert.equal(
    readSiteOrigin({ [SITE_ORIGIN_ENV]: "https://furma-tech.example-workers.dev/" }),
    "https://furma-tech.example-workers.dev",
  );
});

test("readSiteOrigin falls back to the local origin when unset or invalid", () => {
  assert.equal(readSiteOrigin({}), LOCAL_SITE_ORIGIN);
  assert.equal(readSiteOrigin({ [SITE_ORIGIN_ENV]: "not a url" }), LOCAL_SITE_ORIGIN);
});

test("validatePublicSiteOrigin accepts a public https workers.dev origin", () => {
  const result = validatePublicSiteOrigin({
    [SITE_ORIGIN_ENV]: "https://furma-tech.example-workers.dev",
  });
  assert.deepEqual(result, {
    ok: true,
    origin: "https://furma-tech.example-workers.dev",
  });
});

test("validatePublicSiteOrigin rejects missing, non-https, loopback, and non-public origins", () => {
  assert.equal(validatePublicSiteOrigin({}).ok, false);
  assert.equal(
    validatePublicSiteOrigin({ [SITE_ORIGIN_ENV]: "http://example.com" }).ok,
    false,
  );
  assert.equal(
    validatePublicSiteOrigin({ [SITE_ORIGIN_ENV]: "https://localhost" }).ok,
    false,
  );
  assert.equal(
    validatePublicSiteOrigin({ [SITE_ORIGIN_ENV]: "https://127.0.0.1" }).ok,
    false,
  );
  assert.equal(
    validatePublicSiteOrigin({ [SITE_ORIGIN_ENV]: "https://[::1]" }).ok,
    false,
  );
  assert.equal(
    validatePublicSiteOrigin({ [SITE_ORIGIN_ENV]: "https://192.168.1.20" }).ok,
    false,
  );
});

test("validatePublicSiteOrigin rejects credentials, paths, queries, and fragments", () => {
  for (const origin of [
    "https://user:secret@example.com",
    "https://example.com/some-path",
    "https://example.com/?x=1",
    "https://example.com/#fragment",
  ]) {
    assert.equal(
      validatePublicSiteOrigin({ [SITE_ORIGIN_ENV]: origin }).ok,
      false,
      origin,
    );
  }
});

test("parseCompressedWorkerSizeBytes reads wrangler gzip output", () => {
  assert.equal(
    parseCompressedWorkerSizeBytes("Total Upload: 900.00 KiB / gzip: 123.45 KiB"),
    Math.round(123.45 * 1024),
  );
  assert.equal(
    parseCompressedWorkerSizeBytes("Total Upload: 8.00 MiB / gzip: 2.50 MiB"),
    Math.round(2.5 * 1024 * 1024),
  );
  assert.equal(parseCompressedWorkerSizeBytes("no size here"), null);
});

test("workerSizeCheck accepts output at or below the Workers Free limit", () => {
  assert.equal(workerSizeCheck(WORKER_SIZE_LIMIT_BYTES).ok, true);
  assert.equal(workerSizeCheck(WORKER_SIZE_LIMIT_BYTES - 1).ok, true);
});

test("workerSizeCheck rejects output above the 3 MiB Workers Free limit", () => {
  const result = workerSizeCheck(WORKER_SIZE_LIMIT_BYTES + 1);
  assert.equal(result.ok, false);
  assert.equal(result.limitBytes, 3 * 1024 * 1024);
});
