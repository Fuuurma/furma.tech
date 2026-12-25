import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { SITE_ORIGIN_ENV, readSiteOrigin } from "../src/lib/site-origin.ts";

export const WORKER_FREE_COMPRESSED_LIMIT = 3 * 1024 * 1024;

function stripAnsi(value) {
  return stripVTControlCharacters(value);
}

export function parseWranglerGzipBytes(output) {
  const match = stripAnsi(output).match(
    /Total Upload:\s*[^\n/]+\/\s*gzip:\s*(\d+(?:\.\d+)?)\s*(B|KiB|MiB|GiB)/i,
  );
  if (!match) return null;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multiplier =
    unit === "gib" ? 1024 ** 3 : unit === "mib" ? 1024 ** 2 : unit === "kib" ? 1024 : 1;
  return Math.round(value * multiplier);
}

export function compressedWorkerSizeCheck(bytes, limit = WORKER_FREE_COMPRESSED_LIMIT) {
  return {
    ok: typeof bytes === "number" && Number.isFinite(bytes) && bytes <= limit,
    limit,
  };
}

function pnpmCommand() {
  return process.platform === "win32" ? "pnpm.cmd" : "pnpm";
}

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: resolve(fileURLToPath(new URL("..", import.meta.url))),
    encoding: "utf8",
    env: process.env,
    ...options,
  });
}

function fail(message) {
  console.error(`deploy:check failed: ${message}`);
  process.exit(1);
}

export function main() {
  const origin = readSiteOrigin(process.env);
  if (!origin.ok) {
    const detail =
      origin.reason === "missing"
        ? "NEXT_PUBLIC_SITE_ORIGIN is missing"
        : `NEXT_PUBLIC_SITE_ORIGIN is ${origin.reason}`;
    fail(`${detail}; set it to the public https workers.dev origin before deploying`);
  }

  const build = run(pnpmCommand(), ["exec", "opennextjs-cloudflare", "build"], {
    stdio: "inherit",
  });
  if (build.error) fail(`unable to start the OpenNext build: ${build.error.message}`);
  if (build.status !== 0) fail(`OpenNext build exited with status ${build.status}`);

  const populateCache = run(pnpmCommand(), [
    "exec",
    "opennextjs-cloudflare",
    "populateCache",
    "local",
  ], { stdio: "inherit" });
  if (populateCache.error) fail(`unable to start cache population: ${populateCache.error.message}`);
  if (populateCache.status !== 0) {
    fail(`cache population exited with status ${populateCache.status}`);
  }

  const outdir = mkdtempSync(join(tmpdir(), "furma-tech-worker-"));
  const deployVar = `${SITE_ORIGIN_ENV}:${origin.origin}`;
  const dryRun = run(pnpmCommand(), [
    "exec",
    "wrangler",
    "deploy",
    "--dry-run",
    "--outdir",
    outdir,
    "--var",
    deployVar,
  ]);
  const output = `${dryRun.stdout ?? ""}\n${dryRun.stderr ?? ""}`;
  if (dryRun.error) fail(`unable to start wrangler deploy --dry-run: ${dryRun.error.message}`);
  if (dryRun.status !== 0) {
    process.stderr.write(output);
    fail(`wrangler deploy --dry-run exited with status ${dryRun.status}`);
  }

  const gzipBytes = parseWranglerGzipBytes(output);
  const size = compressedWorkerSizeCheck(gzipBytes);
  if (!size.ok) {
    const measured = gzipBytes === null ? "unreported" : `${gzipBytes} bytes`;
    fail(
      `compressed Worker size is ${measured}, over the ${size.limit} byte Workers Free limit`,
    );
  }

  process.stdout.write(output);
  console.log(
    `deploy:check ok: public origin ${origin.origin}; ` +
      `compressed Worker ${gzipBytes} bytes of ${size.limit}`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
