import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import { TRACKED_EVENTS } from "../src/lib/analytics-events.ts";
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

const libSource = read("src/lib/try-shortlist.ts");
const viewSource = read("src/components/portfolio/PortfolioListView.tsx");

const ADVERTISED = HOME_PROJECTS.map((project) => project.id);
const ARCHIVED = ARCHIVED_PROJECTS.map((project) => project.id);

function collectSources(): [string, string][] {
  const sources: [string, string][] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        sources.push([relative(SRC_DIR, path), readFileSync(path, "utf8")]);
      }
    }
  };
  walk(SRC_DIR);
  return sources;
}

let sources: [string, string][] | undefined;
function srcFiles(): [string, string][] {
  sources ??= collectSources();
  return sources;
}

function offenders(matching: (source: string) => boolean): string[] {
  return srcFiles()
    .filter(([, source]) => matching(source))
    .map(([path]) => path);
}

test("normalizeShortlist keeps advertised ids in catalogue order", () => {
  assert.deepEqual(normalizeShortlist(["burned", "tic-tac-toe"]), [
    "tic-tac-toe",
    "burned",
  ]);
  assert.deepEqual(normalizeShortlist(ADVERTISED), ADVERTISED);
  assert.deepEqual(normalizeShortlist([...ADVERTISED].reverse()), ADVERTISED);
});

test("normalizeShortlist drops archived, unknown, duplicate and non-string ids", () => {
  assert.ok(ARCHIVED.length > 0);
  for (const id of ARCHIVED) {
    assert.deepEqual(normalizeShortlist([id, "burned"]), ["burned"]);
    assert.deepEqual(normalizeShortlist([id]), []);
  }
  assert.deepEqual(normalizeShortlist(["bogus-id", "not-a-product"]), []);
  assert.deepEqual(
    normalizeShortlist(["burned", "burned", "tic-tac-toe", "burned"]),
    ["tic-tac-toe", "burned"],
  );
  assert.deepEqual(normalizeShortlist([]), []);
  assert.deepEqual(
    normalizeShortlist(["burned", 42, null, undefined, {}, ["x"]] as unknown[]),
    ["burned"],
  );
});

test("encodeShortlistHash emits a fragment link or null when empty", () => {
  assert.equal(
    encodeShortlistHash(["burned", "tic-tac-toe"]),
    "#shortlist=tic-tac-toe,burned",
  );
  assert.equal(encodeShortlistHash(["burned"]), "#shortlist=burned");
  assert.equal(encodeShortlistHash(ADVERTISED), `#shortlist=${ADVERTISED.join(",")}`);
  assert.equal(encodeShortlistHash([]), null);
  assert.equal(encodeShortlistHash(["bogus-id", "aitlas"]), null);
});

