import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_ORIGIN_ENV, readSiteOrigin } from "../src/lib/site-origin.ts";

export const WORKER_FREE_COMPRESSED_LIMIT = 3 * 1024 * 1024;

export function parseDeployOutputRecord(contents) {
  if (typeof contents !== "string" || contents.trim() === "") {
    return { ok: false, reason: "missing" };
  }
  const lines = contents
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "");
  if (lines.length === 0) {
    return { ok: false, reason: "missing" };
  }
  let deployRecord = null;
  for (const line of lines) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      return { ok: false, reason: "malformed" };
    }
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      return { ok: false, reason: "malformed" };
    }
    if (entry.type === "deploy") {
      deployRecord = entry;
    }
  }
  if (deployRecord === null) {
    return { ok: false, reason: "missing" };
  }
  const bundle = deployRecord.bundle_size;
  if (bundle === null || typeof bundle !== "object" || Array.isArray(bundle)) {
    return { ok: false, reason: "malformed" };
  }
  const gzipBytes = bundle.gzip_bytes;
  if (
    typeof gzipBytes !== "number" ||
    !Number.isSafeInteger(gzipBytes) ||
    gzipBytes <= 0
  ) {
    return { ok: false, reason: "malformed" };
  }
  return { ok: true, gzipBytes };
}

export function compressedWorkerSizeCheck(
  gzipBytes,
  limit = WORKER_FREE_COMPRESSED_LIMIT,
) {
  const valid =
    typeof gzipBytes === "number" &&
    Number.isSafeInteger(gzipBytes) &&
    gzipBytes > 0;
  return {
    ok: valid && gzipBytes <= limit,
    limit,
  };
}

export function evaluateWorkerOutputFile(
  outputPath,
  limit = WORKER_FREE_COMPRESSED_LIMIT,
) {
  let contents;
  try {
    contents = readFileSync(outputPath, "utf8");
  } catch (error) {
    return {
      ok: false,
      reason: error && error.code === "ENOENT" ? "missing" : "unreadable",
      limit,
    };
  }
  const parsed = parseDeployOutputRecord(contents);
  if (!parsed.ok) {
    return { ok: false, reason: parsed.reason, limit };
  }
  const size = compressedWorkerSizeCheck(parsed.gzipBytes, limit);
  if (!size.ok) {
    return {
      ok: false,
      reason: "oversized",
      gzipBytes: parsed.gzipBytes,
      limit: size.limit,
    };
  }
  return { ok: true, gzipBytes: parsed.gzipBytes, limit: size.limit };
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
  process.exitCode = 1;
}

export function main() {
  const origin = readSiteOrigin(process.env);
  if (!origin.ok) {
    const detail =
      origin.reason === "missing"
        ? `${SITE_ORIGIN_ENV} is missing`
        : `${SITE_ORIGIN_ENV} is ${origin.reason}`;
    fail(`${detail}; set it to the public https workers.dev origin before deploying`);
    return;
  }

  const buildEnv = { ...process.env, [SITE_ORIGIN_ENV]: origin.origin };
  const build = run(pnpmCommand(), ["exec", "opennextjs-cloudflare", "build"], {
    stdio: "inherit",
    env: buildEnv,
  });
  if (build.error) {
    fail(`unable to start the OpenNext build: ${build.error.message}`);
    return;
  }
  if (build.status !== 0) {
    fail(`OpenNext build exited with status ${build.status}`);
    return;
  }

  const populateCache = run(
    pnpmCommand(),
    ["exec", "opennextjs-cloudflare", "populateCache", "local"],
    { stdio: "inherit", env: buildEnv },
  );
  if (populateCache.error) {
    fail(`unable to start cache population: ${populateCache.error.message}`);
    return;
  }
  if (populateCache.status !== 0) {
    fail(`cache population exited with status ${populateCache.status}`);
    return;
  }

  const workdir = mkdtempSync(join(tmpdir(), "furma-tech-deploy-check-"));
  try {
    const outputPath = join(workdir, "wrangler-output.json");
    const outdir = join(workdir, "bundle");
    const dryRunEnv = {
      ...buildEnv,
      WRANGLER_OUTPUT_FILE_PATH: outputPath,
    };
    delete dryRunEnv.WRANGLER_OUTPUT_FILE_DIRECTORY;
    const dryRun = run(
      pnpmCommand(),
      [
        "exec",
        "wrangler",
        "deploy",
        "--dry-run",
        "--outdir",
        outdir,
        "--var",
        `${SITE_ORIGIN_ENV}:${origin.origin}`,
      ],
      { env: dryRunEnv },
    );
    const output = `${dryRun.stdout ?? ""}\n${dryRun.stderr ?? ""}`;
    if (dryRun.error) {
      process.stderr.write(output);
      fail(`unable to start wrangler deploy --dry-run: ${dryRun.error.message}`);
      return;
    }
    if (dryRun.status !== 0) {
      process.stderr.write(output);
      fail(`wrangler deploy --dry-run exited with status ${dryRun.status}`);
      return;
    }

    const verdict = evaluateWorkerOutputFile(outputPath);
    if (!verdict.ok) {
      process.stderr.write(output);
      if (verdict.reason === "oversized") {
        fail(
          `compressed Worker size is ${verdict.gzipBytes} bytes, over the ${verdict.limit} byte Workers Free limit`,
        );
      } else {
        fail(
          `wrangler deploy record is ${verdict.reason}; no valid bundle_size.gzip_bytes was reported`,
        );
      }
      return;
    }

    process.stdout.write(output);
    console.log(
      `deploy:check ok: public origin ${origin.origin}; ` +
        `compressed Worker ${verdict.gzipBytes} bytes of ${verdict.limit}`,
    );
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
