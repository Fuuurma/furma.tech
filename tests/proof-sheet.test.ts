import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { composeShortlistLetter } = await import(
  "../src/lib/try-shortlist-letter.ts"
);
const { portfolioExampleFor } = await import(
  "../src/lib/portfolio-examples.ts"
);

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

function read(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../${relativePath}`, import.meta.url)),
    "utf8",
  );
}

function srcExists(relativePath: string): boolean {
  return existsSync(
    fileURLToPath(new URL(`../src/${relativePath}`, import.meta.url)),
  );
}

function srcSources(): { path: string; source: string }[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
        files.push(path);
      }
    }
  };
  walk(SRC_DIR);
  return files.map((path) => ({
    path: relative(SRC_DIR, path),
    source: readFileSync(path, "utf8"),
  }));
}

const PACKET_SYMBOLS =
  /buildTryPacket|buildProofSheet|TryProofSheet|TryPacket|try-packet/;

test("the packet builder lib is gone", () => {
  assert.equal(srcExists("lib/try-packet.ts"), false);
});

test("the picker component is gone", () => {
  assert.equal(srcExists("components/portfolio/TryPacket.tsx"), false);
});

test("no src module builds or renders a proof sheet", () => {
  const hits = srcSources().filter(({ source }) =>
    PACKET_SYMBOLS.test(source),
  );
  assert.deepEqual(
    hits.map(({ path }) => path),
    [],
    "a packet or proof-sheet symbol is still referenced",
  );
});

test("the markdown packet filename is gone", () => {
  const hits = srcSources().filter(({ source }) =>
    source.includes("try-packet.md"),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("the packet download and print copy is gone", () => {
  for (const copy of [
    "Download try-packet",
    "Print proof sheet",
    "Nothing ticked yet",
    "A colleague shared this shortlist",
  ]) {
    const hits = srcSources().filter(({ source }) => source.includes(copy));
    assert.deepEqual(hits.map(({ path }) => path), [], copy);
  }
});

test("the packet events stay unfired", () => {
  for (const { path, source } of srcSources()) {
    for (const name of ["try_packet_download", "proof_sheet_print"]) {
      assert.doesNotMatch(
        source,
        new RegExp(`trackEvent\\(\\s*["']${name}["']`),
        `${path} still fires ${name}`,
      );
    }
  }
});

test("the packet storage literal stays inside the shortlist lib", () => {
  const holders = srcSources().filter(({ source }) =>
    source.includes("furma-portfolio-shortlist"),
  );
  assert.deepEqual(
    holders.map(({ path }) => path),
    ["lib/try-shortlist.ts"],
  );
});

test("the packet change event stays inside the shortlist lib", () => {
  const holders = srcSources().filter(({ source }) =>
    source.includes("furma:portfolio-shortlist-change"),
  );
  assert.deepEqual(
    holders.map(({ path }) => path),
    ["lib/try-shortlist.ts"],
  );
});

test("the packet class names survive only in the stylesheet", () => {
  const hits = srcSources().filter(({ source }) =>
    /try-proof-sheet|try-packet/.test(source),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("the proof-sheet stylesheet stays for the case pages", () => {
  assert.equal(srcExists("components/portfolio/proof-sheet.css"), true);
  const page = read("src/app/portfolio/page.tsx");
  assert.match(page, /proof-sheet\.css/);
});

test("the per-product try door stays live", () => {
  assert.equal(srcExists("components/portfolio/TryLink.tsx"), true);
  assert.equal(srcExists("lib/try-link.ts"), true);
  const link = read("src/components/portfolio/TryLink.tsx");
  assert.match(link, /A colleague shared this try/);
});

test("the portfolio examples still feed the letter path", () => {
  for (const project of HOME_PROJECTS) {
    const example = portfolioExampleFor(project.id);
    assert.ok(example, `${project.id} keeps its example`);
    assert.ok(example.action.length > 0);
    assert.ok(example.href.startsWith("/portfolio/"));
  }
  for (const project of ARCHIVED_PROJECTS) {
    assert.equal(
      portfolioExampleFor(project.id),
      undefined,
      `${project.id} stays out of the advertised examples`,
    );
  }
});

test("the shortlist letter still composes from the catalogue", () => {
  const letter = composeShortlistLetter(["pond", "tic-tac-toe"]);
  assert.ok(letter);
  assert.ok(letter.includes("Pond"));
  assert.ok(letter.includes("Tic-Tac-Toe"));
  assert.ok(letter.includes("/portfolio/pond"));
});

test("the retired packet leaves no markdown doors behind", () => {
  const hits = srcSources().filter(({ source }) =>
    /buildProofSheet|TryProofSheet/.test(source),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});
