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

const {
  normalizeShortlist,
  encodeShortlistHash,
  decodeShortlistHash,
  parseStoredShortlist,
  serializeShortlist,
  TRY_SHORTLIST_STORAGE_KEY,
  TRY_SHORTLIST_CHANGE_EVENT,
} = await import("../src/lib/try-shortlist.ts");

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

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

const libSource = read("src/lib/try-shortlist.ts");
const viewSource = read("src/components/portfolio/PortfolioListView.tsx");

const ADVERTISED = HOME_PROJECTS.map((project) => project.id);
const ARCHIVED = ARCHIVED_PROJECTS.map((project) => project.id);

test("normalizeShortlist keeps advertised ids in catalogue order", () => {
  assert.deepEqual(normalizeShortlist(["pond", "tic-tac-toe"]), [
    "tic-tac-toe",
    "pond",
  ]);
  assert.deepEqual(normalizeShortlist(ADVERTISED), ADVERTISED);
  assert.deepEqual(normalizeShortlist([...ADVERTISED].reverse()), ADVERTISED);
});

test("normalizeShortlist drops archived, unknown, duplicate and non-string ids", () => {
  assert.ok(ARCHIVED.length > 0);
  for (const id of ARCHIVED) {
    assert.deepEqual(normalizeShortlist([id, "pond"]), ["pond"]);
    assert.deepEqual(normalizeShortlist([id]), []);
  }
  assert.deepEqual(normalizeShortlist(["bogus-id", "not-a-product"]), []);
  assert.deepEqual(
    normalizeShortlist(["pond", "pond", "tic-tac-toe", "pond"]),
    ["tic-tac-toe", "pond"],
  );
  assert.deepEqual(normalizeShortlist([]), []);
  assert.deepEqual(
    normalizeShortlist(["pond", 42, null, undefined, {}, ["x"]] as unknown[]),
    ["pond"],
  );
});

test("encodeShortlistHash emits a fragment link or null when empty", () => {
  assert.equal(
    encodeShortlistHash(["pond", "tic-tac-toe"]),
    "#shortlist=tic-tac-toe,pond",
  );
  assert.equal(encodeShortlistHash(["pond"]), "#shortlist=pond");
  assert.equal(encodeShortlistHash(ADVERTISED), `#shortlist=${ADVERTISED.join(",")}`);
  assert.equal(encodeShortlistHash([]), null);
  assert.equal(encodeShortlistHash(["bogus-id", "aitlas"]), null);
});

test("decodeShortlistHash round-trips every advertised subset", () => {
  const subsets: string[][] = [
    ["pond"],
    ["tic-tac-toe", "putarenfe"],
    [...ADVERTISED].reverse(),
    ["gart", "bogus", "pond", "pond"],
  ];
  for (const ids of subsets) {
    const hash = encodeShortlistHash(ids);
    if (hash === null) continue;
    assert.deepEqual(decodeShortlistHash(hash), normalizeShortlist(ids));
    assert.deepEqual(
      decodeShortlistHash(`https://furma.tech/portfolio${hash}`),
      normalizeShortlist(ids),
    );
  }
  assert.deepEqual(decodeShortlistHash("#shortlist=tic-tac-toe,pond"), [
    "tic-tac-toe",
    "pond",
  ]);
});

test("decodeShortlistHash rejects wrong shapes and non-shortlist fragments", () => {
  const cases = [
    "",
    "#",
    "#examples",
    "#example&try=pond%3Ahello",
    "#shortlist",
    "#shortlist=",
    "#SHORTLIST=pond",
    "#Shortlist=pond",
    "shortlist=pond",
    "#foo#shortlist=pond",
    "#shortlist=pond#again",
    "#shortlist=,,",
    "#shortlist=bogus-id",
    "#shortlist=aitlas,restauramanager",
    "#shortlist=pond%ZZ",
    "#shortlist=pond%",
    "#shortlist=%E0%A4%A",
    "#shortlist=pond,%GGextra",
    "#shortlist=" + "a".repeat(257),
  ];
  for (const hash of cases) {
    assert.equal(decodeShortlistHash(hash), null, `expected null for ${JSON.stringify(hash)}`);
  }
  assert.equal(decodeShortlistHash(null as unknown as string), null);
  assert.equal(decodeShortlistHash(undefined as unknown as string), null);
});

test("decodeShortlistHash enforces the 256-char payload boundary", () => {
  const atLimit = `#shortlist=pond,${"a".repeat(251)}`;
  assert.equal(atLimit.length - "#shortlist=".length, 256);
  assert.deepEqual(decodeShortlistHash(atLimit), ["pond"]);
  const overLimit = `#shortlist=pond,${"a".repeat(252)}`;
  assert.equal(overLimit.length - "#shortlist=".length, 257);
  assert.equal(decodeShortlistHash(overLimit), null);
});

test("decodeShortlistHash tolerates empty segments but keeps valid picks", () => {
  assert.deepEqual(decodeShortlistHash("#shortlist=pond,,tic-tac-toe,"), [
    "tic-tac-toe",
    "pond",
  ]);
  assert.deepEqual(decodeShortlistHash("#shortlist=pond,aitlas,bogus"), [
    "pond",
  ]);
});

