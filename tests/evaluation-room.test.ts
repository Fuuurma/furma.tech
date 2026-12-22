import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

const {
  EVALUATION_ROOM_MAX_PAYLOAD_CHARS,
  EVALUATION_ROOM_HASH_PREFIX,
  EVALUATION_ROOM_TEXT_LIMIT,
  EVALUATION_ROOM_VERSION,
  decodeEvaluationRoom,
  encodeEvaluationRoom,
} = await import("../src/lib/evaluation-room.ts");

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const libSource = read("src/lib/evaluation-room.ts");
const ADVERTISED = HOME_PROJECTS.map((project) => project.id);
const ARCHIVED = ARCHIVED_PROJECTS.map((project) => project.id);
const TOKEN_START = EVALUATION_ROOM_HASH_PREFIX.length;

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

function rawPayload(payload: string): Record<string, unknown> {
  const token = payload.slice(TOKEN_START);
  return JSON.parse(
    Buffer.from(token, "base64url").toString("utf8"),
  ) as Record<string, unknown>;
}

function forge(data: unknown): string {
  return (
    EVALUATION_ROOM_HASH_PREFIX +
    Buffer.from(JSON.stringify(data), "utf8").toString("base64url")
  );
}

function tokenLengthForBytes(bytes: number): number {
  const remainder = bytes % 3;
  return 4 * Math.floor(bytes / 3) + (remainder === 0 ? 0 : remainder + 1);
}

test("round-trip preserves every composite field, spaces and Unicode", () => {
  const input = sampleRoom({
    need: "  Need spaces, accents: õäö, quotes \"x\", and an emoji 🙂  ",
    productIds: [
      "putarenfe",
      "pond",
      "tic-tac-toe",
      "gambit-deck",
      "qart",
      "bloxs",
    ],
    renfe: { from: "stop-2", to: "stop-3", budgetMinutes: 42 },
    pond: { title: `Note "with" quotes & Ünicode`, day: "tomorrow" },
    qart: { label: "õ🙂 label text", version: 10 },
    gambitNote: "После хода коня\nвторая строка\twith tab",
  });
  const payload = encodeEvaluationRoom(input);
  assert.ok(payload);
  assert.deepEqual(decodeEvaluationRoom(payload), {
    ...input,
    productIds: ADVERTISED,
    bloxs: { piece: "", verdict: "gaps" },
    ttt: { outcome: null, moveCount: 0 },
  });
});

test("round-trip covers every advertised product and rejects archived or unknown ids", () => {
  assert.equal(ADVERTISED.length, 6);
  for (const id of ADVERTISED) {
    const payload = encodeEvaluationRoom(sampleRoom({ productIds: [id] }));
    assert.ok(payload, id);
    assert.deepEqual(decodeEvaluationRoom(payload)?.productIds, [id]);
  }
  const all = encodeEvaluationRoom(sampleRoom({ productIds: ADVERTISED }));
  assert.ok(all);
  assert.deepEqual(decodeEvaluationRoom(all)?.productIds, ADVERTISED);
  for (const id of ARCHIVED) {
    assert.equal(
      encodeEvaluationRoom(sampleRoom({ productIds: [id] })),
      null,
      `archived id ${id} must be rejected`,
    );
  }
  assert.equal(
    encodeEvaluationRoom(sampleRoom({ productIds: ["bogus"] })),
    null,
  );
  assert.equal(
    encodeEvaluationRoom(sampleRoom({ productIds: ["pond", "bogus"] })),
    null,
  );
});

test("encode canonicalises ticked product ids to catalogue order without duplicates", () => {
  const payload = encodeEvaluationRoom(
    sampleRoom({ productIds: ["pond", "tic-tac-toe", "pond", "qart"] }),
  );
  assert.ok(payload);
  assert.deepEqual(decodeEvaluationRoom(payload)?.productIds, [
    "tic-tac-toe",
    "pond",
    "qart",
  ]);
  const empty = encodeEvaluationRoom(sampleRoom({ productIds: [] }));
  assert.ok(empty);
  assert.deepEqual(decodeEvaluationRoom(empty)?.productIds, []);
});

