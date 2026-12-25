#!/usr/bin/env node
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import {
  SITE_ORIGIN_ENV,
  validatePublicSiteOrigin,
} from "../src/lib/site-origin.ts";

export const WORKER_SIZE_LIMIT_BYTES = 3 * 1024 * 1024;

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OPENNEXT_CLI = join(
  ROOT,
  "node_modules",
  "@opennextjs",
  "cloudflare",
  "dist",
  "cli",
  "index.js",
);
const WRANGLER_CLI = join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const DRY_RUN_OUTDIR = join(ROOT, ".wrangler", "deploy-check");

const SIZE_UNITS = new Map([
  ["b", 1],
  ["kb", 1000],
  ["kib", 1024],
  ["mb", 1000 ** 2],
  ["mib", 1024 ** 2],
  ["gb", 1000 ** 3],
  ["gib", 1024 ** 3],
]);

export function parseCompressedWorkerSizeBytes(output) {
  const match = /gzip:\s*(\d+(?:\.\d+)?)\s*(gi?b|mi?b|ki?b|b)\b/i.exec(output);
  if (match === null) return null;
  const unit = SIZE_UNITS.get(match[2].toLowerCase());
  if (unit === undefined) return null;
  return Math.round(Number(match[1]) * unit);
}

export function workerSizeCheck(
  sizeBytes,
  limitBytes = WORKER_SIZE_LIMIT_BYTES,
) {
  return {
    ok: sizeBytes <= limitBytes,
    sizeBytes,
    limitBytes,
  };
}

function formatBytes(bytes) {
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(2)} MiB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(2)} KiB`;
  return `${bytes} B`;
}

function runNodeScript(script, args, label) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: ROOT,
    env: { ...process.env, CI: process.env.CI ?? "1" },
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${label} exited with status ${result.status ?? "unknown"}`);
  }
  return `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
}

function requireFile(path, description) {
  if (!existsSync(path)) {
    throw new Error(`${description} is missing at ${path}; run pnpm install first`);
  }
}

export function runDeployCheck(env = process.env) {
  const origin = validatePublicSiteOrigin(env);
  if (!origin.ok) {
    throw new Error(`deploy:check refuses the site origin: ${origin.reason}`);
  }
  console.log(`deploy:check public origin: ${origin.origin}`);
  requireFile(OPENNEXT_CLI, "the OpenNext Cloudflare CLI");
  requireFile(WRANGLER_CLI, "the Wrangler CLI");

  runNodeScript(OPENNEXT_CLI, ["build"], "opennextjs-cloudflare build");
  const dryRunOutput = runNodeScript(
    WRANGLER_CLI,
    ["deploy", "--dry-run", "--outdir", DRY_RUN_OUTDIR],
    "wrangler deploy --dry-run",
  );
  const compressedBytes = parseCompressedWorkerSizeBytes(dryRunOutput);
  if (compressedBytes === null) {
    throw new Error(
      "wrangler deploy --dry-run did not report a compressed Worker size",
    );
  }
  const size = workerSizeCheck(compressedBytes);
  if (!size.ok) {
    throw new Error(
      `compressed Worker is ${formatBytes(size.sizeBytes)}, over the ${formatBytes(size.limitBytes)} Workers Free limit`,
    );
  }
  console.log(
    `deploy:check compressed Worker size: ${formatBytes(size.sizeBytes)} of ${formatBytes(size.limitBytes)}`,
  );
  console.log("deploy:check passed");
}

const invokedPath = process.argv[1] === undefined ? "" : resolve(process.argv[1]);
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    runDeployCheck();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