test("parseStoredShortlist accepts only a JSON array of strings", () => {
  assert.deepEqual(parseStoredShortlist('["pond","tic-tac-toe"]'), [
    "tic-tac-toe",
    "pond",
  ]);
  assert.deepEqual(parseStoredShortlist('["pond","bogus","aitlas"]'), ["pond"]);
  assert.deepEqual(parseStoredShortlist("[]"), []);
  for (const raw of [
    "not json",
    "",
    '{"pond":true}',
    '"pond"',
    "42",
    "null",
    "[1,2]",
    '["pond",42]',
    '[["pond"]]',
    "[null]",
  ]) {
    assert.deepEqual(parseStoredShortlist(raw), [], `expected [] for ${raw}`);
  }
  assert.deepEqual(parseStoredShortlist(null), []);
  assert.deepEqual(parseStoredShortlist(undefined), []);
  assert.deepEqual(parseStoredShortlist(42), []);
});

test("serializeShortlist writes normalized JSON and round-trips", () => {
  assert.equal(serializeShortlist(["pond", "tic-tac-toe", "bogus"]), '["tic-tac-toe","pond"]');
  assert.equal(serializeShortlist([]), "[]");
  assert.equal(serializeShortlist(["aitlas"]), "[]");
  const stored = serializeShortlist(["putarenfe", "tic-tac-toe", "putarenfe"]);
  assert.deepEqual(parseStoredShortlist(stored), ["tic-tac-toe", "putarenfe"]);
});

test("the shortlist lib stays pure: no DOM, window or storage", () => {
  assert.match(libSource, /HOME_PROJECTS/);
  assert.match(libSource, /#shortlist=/);
  assert.match(libSource, /encodeURIComponent/);
  assert.match(libSource, /decodeURIComponent/);
  assert.match(libSource, /JSON\.parse/);
  assert.match(libSource, /JSON\.stringify/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|document\.cookie|fetch\(|sendBeacon|console\.|new Blob|createObjectURL/,
    "the lib must stay free of DOM and storage so tests can run it anywhere",
  );
});

test("the storage key and change event stay pinned inside the lib", () => {
  assert.equal(TRY_SHORTLIST_STORAGE_KEY, "furma-portfolio-shortlist");
  assert.equal(TRY_SHORTLIST_CHANGE_EVENT, "furma:portfolio-shortlist-change");
  for (const literal of [
    "furma-portfolio-shortlist",
    "furma:portfolio-shortlist-change",
  ]) {
    const holders = srcSources().filter(({ source }) =>
      source.includes(literal),
    );
    assert.deepEqual(
      holders.map(({ path }) => path),
      ["lib/try-shortlist.ts"],
      `${literal} must stay inside the lib`,
    );
  }
});

test("the hash and storage codecs keep no consumer outside the lib", () => {
  const deadExports =
    /decodeShortlistHash|parseStoredShortlist|serializeShortlist|TRY_SHORTLIST_STORAGE_KEY|TRY_SHORTLIST_CHANGE_EVENT/;
  const hits = srcSources().filter(
    ({ path, source }) =>
      path !== "lib/try-shortlist.ts" && deadExports.test(source),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("the live consumers stay on the home letter path", () => {
  const letter = read("src/lib/try-shortlist-letter.ts");
  assert.match(letter, /normalizeShortlist/);
  const home = read("src/components/home/PlasticHome.tsx");
  assert.match(home, /encodeShortlistHash/);
});

test("the picker and shortlist link components are gone", () => {
  assert.equal(srcExists("components/portfolio/TryPacket.tsx"), false);
  assert.equal(srcExists("components/portfolio/TryShortlistLink.tsx"), false);
  const hits = srcSources().filter(({ source }) =>
    /TryPacket|TryShortlistLink/.test(source),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("no portfolio component restores the shortlist from hash or storage", () => {
  const hits = srcSources().filter(
    ({ path, source }) =>
      path.startsWith("components/") &&
      (source.includes("decodeShortlistHash") ||
        source.includes("parseStoredShortlist") ||
        source.includes("serializeShortlist") ||
        source.includes("TRY_SHORTLIST_STORAGE_KEY") ||
        source.includes("TRY_SHORTLIST_CHANGE_EVENT")),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("the guarded copy handoff stays live for the remaining try doors", () => {
  assert.equal(srcExists("lib/try-link.ts"), true);
  for (const rel of [
    "components/portfolio/TryLink.tsx",
    "components/portfolio/ProductCompare.tsx",
    "components/portfolio/EvaluationRoom.tsx",
    "components/portfolio/EvaluationRoomFork.tsx",
  ]) {
    assert.match(read(`src/${rel}`), /try-link/, rel);
  }
});

test("PortfolioListView does not import or render TryShortlistLink", () => {
  assert.doesNotMatch(
    viewSource,
    /import \{ TryShortlistLink \} from "@\/components\/portfolio\/TryShortlistLink";/,
  );
  assert.doesNotMatch(viewSource, /<TryShortlistLink\b/);
});