test("decodeShortlistHash round-trips every advertised subset", () => {
  const subsets: string[][] = [
    ["burned"],
    ["tic-tac-toe", "putarenfe"],
    [...ADVERTISED].reverse(),
    ["gart", "bogus", "burned", "burned"],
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
  assert.deepEqual(decodeShortlistHash("#shortlist=tic-tac-toe,burned"), [
    "tic-tac-toe",
    "burned",
  ]);
});

test("decodeShortlistHash rejects wrong shapes and non-shortlist fragments", () => {
  const cases = [
    "",
    "#",
    "#examples",
    "#example&try=burned%3Ahello",
    "#shortlist",
    "#shortlist=",
    "#SHORTLIST=burned",
    "#Shortlist=burned",
    "shortlist=burned",
    "#foo#shortlist=burned",
    "#shortlist=burned#again",
    "#shortlist=,,",
    "#shortlist=bogus-id",
    "#shortlist=aitlas,restauramanager",
    "#shortlist=burned%ZZ",
    "#shortlist=burned%",
    "#shortlist=%E0%A4%A",
    "#shortlist=burned,%GGextra",
    "#shortlist=" + "a".repeat(257),
  ];
  for (const hash of cases) {
    assert.equal(decodeShortlistHash(hash), null, `expected null for ${JSON.stringify(hash)}`);
  }
  assert.equal(decodeShortlistHash(null as unknown as string), null);
  assert.equal(decodeShortlistHash(undefined as unknown as string), null);
});

test("decodeShortlistHash enforces the 256-char payload boundary", () => {
  const atLimit = `#shortlist=burned,${"a".repeat(249)}`;
  assert.equal(atLimit.length - "#shortlist=".length, 256);
  assert.deepEqual(decodeShortlistHash(atLimit), ["burned"]);
  const overLimit = `#shortlist=burned,${"a".repeat(250)}`;
  assert.equal(overLimit.length - "#shortlist=".length, 257);
  assert.equal(decodeShortlistHash(overLimit), null);
});

test("decodeShortlistHash tolerates empty segments but keeps valid picks", () => {
  assert.deepEqual(decodeShortlistHash("#shortlist=burned,,tic-tac-toe,"), [
    "tic-tac-toe",
    "burned",
  ]);
  assert.deepEqual(decodeShortlistHash("#shortlist=burned,aitlas,bogus"), [
    "burned",
  ]);
});

test("parseStoredShortlist accepts only a JSON array of strings", () => {
  assert.deepEqual(parseStoredShortlist('["burned","tic-tac-toe"]'), [
    "tic-tac-toe",
    "burned",
  ]);
  assert.deepEqual(parseStoredShortlist('["burned","bogus","aitlas"]'), ["burned"]);
  assert.deepEqual(parseStoredShortlist("[]"), []);
  for (const raw of [
    "not json",
    "",
    '{"burned":true}',
    '"burned"',
    "42",
    "null",
    "[1,2]",
    '["burned",42]',
    '[["burned"]]',
    "[null]",
  ]) {
    assert.deepEqual(parseStoredShortlist(raw), [], `expected [] for ${raw}`);
  }
  assert.deepEqual(parseStoredShortlist(null), []);
  assert.deepEqual(parseStoredShortlist(undefined), []);
  assert.deepEqual(parseStoredShortlist(42), []);
});

test("serializeShortlist writes normalized JSON and round-trips", () => {
  assert.equal(serializeShortlist(["burned", "tic-tac-toe", "bogus"]), '["tic-tac-toe","burned"]');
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

test("the storage key and change event are the shared contract", () => {
  assert.equal(TRY_SHORTLIST_STORAGE_KEY, "furma-portfolio-shortlist");
  assert.equal(TRY_SHORTLIST_CHANGE_EVENT, "furma:portfolio-shortlist-change");
  assert.match(
    libSource,
    /export const TRY_SHORTLIST_STORAGE_KEY = "furma-portfolio-shortlist"/,
  );
  assert.match(
    libSource,
    /export const TRY_SHORTLIST_CHANGE_EVENT = "furma:portfolio-shortlist-change"/,
  );
});

test("PortfolioListView does not import or render TryShortlistLink", () => {
  assert.doesNotMatch(
    viewSource,
    /import \{ TryShortlistLink \} from "@\/components\/portfolio\/TryShortlistLink";/,
  );
  assert.doesNotMatch(viewSource, /<TryShortlistLink\b/);
});

test("the TryPacket picker and TryShortlistLink door are deleted", () => {
  assert.equal(
    existsSync(fileURLToPath(new URL("../src/components/portfolio/TryPacket.tsx", import.meta.url))),
    false,
  );
  assert.equal(
    existsSync(fileURLToPath(new URL("../src/components/portfolio/TryShortlistLink.tsx", import.meta.url))),
    false,
  );
});

test("no source file imports or renders the deleted shortlist tools", () => {
  const hits = offenders(
    (source) => /\bTryPacket\b|\bTryShortlistLink\b/.test(source),
  );
  assert.deepEqual(hits, []);
});

test("no source file mentions the try-packet.md download", () => {
  const hits = offenders((source) => source.includes("try-packet.md"));
  assert.deepEqual(hits, []);
});

test("the shortlist lib still exports its full surface", () => {
  assert.equal(typeof normalizeShortlist, "function");
  assert.equal(typeof encodeShortlistHash, "function");
  assert.equal(typeof decodeShortlistHash, "function");
  assert.equal(typeof parseStoredShortlist, "function");
  assert.equal(typeof serializeShortlist, "function");
  assert.equal(TRY_SHORTLIST_STORAGE_KEY, "furma-portfolio-shortlist");
  assert.equal(TRY_SHORTLIST_CHANGE_EVENT, "furma:portfolio-shortlist-change");
});

test("try_shortlist_link_copy is absent from the analytics catalogue", () => {
  assert.equal("try_shortlist_link_copy" in TRACKED_EVENTS, false);
});

test("no source file fires try_shortlist_link_copy", () => {
  const hits = offenders((source) => source.includes("try_shortlist_link_copy"));
  assert.deepEqual(hits, []);
});
