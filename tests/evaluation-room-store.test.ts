import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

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
  EVALUATION_ROOM_HASH_PREFIX,
  decodeEvaluationRoom,
  encodeEvaluationRoom,
} = await import("../src/lib/evaluation-room.ts");
const { forkEvaluationRoom } = await import(
  "../src/lib/evaluation-room-fork.ts"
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

function sampleRoom() {
  return {
    need: "A planner that keeps a captured note readable",
    productIds: ["pond", "putarenfe"],
    renfe: { from: "stop-1", to: "stop-3", budgetMinutes: 15 },
    pond: { title: "Call the printer", day: "today" as const },
    qart: { label: "furma.tech", version: 1 },
    gambitNote: "Knight from d4 to f5 after the card draw",
  };
}

function encodedRoom(): string {
  const encoded = encodeEvaluationRoom(sampleRoom());
  assert.ok(encoded);
  return encoded;
}

test("the evaluation-room-store lib is gone", () => {
  assert.equal(srcExists("lib/evaluation-room-store.ts"), false);
});

test("the EvaluationRoomResume component is gone", () => {
  assert.equal(srcExists("components/portfolio/EvaluationRoomResume.tsx"), false);
});

test("the room storage key is unreferenced", () => {
  const hits = srcSources().filter(({ source }) =>
    source.includes("furma-evaluation-room"),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("the room change event is unreferenced", () => {
  const hits = srcSources().filter(({ source }) =>
    source.includes("furma:evaluation-room-change"),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("the resume door copy is gone", () => {
  const hits = srcSources().filter(({ source }) =>
    source.includes("Resume evaluation room"),
  );
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("the store helper names are unreferenced", () => {
  const names =
    /evaluationRoomResumeHref|readStoredEvaluationRoom|persistEvaluationRoom|clearStoredEvaluationRoom|parseEvaluationRoomPayload|EVALUATION_ROOM_STORAGE_KEY|EVALUATION_ROOM_CHANGE_EVENT/;
  const hits = srcSources().filter(({ source }) => names.test(source));
  assert.deepEqual(hits.map(({ path }) => path), []);
});

test("StudioChrome does not import or render the resume door", () => {
  const chrome = read("src/components/studio/StudioChrome.tsx");
  assert.doesNotMatch(chrome, /EvaluationRoomResume/);
});

test("the room codec lib still exists", () => {
  assert.equal(srcExists("lib/evaluation-room.ts"), true);
});

test("the room codec round-trips a shared payload", () => {
  const encoded = encodedRoom();
  assert.ok(encoded.startsWith(EVALUATION_ROOM_HASH_PREFIX));
  const decoded = decodeEvaluationRoom(encoded);
  assert.ok(decoded);
  assert.deepEqual(decoded.productIds, ["pond", "putarenfe"]);
  assert.equal(decoded.need, "A planner that keeps a captured note readable");
});

test("the room codec still rejects tampered payloads", () => {
  const encoded = encodedRoom();
  const tampered = `${encoded.slice(0, -1)}!`;
  assert.equal(decodeEvaluationRoom(tampered), null);
  assert.equal(decodeEvaluationRoom("#other=abc"), null);
});

test("the portfolio page still mounts the shared room", () => {
  const page = read("src/app/portfolio/page.tsx");
  assert.match(page, /import \{ EvaluationRoom \}/);
  assert.match(page, /<EvaluationRoom \/>/);
});

test("the room component still reads and writes the location hash", () => {
  const room = read("src/components/portfolio/EvaluationRoom.tsx");
  assert.match(room, /decodeEvaluationRoom/);
  assert.match(room, /encodeEvaluationRoom/);
  assert.match(room, /window\.location\.hash/);
  assert.match(room, /hashchange/);
});

test("the fork component and lib still exist", () => {
  assert.equal(srcExists("components/portfolio/EvaluationRoomFork.tsx"), true);
  assert.equal(srcExists("lib/evaluation-room-fork.ts"), true);
});

test("the fork lib still merges edits into a shareable payload", () => {
  const encoded = encodedRoom();
  const room = decodeEvaluationRoom(encoded);
  assert.ok(room);
  const forked = forkEvaluationRoom(room, {
    need: "A different shared need",
    productIds: ["pond"],
  });
  assert.ok(forked);
  const decoded = decodeEvaluationRoom(forked);
  assert.ok(decoded);
  assert.equal(decoded.need, "A different shared need");
  assert.deepEqual(decoded.productIds, ["pond"]);
});

test("the showcase bridge still encodes room payloads", () => {
  const bridge = read("src/lib/showcase-room-bridge.ts");
  assert.match(bridge, /encodeEvaluationRoom/);
  assert.match(bridge, /from "\.\/evaluation-room"/);
});

test("the verdict travels still carry room payloads", () => {
  for (const rel of [
    "lib/bloxs-verdict-travel.ts",
    "lib/qart-verdict-travel.ts",
  ]) {
    const source = read(`src/${rel}`);
    assert.match(source, /decodeEvaluationRoom/, rel);
    assert.match(source, /encodeEvaluationRoom/, rel);
  }
});

test("no src file persists a room payload to web storage", () => {
  const hits = srcSources().filter(({ source }) =>
    /localStorage|sessionStorage/.test(source) &&
    /evaluation-room|EvaluationRoom/.test(source),
  );
  assert.deepEqual(
    hits.map(({ path }) => path),
    [],
    "a room payload is still written to storage",
  );
});

test("the shortlist letter path is untouched", () => {
  assert.equal(srcExists("lib/try-shortlist-letter.ts"), true);
  assert.equal(srcExists("lib/try-shortlist.ts"), true);
});

test("the room codec lib stays free of the retired store", () => {
  const codec = read("src/lib/evaluation-room.ts");
  assert.doesNotMatch(codec, /evaluation-room-store/);
  assert.doesNotMatch(codec, /localStorage|sessionStorage/);
});
