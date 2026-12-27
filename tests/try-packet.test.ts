import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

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

const { decodeEvaluationRoom, encodeEvaluationRoom } = await import(
  "../src/lib/evaluation-room.ts"
);
const { decodeShortlistHash, encodeShortlistHash } = await import(
  "../src/lib/try-shortlist.ts"
);
const {
  composeShortlistLetter,
  shortlistIdsFromContactHash,
  shortlistLetterHref,
} = await import("../src/lib/try-shortlist-letter.ts");
const { decodeTryLink, encodeTryLink } = await import("../src/lib/try-link.ts");

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

function read(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../${relativePath}`, import.meta.url)),
    "utf8",
  );
}

function srcFiles(dir: string = SRC_DIR): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...srcFiles(path));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

function srcExists(relativePath: string): boolean {
  return existsSync(
    fileURLToPath(new URL(`../src/${relativePath}`, import.meta.url)),
  );
}

function srcSources(): { path: string; source: string }[] {
  return srcFiles().map((path) => ({
    path: relative(SRC_DIR, path),
    source: readFileSync(path, "utf8"),
  }));
}

const RETIRED_NAMES =
  /try-packet|TryPacket|TryProofSheet|buildTryPacket|buildProofSheet|TryShortlistLink|EvaluationRoomResume|evaluation-room-store/;

test("the try-packet lib is gone", () => {
  assert.equal(srcExists("lib/try-packet.ts"), false);
});

test("the TryPacket picker component is gone", () => {
  assert.equal(srcExists("components/portfolio/TryPacket.tsx"), false);
});

test("the TryShortlistLink bar component is gone", () => {
  assert.equal(srcExists("components/portfolio/TryShortlistLink.tsx"), false);
});

test("the EvaluationRoomResume door component is gone", () => {
  assert.equal(srcExists("components/portfolio/EvaluationRoomResume.tsx"), false);
});

test("the evaluation-room-store lib is gone", () => {
  assert.equal(srcExists("lib/evaluation-room-store.ts"), false);
});

test("no module under src names a retired tool", () => {
  const hits = srcSources().filter(({ source }) => RETIRED_NAMES.test(source));
  assert.deepEqual(
    hits.map(({ path }) => path),
    [],
    "a retired module is still referenced",
  );
});

test("PortfolioListView imports and renders no retired tool", () => {
  const view = read("src/components/portfolio/PortfolioListView.tsx");
  for (const name of [
    "TryPacket",
    "TryShortlistLink",
    "EvaluationRoomResume",
  ]) {
    assert.doesNotMatch(view, new RegExp(`import \\{ ${name} \\}`));
    assert.doesNotMatch(view, new RegExp(`<${name}\\b`));
  }
});

test("StudioChrome imports and renders no retired tool", () => {
  const chrome = read("src/components/studio/StudioChrome.tsx");
  for (const name of [
    "TryPacket",
    "TryShortlistLink",
    "EvaluationRoomResume",
  ]) {
    assert.doesNotMatch(chrome, new RegExp(`${name}`));
  }
});

test("the portfolio page mounts the live room and list only", () => {
  const page = read("src/app/portfolio/page.tsx");
  assert.match(page, /EvaluationRoom/);
  assert.doesNotMatch(page, RETIRED_NAMES);
});

test("the live shortlist libs still exist", () => {
  for (const rel of [
    "lib/try-shortlist.ts",
    "lib/try-shortlist-letter.ts",
    "lib/try-link.ts",
  ]) {
    assert.equal(srcExists(rel), true, `${rel} must stay`);
  }
});

test("the live evaluation room libs and components still exist", () => {
  for (const rel of [
    "lib/evaluation-room.ts",
    "lib/evaluation-room-fork.ts",
    "components/portfolio/EvaluationRoom.tsx",
    "components/portfolio/EvaluationRoomFork.tsx",
  ]) {
    assert.equal(srcExists(rel), true, `${rel} must stay`);
  }
});

test("the room codec still round-trips a shared link payload", () => {
  const encoded = encodeEvaluationRoom({
    need: "A planner that keeps a captured note readable",
    productIds: ["pond", "putarenfe"],
    renfe: { from: "stop-1", to: "stop-3", budgetMinutes: 15 },
    pond: { title: "Call the printer", day: "today" },
    qart: { label: "furma.tech", version: 1 },
    gambitNote: "Knight from d4 to f5 after the card draw",
  });
  assert.ok(encoded);
  const decoded = decodeEvaluationRoom(encoded);
  assert.ok(decoded);
  assert.deepEqual(decoded.productIds, ["pond", "putarenfe"]);
});

test("the shortlist hash codec still round-trips picks", () => {
  const hash = encodeShortlistHash(["pond", "tic-tac-toe"]);
  assert.equal(hash, "#shortlist=tic-tac-toe,pond");
  assert.deepEqual(decodeShortlistHash(hash), ["tic-tac-toe", "pond"]);
});

test("the letter href still seeds the home contact form", () => {
  assert.equal(
    shortlistLetterHref(["pond"]),
    "/#contact?interest=pond&shortlist=pond",
  );
  const letter = composeShortlistLetter(["pond", "tic-tac-toe"]);
  assert.ok(letter);
  assert.ok(letter.includes("Pond"));
  assert.ok(letter.includes("Tic-Tac-Toe"));
  assert.deepEqual(
    shortlistIdsFromContactHash("#contact?interest=pond&shortlist=pond"),
    ["pond"],
  );
});

test("the try-link codec still round-trips a product note", () => {
  const encoded = encodeTryLink("pond", "move a saved note");
  assert.ok(encoded);
  const decoded = decodeTryLink(encoded);
  assert.ok(decoded);
  assert.equal(decoded.productId, "pond");
});

test("no src file fires the retired packet events", () => {
  const retired = [
    "try_packet_download",
    "proof_sheet_print",
    "try_shortlist_link_copy",
    "try_shortlist_letter_started",
  ];
  for (const { path, source } of srcSources()) {
    for (const name of retired) {
      assert.doesNotMatch(
        source,
        new RegExp(`trackEvent\\(\\s*["']${name}["']`),
        `${path} still fires ${name}`,
      );
    }
  }
});

test("the proof-sheet stylesheet stays for the case pages", () => {
  assert.equal(srcExists("components/portfolio/proof-sheet.css"), true);
  const page = read("src/app/portfolio/page.tsx");
  assert.match(page, /proof-sheet\.css/);
});

test("the advertised catalogue is unchanged", () => {
  assert.equal(HOME_PROJECTS.length, 6);
});
