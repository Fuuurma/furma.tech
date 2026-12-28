import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";

import {
  WORKER_FREE_COMPRESSED_LIMIT,
  compressedWorkerSizeCheck,
  evaluateWorkerOutputFile,
  parseDeployOutputRecord,
} from "../scripts/deploy-check.mjs";
import {
  SITE_ORIGIN_ENV,
  getSiteOrigin,
  readSiteOrigin,
  siteOrigin,
  validateSiteOrigin,
} from "../src/lib/site-origin.ts";
import { SECURITY_HEADERS } from "../src/lib/security-headers.ts";
import { buildStudioJsonLd } from "../src/lib/structured-data.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = specifier.slice(2);
      const base = new URL("../src/" + target, import.meta.url);
      if (!target.match(/\.(ts|js|mjs|cjs|json|tsx|jsx)$/)) {
        try {
          return nextResolve(base.href + ".ts", context);
        } catch {
          return nextResolve(base.href, context);
        }
      }
      return nextResolve(base.href, context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !specifier.match(/\.(ts|js|mjs|cjs|json|css|svg|png|jpg|ico)$/)
    ) {
      try {
        return nextResolve(specifier + ".ts", context);
      } catch {
        return nextResolve(specifier, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { default: robots } = await import("../src/app/robots.ts");
const { default: sitemap } = await import("../src/app/sitemap.ts");

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LIMIT = 3 * 1024 * 1024;
const ORIGINAL_SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN;

function withSiteOrigin<T>(origin: string | undefined, run: () => T): T {
  if (origin === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
  } else {
    process.env.NEXT_PUBLIC_SITE_ORIGIN = origin;
  }
  try {
    return run();
  } finally {
    if (ORIGINAL_SITE_ORIGIN === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SITE_ORIGIN = ORIGINAL_SITE_ORIGIN;
    }
  }
}

function deployRecordLine(gzipBytes: unknown): string {
  return `${JSON.stringify({
    type: "deploy",
    version: 1,
    worker_name: "furma-tech",
    bundle_size: { raw_bytes: 9_000_000, gzip_bytes: gzipBytes },
  })}\n`;
}

function evaluateFixture(contents: string | null) {
  const dir = mkdtempSync(join(tmpdir(), "deploy-gate-"));
  try {
    const file = join(dir, "wrangler-output.json");
    if (contents !== null) writeFileSync(file, contents);
    return evaluateWorkerOutputFile(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let qartSequence = 0;

async function renderQArtHero(origin: string | undefined): Promise<string> {
  qartSequence += 1;
  const suffix = `${process.pid}-${qartSequence}`;
  const originName = `qart-origin-${suffix}.mjs`;
  const heroName = `qart-hero-${suffix}.mjs`;
  const originPath = fileURLToPath(new URL(`./${originName}`, import.meta.url));
  const heroPath = fileURLToPath(new URL(`./${heroName}`, import.meta.url));
  try {
    const originSource = readFileSync(
      new URL("../src/lib/site-origin.ts", import.meta.url),
      "utf8",
    );
    const heroSource = readFileSync(
      new URL("../src/components/heroes/QArtHero.tsx", import.meta.url),
      "utf8",
    ).replace('from "@/lib/site-origin"', `from "./${originName}"`);
    writeFileSync(
      originPath,
      transpileModule(originSource, {
        compilerOptions: {
          module: ModuleKind.ES2022,
          target: ScriptTarget.ES2022,
        },
        fileName: "site-origin.ts",
      }).outputText,
    );
    writeFileSync(
      heroPath,
      transpileModule(heroSource, {
        compilerOptions: {
          module: ModuleKind.ES2022,
          target: ScriptTarget.ES2022,
          jsx: JsxEmit.ReactJSX,
        },
        fileName: "QArtHero.tsx",
      }).outputText,
    );
    const { QArtHero } = await import(pathToFileURL(heroPath).href);
    return withSiteOrigin(origin, () =>
      renderToStaticMarkup(createElement(QArtHero)),
    );
  } finally {
    rmSync(originPath, { force: true });
    rmSync(heroPath, { force: true });
  }
}

test("the Worker deployment contract is the furma-tech workers.dev service", () => {
  const wrangler = JSON.parse(
    readFileSync(join(ROOT, "wrangler.jsonc"), "utf8"),
  );
  assert.equal(wrangler.name, "furma-tech");
  assert.equal(wrangler.main, ".open-next/worker.js");
  assert.equal(wrangler.workers_dev, true);
  assert.equal(wrangler.route, undefined);
  assert.equal(wrangler.routes, undefined);
  assert.deepEqual(wrangler.assets, {
    directory: ".open-next/assets",
    binding: "ASSETS",
  });
  assert.ok(wrangler.compatibility_flags.includes("nodejs_compat"));
});

test("the Worker declares the contact and public-event rate-limit bindings", () => {
  const wrangler = JSON.parse(
    readFileSync(join(ROOT, "wrangler.jsonc"), "utf8"),
  );
  assert.deepEqual(wrangler.ratelimits, [
    {
      name: "CONTACT_EMAIL_RATE_LIMITER",
      namespace_id: "9102601",
      simple: { limit: 5, period: 60 },
    },
    {
      name: "CONTACT_CALLER_RATE_LIMITER",
      namespace_id: "9102602",
      simple: { limit: 15, period: 60 },
    },
    {
      name: "PUBLIC_EVENT_RATE_LIMITER",
      namespace_id: "9102603",
      simple: { limit: 30, period: 60 },
    },
  ]);
});

test("the Worker binds the furma_site_events Analytics Engine dataset", () => {
  const wrangler = JSON.parse(
    readFileSync(join(ROOT, "wrangler.jsonc"), "utf8"),
  );
  assert.deepEqual(wrangler.analytics_engine_datasets, [
    { binding: "FURMA_EVENTS", dataset: "furma_site_events" },
  ]);
});

test("deploy commands, dependencies, ignores and build approvals are wired", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  assert.equal(pkg.scripts["deploy:check"], "node scripts/deploy-check.mjs");
  assert.match(
    pkg.scripts["deploy:site"],
    /^pnpm deploy:check && wrangler deploy\b/,
  );
  assert.match(pkg.scripts["deploy:site"], /NEXT_PUBLIC_SITE_ORIGIN/);
  assert.equal(typeof pkg.devDependencies["@opennextjs/cloudflare"], "string");
  assert.equal(typeof pkg.devDependencies.wrangler, "string");
  assert.equal(pkg.dependencies["@vercel/analytics"], undefined);
  assert.equal(pkg.dependencies["@vercel/speed-insights"], undefined);

  const gitignore = readFileSync(join(ROOT, ".gitignore"), "utf8").split(
    /\r?\n/,
  );
  for (const pattern of [".open-next/", ".wrangler/"]) {
    assert.ok(gitignore.includes(pattern), `.gitignore misses ${pattern}`);
    assert.ok(
      pkg.scripts.lint.includes(`--ignore-pattern ${pattern}`),
      `lint must ignore ${pattern}`,
    );
  }

  const workspace = readFileSync(join(ROOT, "pnpm-workspace.yaml"), "utf8");
  assert.match(workspace, /allowBuilds:[\s\S]*esbuild:\s*true/);
  assert.match(workspace, /allowBuilds:[\s\S]*workerd:\s*true/);

  const lock = readFileSync(join(ROOT, "pnpm-lock.yaml"), "utf8");
  assert.ok(lock.includes("'@opennextjs/cloudflare':"));
  assert.ok(lock.includes("wrangler:"));
  assert.equal(lock.includes("@vercel/analytics"), false);
  assert.equal(lock.includes("@vercel/speed-insights"), false);
});

test("the served CSP drops Vercel origins and keeps the remaining security headers", () => {
  const csp =
    SECURITY_HEADERS.find((header) => header.key === "Content-Security-Policy")
      ?.value ?? "";
  assert.equal(csp.includes("vercel"), false);
  assert.ok(csp.includes("default-src 'self'"));
  assert.ok(csp.includes("frame-ancestors 'none'"));
  const keys = SECURITY_HEADERS.map((header) => header.key);
  for (const key of [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
  ]) {
    assert.ok(keys.includes(key), `missing ${key}`);
  }
});

test("an explicit https public origin is normalized without a trailing slash", () => {
  assert.deepEqual(validateSiteOrigin("https://furma-tech.example.workers.dev/"), {
    ok: true,
    origin: "https://furma-tech.example.workers.dev",
  });
  assert.deepEqual(
    validateSiteOrigin("  https://furma-tech.example.workers.dev/  "),
    {
      ok: true,
      origin: "https://furma-tech.example.workers.dev",
    },
  );
});

test("missing, malformed, credentialed, non-HTTPS and origin-external inputs are rejected", () => {
  const cases: Array<[string | null | undefined, string]> = [
    [undefined, "missing"],
    [null, "missing"],
    ["", "missing"],
    ["   ", "missing"],
    ["not a url", "invalid"],
    ["https://", "invalid"],
    ["http://furma-tech.example.workers.dev", "not-https"],
    ["ftp://furma-tech.example.workers.dev", "not-https"],
    ["https://user@example.com", "not-origin"],
    ["https://user:secret@example.com", "not-origin"],
    ["https://example.com/path", "not-origin"],
    ["https://example.com//", "not-origin"],
    ["https://example.com/?x=1", "not-origin"],
    ["https://example.com/#fragment", "not-origin"],
  ];
  for (const [input, reason] of cases) {
    assert.deepEqual(validateSiteOrigin(input), { ok: false, reason }, String(input));
  }
});

test("loopback aliases and IPv6 forms are rejected", () => {
  for (const origin of [
    "https://localhost",
    "https://localhost.",
    "https://LOCALHOST",
    "https://preview.localhost",
    "https://localhost.localdomain",
    "https://127.0.0.1",
    "https://127.0.0.254",
    "https://127.1",
    "https://2130706433",
    "https://0x7f000001",
    "https://0177.0.0.1",
    "https://0.0.0.0",
    "https://[::1]",
    "https://[0:0:0:0:0:0:0:1]",
    "https://[::ffff:127.0.0.1]",
    "https://[::ffff:7f00:1]",
    "https://[::127.0.0.1]",
    "https://[::]",
  ]) {
    assert.deepEqual(validateSiteOrigin(origin), { ok: false, reason: "loopback" }, origin);
  }
});

test("the studio domain is used only when the public variable explicitly says so", () => {
  assert.deepEqual(readSiteOrigin({}), { ok: false, reason: "missing" });
  assert.deepEqual(getSiteOrigin({}), null);
  assert.deepEqual(readSiteOrigin({ [SITE_ORIGIN_ENV]: "https://furma.tech" }), {
    ok: true,
    origin: "https://furma.tech",
  });
  assert.equal(
    getSiteOrigin({ [SITE_ORIGIN_ENV]: "https://furma.tech/" }),
    "https://furma.tech",
  );
});

test("siteOrigin reads the public env directly and accepts explicit injection", () => {
  const source = readFileSync(join(ROOT, "src/lib/site-origin.ts"), "utf8");
  assert.match(source, /process\.env\.NEXT_PUBLIC_SITE_ORIGIN/);
  assert.equal(
    siteOrigin("https://furma-tech.example.workers.dev/"),
    "https://furma-tech.example.workers.dev",
  );
  assert.equal(siteOrigin("http://furma-tech.example.workers.dev"), null);
  assert.equal(siteOrigin("https://localhost"), null);
  assert.equal(withSiteOrigin(undefined, () => siteOrigin()), null);
  assert.equal(
    withSiteOrigin("https://furma-tech.example.workers.dev", () => siteOrigin()),
    "https://furma-tech.example.workers.dev",
  );
});

test("deploy:check stops before building on missing or invalid origins", () => {
  const baseEnv: NodeJS.ProcessEnv = { ...process.env, PATH: "" };
  delete baseEnv.NEXT_PUBLIC_SITE_ORIGIN;
  const script = join(ROOT, "scripts/deploy-check.mjs");

  const missing = spawnSync(process.execPath, [script], {
    cwd: ROOT,
    encoding: "utf8",
    env: baseEnv,
  });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /deploy:check failed: NEXT_PUBLIC_SITE_ORIGIN is missing/);

  const notHttps = spawnSync(process.execPath, [script], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...baseEnv, NEXT_PUBLIC_SITE_ORIGIN: "http://furma-tech.example.workers.dev" },
  });
  assert.equal(notHttps.status, 1);
  assert.match(notHttps.stderr, /deploy:check failed: NEXT_PUBLIC_SITE_ORIGIN is not-https/);
});

test("deploy output record parser reads the deploy bundle_size.gzip_bytes", () => {
  const record = parseDeployOutputRecord(
    deployRecordLine(WORKER_FREE_COMPRESSED_LIMIT).trim(),
  );
  assert.deepEqual(record, {
    ok: true,
    gzipBytes: WORKER_FREE_COMPRESSED_LIMIT,
  });

  const withOtherRecords = [
    JSON.stringify({ type: "version_upload", version_id: "abc" }),
    deployRecordLine(WORKER_FREE_COMPRESSED_LIMIT).trim(),
    JSON.stringify({ type: "deployment", id: "def" }),
  ].join("\r\n");
  assert.deepEqual(parseDeployOutputRecord(withOtherRecords), {
    ok: true,
    gzipBytes: WORKER_FREE_COMPRESSED_LIMIT,
  });
});

test("the compressed worker gate holds exactly at 3,145,728 bytes", () => {
  assert.deepEqual(evaluateFixture(deployRecordLine(3_145_728)), {
    ok: true,
    gzipBytes: 3_145_728,
    limit: LIMIT,
  });
  assert.deepEqual(compressedWorkerSizeCheck(WORKER_FREE_COMPRESSED_LIMIT), {
    ok: true,
    limit: LIMIT,
  });
});

test("the compressed worker gate fails at 3,145,729 bytes", () => {
  assert.deepEqual(evaluateFixture(deployRecordLine(3_145_729)), {
    ok: false,
    reason: "oversized",
    gzipBytes: 3_145_729,
    limit: LIMIT,
  });
  assert.deepEqual(compressedWorkerSizeCheck(WORKER_FREE_COMPRESSED_LIMIT + 1), {
    ok: false,
    limit: LIMIT,
  });
});

test("the compressed worker gate fails closed on missing records and files", () => {
  const expected = { ok: false, reason: "missing", limit: LIMIT };
  assert.deepEqual(evaluateFixture(null), expected);
  assert.deepEqual(evaluateFixture(""), expected);
  assert.deepEqual(evaluateFixture("\n\n"), expected);
  assert.deepEqual(
    evaluateFixture(`${JSON.stringify({ type: "version_upload" })}\n`),
    expected,
  );
});

test("the compressed worker gate fails closed on malformed records", () => {
  const expected = { ok: false, reason: "malformed", limit: LIMIT };
  for (const contents of [
    "not json\n",
    "[]\n",
    `${JSON.stringify({ type: "deploy" })}\n`,
    `${JSON.stringify({ type: "deploy", bundle_size: null })}\n`,
    `${JSON.stringify({ type: "deploy", bundle_size: {} })}\n`,
    deployRecordLine("3145728"),
    deployRecordLine(3145728.5),
    deployRecordLine(0),
    deployRecordLine(-1),
    deployRecordLine(null),
    `${deployRecordLine(3145728).trim()}\nnot json\n`,
  ]) {
    assert.deepEqual(evaluateFixture(contents), expected, contents);
  }
});

test("structured data requires an explicit origin and emits no production host", () => {
  const origin = "https://furma-tech.example.workers.dev";
  const serialized = JSON.stringify(buildStudioJsonLd(origin));
  assert.ok(serialized.includes(origin));
  assert.equal(serialized.includes("https://furma.tech"), false);
  assert.throws(
    () => buildStudioJsonLd(undefined as unknown as string),
    /explicit base URL/,
  );
});

test("robots and sitemap use the configured origin and omit it when unset", () => {
  const origin = "https://furma-tech.example.workers.dev";
  const configured = withSiteOrigin(origin, () => ({
    robots: robots(),
    sitemap: sitemap(),
  }));
  assert.deepEqual(configured.robots.sitemap, [`${origin}/sitemap.xml`]);
  assert.equal(configured.robots.host, origin);
  assert.ok(configured.sitemap.length > 0);
  assert.ok(configured.sitemap.every((entry) => entry.url.startsWith(origin)));
  assert.equal(JSON.stringify(configured).includes("furma.tech"), false);

  const unset = withSiteOrigin(undefined, () => ({
    robots: robots(),
    sitemap: sitemap(),
  }));
  assert.equal(unset.robots.sitemap, undefined);
  assert.equal(unset.robots.host, undefined);
  assert.deepEqual(unset.sitemap, []);
  assert.equal(JSON.stringify(unset).includes("furma.tech"), false);
});

test("the QArt SVG sample uses only the configured origin", async () => {
  const origin = "https://furma-tech.example.workers.dev";
  const configured = await renderQArtHero(origin);
  assert.ok(configured.includes(origin));
  assert.equal(configured.includes("https://furma.tech"), false);
  const unset = await renderQArtHero(undefined);
  assert.equal(unset.includes("furma.tech"), false);
});

test("no studio source emits the unresolvable production domain", () => {
  function walk(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? walk(path) : [path];
    });
  }
  const offenders = walk(join(ROOT, "src"))
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .filter((file) => readFileSync(file, "utf8").includes("https://furma.tech"));
  assert.deepEqual(offenders, []);
});
