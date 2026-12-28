import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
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

const { decodeEvaluationRoom, encodeEvaluationRoom } = await import(
  "../src/lib/evaluation-room.ts"
);

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

const codecSource = read("src/lib/evaluation-room.ts");
const chromeSource = read("src/components/studio/StudioChrome.tsx");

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

function sampleRoom(overrides = {}) {
  return {
    need: "A planner that keeps a captured note readable",
    productIds: ["pond", "putarenfe"],
    renfe: { from: "stop-1", to: "stop-3", budgetMinutes: 15 },
    pond: { title: "Call the printer", day: "today" as const },
    qart: { label: "furma.tech", version: 1 },
    gambitNote: "Knight from d4 to f5 after the card draw",
    ...overrides,
  };
}

const validPayload = encodeEvaluationRoom(sampleRoom());
assert.ok(validPayload);
const tamperedPayload = `${validPayload.slice(0, -1)}!`;

test("the evaluation-room store module is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(new URL("../src/lib/evaluation-room-store.ts", import.meta.url)),
    ),
    false,
  );
});

test("the EvaluationRoomResume door component is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(
        new URL(
          "../src/components/portfolio/EvaluationRoomResume.tsx",
          import.meta.url,
        ),
      ),
    ),
    false,
  );
});

test("no source file imports the deleted store or resume door", () => {
  const hits = offenders(
    (source) =>
      source.includes("evaluation-room-store") ||
      source.includes("EvaluationRoomResume"),
  );
  assert.deepEqual(hits, []);
});

test("the furma-evaluation-room storage key is gone from source", () => {
  const hits = offenders((source) => source.includes("furma-evaluation-room"));
  assert.deepEqual(hits, []);
});

test("the evaluation-room change event name is gone from source", () => {
  const hits = offenders((source) =>
    source.includes("furma:evaluation-room-change"),
  );
  assert.deepEqual(hits, []);
});

test("the store export names are gone from source", () => {
  const storeExports = [
    "EVALUATION_ROOM_STORAGE_KEY",
    "EVALUATION_ROOM_CHANGE_EVENT",
    "parseEvaluationRoomPayload",
    "persistEvaluationRoom",
    "readStoredEvaluationRoom",
    "clearStoredEvaluationRoom",
    "evaluationRoomResumeHref",
  ];
  for (const name of storeExports) {
    assert.deepEqual(offenders((source) => source.includes(name)), [], name);
  }
});

test("the codec still encodes a sample room into a canonical fragment", () => {
  assert.ok(validPayload.startsWith("#evaluation-room="));
  assert.ok(validPayload.length <= 4096);
});

test("the codec round-trips a sample room", () => {
  assert.deepEqual(decodeEvaluationRoom(validPayload), {
    need: "A planner that keeps a captured note readable",
    productIds: ["pond", "putarenfe"],
    renfe: { from: "stop-1", to: "stop-3", budgetMinutes: 15 },
    pond: { title: "Call the printer", day: "today" },
    qart: { label: "furma.tech", version: 1 },
    gambitNote: "Knight from d4 to f5 after the card draw",
    bloxs: { piece: "", verdict: "gaps" },
    ttt: { outcome: null, moveCount: 0 },
  });
});

test("the codec decodes a room carried by a full URL", () => {
  assert.deepEqual(
    decodeEvaluationRoom(`https://furma.tech/portfolio${validPayload}`),
    decodeEvaluationRoom(validPayload),
  );
});

test("the codec rejects tampered and foreign fragments", () => {
  assert.equal(decodeEvaluationRoom(tamperedPayload), null);
  assert.equal(decodeEvaluationRoom("#shortlist=pond"), null);
  assert.equal(decodeEvaluationRoom(""), null);
  assert.equal(decodeEvaluationRoom("#evaluation-room="), null);
});

test("the codec rejects unknown and archived product ids", () => {
  assert.equal(
    encodeEvaluationRoom(sampleRoom({ productIds: ["bogus"] })),
    null,
  );
  for (const id of ARCHIVED) {
    assert.equal(
      encodeEvaluationRoom(sampleRoom({ productIds: [id] })),
      null,
      `archived id ${id} must be rejected`,
    );
  }
});

test("the codec canonicalises product ids to catalogue order without duplicates", () => {
  const payload = encodeEvaluationRoom(
    sampleRoom({ productIds: ["putarenfe", "pond", "pond", "tic-tac-toe"] }),
  );
  assert.ok(payload);
  assert.deepEqual(decodeEvaluationRoom(payload)?.productIds, [
    "tic-tac-toe",
    "pond",
    "putarenfe",
  ]);
  const empty = encodeEvaluationRoom(sampleRoom({ productIds: [] }));
  assert.ok(empty);
  assert.deepEqual(decodeEvaluationRoom(empty)?.productIds, []);
});

test("the codec rejects non-object and incomplete input", () => {
  assert.equal(encodeEvaluationRoom(null as never), null);
  assert.equal(encodeEvaluationRoom("room" as never), null);
  assert.equal(encodeEvaluationRoom(42 as never), null);
  assert.equal(encodeEvaluationRoom({} as never), null);
});

test("the codec rejects malformed payloads and non-strings", () => {
  assert.equal(decodeEvaluationRoom("not-a-room"), null);
  assert.equal(decodeEvaluationRoom("#evaluation-room=!!!"), null);
  assert.equal(decodeEvaluationRoom(42 as never), null);
  assert.equal(decodeEvaluationRoom(null as never), null);
});

test("the codec clamps oversized text to the stored limit", () => {
  const payload = encodeEvaluationRoom(
    sampleRoom({ need: "x".repeat(500), gambitNote: "y".repeat(500) }),
  );
  assert.ok(payload);
  const decoded = decodeEvaluationRoom(payload);
  assert.ok(decoded);
  assert.equal(decoded.need, "x".repeat(200));
  assert.equal(decoded.gambitNote, "y".repeat(200));
});

test("a decoded room re-encodes to the identical canonical fragment", () => {
  const decoded = decodeEvaluationRoom(validPayload);
  assert.ok(decoded);
  assert.equal(encodeEvaluationRoom(decoded), validPayload);
});

test("the codec covers every advertised product id", () => {
  assert.equal(ADVERTISED.length, HOME_PROJECTS.length);
  for (const id of ADVERTISED) {
    const payload = encodeEvaluationRoom(sampleRoom({ productIds: [id] }));
    assert.ok(payload, id);
    assert.deepEqual(decodeEvaluationRoom(payload)?.productIds, [id]);
  }
});

test("the codec module stays free of DOM, storage and React", () => {
  assert.doesNotMatch(
    codecSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|React|fetch\(|sendBeacon|console\.|new Blob|createObjectURL/,
  );
});

test("StudioChrome does not import or render the evaluation-room resume door", () => {
  assert.doesNotMatch(
    chromeSource,
    /import \{ EvaluationRoomResume \} from "@\/components\/portfolio\/EvaluationRoomResume";/,
  );
  assert.doesNotMatch(chromeSource, /<EvaluationRoomResume\b/);
});