test("the encoded payload is a versioned, URL-hash-safe fragment", () => {
  const payload = encodeEvaluationRoom(
    sampleRoom({
      need: "spaces and õ🙂 unicode",
      gambitNote: "line one\nline two",
    }),
  );
  assert.ok(payload);
  assert.equal(EVALUATION_ROOM_VERSION, 2);
  assert.equal(EVALUATION_ROOM_HASH_PREFIX, "#evaluation-room=");
  assert.ok(payload.startsWith(EVALUATION_ROOM_HASH_PREFIX));
  assert.match(payload, /^#evaluation-room=[A-Za-z0-9_-]+$/);
  assert.equal(payload.includes(" "), false);
  assert.equal(payload.includes("%"), false);
  assert.equal(
    [...payload].every((character) => character.charCodeAt(0) < 128),
    true,
  );
  assert.ok(payload.length <= EVALUATION_ROOM_MAX_PAYLOAD_CHARS);
  const raw = rawPayload(payload);
  assert.equal(raw.version, EVALUATION_ROOM_VERSION);
  assert.deepEqual(Object.keys(raw), [
    "version",
    "need",
    "productIds",
    "renfe",
    "pond",
    "qart",
    "gambitNote",
  ]);
  assert.deepEqual(Object.keys(raw.renfe as object), [
    "from",
    "to",
    "budgetMinutes",
  ]);
  assert.deepEqual(Object.keys(raw.pond as object), ["title", "day"]);
  assert.deepEqual(Object.keys(raw.qart as object), ["label", "version"]);
});

test("the payload carries only what the visitor typed or chose", () => {
  const input = sampleRoom();
  const payload = encodeEvaluationRoom(input);
  assert.ok(payload);
  assert.deepEqual(rawPayload(payload), {
    version: EVALUATION_ROOM_VERSION,
    need: input.need,
    productIds: input.productIds,
    renfe: input.renfe,
    pond: input.pond,
    qart: input.qart,
    gambitNote: input.gambitNote,
  });
});

test("decode accepts the encoded fragment inside a full link", () => {
  const payload = encodeEvaluationRoom(sampleRoom());
  assert.ok(payload);
  const expected = decodeEvaluationRoom(payload);
  assert.ok(expected);
  assert.deepEqual(
    decodeEvaluationRoom(`https://furma.tech/portfolio${payload}`),
    expected,
  );
  assert.deepEqual(decodeEvaluationRoom(`portfolio${payload}`), expected);
});

test("over-length text clamps deterministically to the named byte cap", () => {
  assert.equal(EVALUATION_ROOM_TEXT_LIMIT, 200);
  const long = "a".repeat(EVALUATION_ROOM_TEXT_LIMIT + 75);
  const input = sampleRoom({
    need: long,
    pond: { title: long, day: "today" as const },
    qart: { label: long, version: 10 },
    gambitNote: long,
    renfe: { from: long, to: long, budgetMinutes: 15 },
  });
  const first = encodeEvaluationRoom(input);
  const second = encodeEvaluationRoom(input);
  assert.ok(first);
  assert.equal(first, second);
  const decoded = decodeEvaluationRoom(first);
  assert.ok(decoded);
  const clipped = "a".repeat(EVALUATION_ROOM_TEXT_LIMIT);
  assert.equal(decoded.need, clipped);
  assert.equal(decoded.pond.title, clipped);
  assert.equal(decoded.qart.label, clipped);
  assert.equal(decoded.gambitNote, clipped);
  assert.equal(decoded.renfe.from, clipped);
  assert.equal(decoded.renfe.to, clipped);
});

test("clamping counts UTF-8 bytes and never splits a code point", () => {
  const emoji = "🙂".repeat(80);
  const emojiPayload = encodeEvaluationRoom(sampleRoom({ need: emoji }));
  assert.ok(emojiPayload);
  const emojiRoom = decodeEvaluationRoom(emojiPayload);
  assert.ok(emojiRoom);
  assert.equal(emojiRoom.need, "🙂".repeat(EVALUATION_ROOM_TEXT_LIMIT / 4));
  assert.equal(
    new TextEncoder().encode(emojiRoom.need).length,
    EVALUATION_ROOM_TEXT_LIMIT,
  );
  const mixed = "a" + "õ".repeat(120);
  const mixedPayload = encodeEvaluationRoom(sampleRoom({ need: mixed }));
  assert.ok(mixedPayload);
  const mixedRoom = decodeEvaluationRoom(mixedPayload);
  assert.ok(mixedRoom);
  assert.equal(mixedRoom.need, "a" + "õ".repeat(99));
  assert.equal(new TextEncoder().encode(mixedRoom.need).length, 199);
  assert.equal(
    [...mixedRoom.need].every((character) => character === "a" || character === "õ"),
    true,
  );
});

test("utf-16 lone surrogates are normalised deterministically before encoding", () => {
  const lone = "a\uD800b";
  const first = encodeEvaluationRoom(sampleRoom({ need: lone }));
  const second = encodeEvaluationRoom(sampleRoom({ need: lone }));
  assert.ok(first);
  assert.equal(first, second);
  assert.equal(decodeEvaluationRoom(first)?.need, "a\uFFFDb");
});

test("every clamped room still fits the payload size cap", () => {
  const fillers = [
    "a".repeat(EVALUATION_ROOM_TEXT_LIMIT),
    "\"".repeat(EVALUATION_ROOM_TEXT_LIMIT),
    "\\".repeat(EVALUATION_ROOM_TEXT_LIMIT),
    "\n".repeat(EVALUATION_ROOM_TEXT_LIMIT),
    "🙂".repeat(EVALUATION_ROOM_TEXT_LIMIT / 4),
  ];
  for (const filler of fillers) {
    const input = sampleRoom({
      need: filler,
      productIds: ADVERTISED,
      pond: { title: filler, day: "tomorrow" as const },
      qart: { label: filler, version: 10 },
      gambitNote: filler,
      renfe: { from: filler, to: filler, budgetMinutes: 60 },
    });
    const payload = encodeEvaluationRoom(input);
    assert.ok(payload);
    assert.ok(payload.length <= EVALUATION_ROOM_MAX_PAYLOAD_CHARS);
    const decoded = decodeEvaluationRoom(payload);
    assert.ok(decoded);
    assert.deepEqual(decoded.productIds, ADVERTISED);
    assert.equal(decoded.need, filler);
  }
});

test("the payload cap is enforced on the exact boundary", () => {
  assert.equal(EVALUATION_ROOM_MAX_PAYLOAD_CHARS, 4096);
  const valid = encodeEvaluationRoom(sampleRoom());
  assert.ok(valid);
  const rawJson = Buffer.from(valid.slice(TOKEN_START), "base64url").toString(
    "utf8",
  );
  let bytesAtCap = 0;
  for (let bytes = 1; bytes <= EVALUATION_ROOM_MAX_PAYLOAD_CHARS; bytes += 1) {
    if (
      TOKEN_START + tokenLengthForBytes(bytes) ===
      EVALUATION_ROOM_MAX_PAYLOAD_CHARS
    ) {
      bytesAtCap = bytes;
      break;
    }
  }
  assert.ok(bytesAtCap > Buffer.byteLength(rawJson, "utf8"));
  const padded = rawJson + " ".repeat(bytesAtCap - Buffer.byteLength(rawJson, "utf8"));
  const atLimit =
    EVALUATION_ROOM_HASH_PREFIX +
    Buffer.from(padded, "utf8").toString("base64url");
  assert.equal(atLimit.length, EVALUATION_ROOM_MAX_PAYLOAD_CHARS);
  assert.deepEqual(decodeEvaluationRoom(atLimit), decodeEvaluationRoom(valid));
  const overLimit = atLimit + "A";
  assert.equal(overLimit.length, EVALUATION_ROOM_MAX_PAYLOAD_CHARS + 1);
  assert.equal(decodeEvaluationRoom(overLimit), null);
  const oversizedJson =
    rawJson + " ".repeat(EVALUATION_ROOM_MAX_PAYLOAD_CHARS + 100);
  const oversized =
    EVALUATION_ROOM_HASH_PREFIX +
    Buffer.from(oversizedJson, "utf8").toString("base64url");
  assert.ok(oversized.length > EVALUATION_ROOM_MAX_PAYLOAD_CHARS);
  assert.equal(decodeEvaluationRoom(oversized), null);
});

test("encode clamps the Renfe budget deterministically to the shared range", () => {
  const cases: readonly (readonly [number, number])[] = [
    [999, 60],
    [-5, 0],
    [12.6, 13],
    [Number.NaN, 15],
    [Number.POSITIVE_INFINITY, 15],
    [0, 0],
    [60, 60],
    [15, 15],
  ];
  for (const [budget, expected] of cases) {
    const payload = encodeEvaluationRoom(
      sampleRoom({
        renfe: { from: "stop-1", to: "stop-2", budgetMinutes: budget },
      }),
    );
    assert.ok(payload, String(budget));
    assert.equal(decodeEvaluationRoom(payload)?.renfe.budgetMinutes, expected);
  }
});

test("malformed, unknown-version and unknown-product payloads decode to null", () => {
  const valid = encodeEvaluationRoom(sampleRoom());
  assert.ok(valid);
  const token = valid.slice(TOKEN_START);
  const raw = rawPayload(valid);
  const renfe = raw.renfe as Record<string, unknown>;
  const pond = raw.pond as Record<string, unknown>;
  const qart = raw.qart as Record<string, unknown>;
  const bad: readonly unknown[] = [
    "",
    "#",
    "#evaluation-room=",
    "#evaluation-room=!!!!",
    "#evaluation-room=A",
    `#other=${token}`,
    `#evaluation-room=${token}=`,
    `#evaluation-room=${token}!`,
    `#evaluation-room=${token.slice(0, -1)}`,
    `#evaluation-room=${token.slice(0, 1)}`,
    `#evaluation-room=${Buffer.from("not json").toString("base64url")}`,
    `#evaluation-room=${Buffer.from("{", "utf8").toString("base64url")}`,
    `#evaluation-room=${Buffer.from([0xff, 0xfe]).toString("base64url")}`,
    forge(null),
    forge([]),
    forge("room"),
    forge(42),
    forge({}),
    forge({ ...raw, version: 3 }),
    forge({ ...raw, version: "1" }),
    forge({ ...raw, version: 0 }),
    forge({ ...raw, version: undefined }),
    forge({ ...raw, extra: true }),
    forge({ ...raw, need: 42 }),
    forge({ ...raw, need: "a".repeat(EVALUATION_ROOM_TEXT_LIMIT + 1) }),
    forge({ ...raw, need: "bad\u0000control" }),
    forge({ ...raw, productIds: "pond" }),
    forge({ ...raw, productIds: ["pond", 42] }),
    forge({ ...raw, productIds: ["pond", "pond"] }),
    forge({ ...raw, productIds: ["pond", "aitlas"] }),
    forge({ ...raw, productIds: ["unknown-product"] }),
    forge({ ...raw, productIds: undefined }),
    forge({ ...raw, renfe: null }),
    forge({ ...raw, renfe: { ...renfe, budgetMinutes: 61 } }),
    forge({ ...raw, renfe: { ...renfe, budgetMinutes: -1 } }),
    forge({ ...raw, renfe: { ...renfe, budgetMinutes: 1.5 } }),
    forge({ ...raw, renfe: { ...renfe, budgetMinutes: "15" } }),
    forge({ ...raw, renfe: { ...renfe, from: 42 } }),
    forge({ ...raw, renfe: { ...renfe, to: "a".repeat(EVALUATION_ROOM_TEXT_LIMIT + 1) } }),
    forge({ ...raw, renfe: { ...renfe, extra: 1 } }),
    forge({ ...raw, pond: null }),
    forge({ ...raw, pond: { ...pond, day: "someday" } }),
    forge({ ...raw, pond: { ...pond, day: "Today" } }),
    forge({ ...raw, pond: { ...pond, title: "x".repeat(EVALUATION_ROOM_TEXT_LIMIT + 1) } }),
    forge({ ...raw, pond: { ...pond, extra: 1 } }),
    forge({ ...raw, qart: null }),
    forge({ ...raw, qart: { ...qart, version: 0 } }),
    forge({ ...raw, qart: { ...qart, version: 11 } }),
    forge({ ...raw, qart: { ...qart, version: 1.5 } }),
    forge({ ...raw, qart: { ...qart, version: "1" } }),
    forge({ ...raw, qart: { label: 7, version: 1 } }),
    forge({ ...raw, qart: { ...qart, extra: 1 } }),
    forge({ ...raw, gambitNote: null }),
    forge({ ...raw, gambitNote: "a".repeat(EVALUATION_ROOM_TEXT_LIMIT + 1) }),
    "https://furma.tech/portfolio#section",
    null,
    undefined,
    42,
    {},
    [],
  ];
  for (const payload of bad) {
    assert.doesNotThrow(() => decodeEvaluationRoom(payload as string));
    assert.equal(
      decodeEvaluationRoom(payload as string),
      null,
      `expected null for ${String(payload).slice(0, 80)}`,
    );
  }
});

test("encode rejects invalid choices deterministically and never throws", () => {
  const invalid: readonly unknown[] = [
    null,
    undefined,
    42,
    "room",
    [],
    sampleRoom({ productIds: ["bogus"] }),
    sampleRoom({ productIds: ["pond", "bogus"] }),
    sampleRoom({ productIds: [42] }),
    sampleRoom({ productIds: "pond" }),
    sampleRoom({ pond: { title: "x", day: "someday" } }),
    sampleRoom({ pond: { title: "x", day: null } }),
    sampleRoom({ pond: null }),
    sampleRoom({ qart: { label: "x", version: 0 } }),
    sampleRoom({ qart: { label: "x", version: 11 } }),
    sampleRoom({ qart: { label: "x", version: 1.5 } }),
    sampleRoom({ qart: { label: "x", version: "1" } }),
    sampleRoom({ qart: null }),
    sampleRoom({ renfe: null }),
    sampleRoom({ renfe: { from: 1, to: "stop-3", budgetMinutes: 15 } }),
    sampleRoom({ renfe: { from: "stop-1", to: 2, budgetMinutes: 15 } }),
    sampleRoom({ renfe: { from: "stop-1", to: "stop-3", budgetMinutes: "15" } }),
    sampleRoom({ need: 5 }),
    sampleRoom({ gambitNote: null }),
  ];
  for (const archived of ARCHIVED) {
    invalid.push(sampleRoom({ productIds: [archived] }));
  }
  for (const input of invalid) {
    assert.doesNotThrow(() => encodeEvaluationRoom(input as never));
    assert.equal(encodeEvaluationRoom(input as never), null);
  }
});

test("the codec stays pure: no storage, network, DOM or tracking", () => {
  assert.match(libSource, /HOME_PROJECTS/);
  assert.match(libSource, /clampDelayBudgetMinutes/);
  assert.match(libSource, /BYTE_MODE_EC_M_CAPACITY/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|fetch\(|XMLHttpRequest|sendBeacon|console\.|trackEvent|new Blob|createObjectURL|setTimeout|process\./,
  );
});
