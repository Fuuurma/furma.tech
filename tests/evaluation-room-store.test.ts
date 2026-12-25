import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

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

const { encodeEvaluationRoom } = await import("../src/lib/evaluation-room.ts");
const {
  EVALUATION_ROOM_CHANGE_EVENT,
  EVALUATION_ROOM_STORAGE_KEY,
  clearStoredEvaluationRoom,
  evaluationRoomResumeHref,
  parseEvaluationRoomPayload,
  persistEvaluationRoom,
  readStoredEvaluationRoom,
} = await import("../src/lib/evaluation-room-store.ts");

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const storeSource = read("src/lib/evaluation-room-store.ts");
const resumeSource = read("src/components/portfolio/EvaluationRoomResume.tsx");
const chromeSource = read("src/components/studio/StudioChrome.tsx");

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
const otherPayload = encodeEvaluationRoom(
  sampleRoom({ need: "A different shared need" }),
);
assert.ok(otherPayload);
const tamperedPayload = `${validPayload.slice(0, -1)}!`;

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

const throwingStorage = {
  getItem(): string | null {
    throw new Error("denied");
  },
  setItem(): void {
    throw new Error("denied");
  },
  removeItem(): void {
    throw new Error("denied");
  },
};

test("the storage key and change event are the pinned constants", () => {
  assert.equal(EVALUATION_ROOM_STORAGE_KEY, "furma-evaluation-room");
  assert.equal(EVALUATION_ROOM_CHANGE_EVENT, "furma:evaluation-room-change");
});

test("parse returns the canonical fragment for a fragment or a full URL", () => {
  assert.equal(parseEvaluationRoomPayload(validPayload), validPayload);
  assert.equal(
    parseEvaluationRoomPayload(`https://furma.tech/portfolio${validPayload}`),
    validPayload,
  );
  assert.equal(
    parseEvaluationRoomPayload(`portfolio${validPayload}`),
    validPayload,
  );
  assert.equal(
    parseEvaluationRoomPayload(`/portfolio?ref=door${validPayload}`),
    validPayload,
  );
  assert.equal(parseEvaluationRoomPayload(otherPayload), otherPayload);
});

test("parse returns null for non-strings, tampered payloads and other hashes", () => {
  const bad: readonly unknown[] = [
    null,
    undefined,
    42,
    {},
    [],
    true,
    "",
    "#",
    "#evaluation-room=",
    "#evaluation-room=!!!!",
    tamperedPayload,
    validPayload.slice(0, -1),
    `${validPayload}A`,
    "#other=abc",
    "#shortlist=pond",
    "https://furma.tech/portfolio#section",
    "https://furma.tech/portfolio",
    validPayload.replace("#evaluation-room=", "#evaluation-room"),
  ];
  for (const raw of bad) {
    assert.equal(
      parseEvaluationRoomPayload(raw),
      null,
      `expected null for ${String(raw).slice(0, 60)}`,
    );
  }
});

test("persist writes the canonical fragment, notifies and returns it", () => {
  const storage = memoryStorage();
  const seen: (string | null)[] = [];
  const result = persistEvaluationRoom(
    storage,
    `https://furma.tech/portfolio${validPayload}`,
    (next) => seen.push(next),
  );
  assert.equal(result, validPayload);
  assert.equal(storage.map.get(EVALUATION_ROOM_STORAGE_KEY), validPayload);
  assert.deepEqual(seen, [validPayload]);
  const again = persistEvaluationRoom(storage, otherPayload);
  assert.equal(again, otherPayload);
  assert.equal(storage.map.get(EVALUATION_ROOM_STORAGE_KEY), otherPayload);
});

test("persist leaves storage untouched and stays silent for invalid payloads", () => {
  const storage = memoryStorage({
    [EVALUATION_ROOM_STORAGE_KEY]: otherPayload,
  });
  const seen: (string | null)[] = [];
  for (const raw of [null, 42, tamperedPayload, "#other=abc", ""]) {
    assert.equal(
      persistEvaluationRoom(storage, raw, (next) => seen.push(next)),
      null,
    );
  }
  assert.equal(storage.map.get(EVALUATION_ROOM_STORAGE_KEY), otherPayload);
  assert.deepEqual(seen, []);
  const empty = memoryStorage();
  assert.equal(persistEvaluationRoom(empty, tamperedPayload), null);
  assert.equal(empty.map.has(EVALUATION_ROOM_STORAGE_KEY), false);
});

test("persist swallows storage write failures and never stores an invalid payload", () => {
  const seen: (string | null)[] = [];
  let result: string | null = "unset";
  assert.doesNotThrow(() => {
    result = persistEvaluationRoom(throwingStorage, validPayload, (next) =>
      seen.push(next),
    );
  });
  assert.equal(result, validPayload);
  assert.deepEqual(seen, [validPayload]);
  const backing = memoryStorage();
  const partiallyThrowing = {
    getItem: backing.getItem,
    setItem(): void {
      throw new Error("quota");
    },
    removeItem: backing.removeItem,
  };
  assert.equal(persistEvaluationRoom(partiallyThrowing, validPayload), validPayload);
  assert.equal(backing.map.has(EVALUATION_ROOM_STORAGE_KEY), false);
  assert.equal(readStoredEvaluationRoom(backing), null);
});

test("persist tolerates missing storage", () => {
  const seen: (string | null)[] = [];
  assert.equal(
    persistEvaluationRoom(null, validPayload, (next) => seen.push(next)),
    validPayload,
  );
  assert.equal(
    persistEvaluationRoom(undefined, validPayload, (next) => seen.push(next)),
    validPayload,
  );
  assert.deepEqual(seen, [validPayload, validPayload]);
  assert.equal(persistEvaluationRoom(null, tamperedPayload), null);
});

test("read returns the stored canonical fragment or null", () => {
  assert.equal(
    readStoredEvaluationRoom(
      memoryStorage({ [EVALUATION_ROOM_STORAGE_KEY]: validPayload }),
    ),
    validPayload,
  );
  assert.equal(readStoredEvaluationRoom(memoryStorage()), null);
  assert.equal(
    readStoredEvaluationRoom(
      memoryStorage({
        [EVALUATION_ROOM_STORAGE_KEY]: `https://furma.tech/portfolio${validPayload}`,
      }),
    ),
    validPayload,
  );
  for (const stored of [tamperedPayload, "#other=abc", "", "garbage"]) {
    assert.equal(
      readStoredEvaluationRoom(
        memoryStorage({ [EVALUATION_ROOM_STORAGE_KEY]: stored }),
      ),
      null,
      `expected null for stored ${stored.slice(0, 40)}`,
    );
  }
});

test("read tolerates missing storage, non-string values and throwing getItem", () => {
  assert.equal(readStoredEvaluationRoom(null), null);
  assert.equal(readStoredEvaluationRoom(undefined), null);
  assert.equal(readStoredEvaluationRoom(throwingStorage), null);
  const nonString = {
    getItem: () => 42,
    setItem(): void {},
    removeItem(): void {},
  };
  assert.equal(readStoredEvaluationRoom(nonString as never), null);
  const undefining = {
    getItem: () => undefined,
    setItem(): void {},
    removeItem(): void {},
  };
  assert.equal(readStoredEvaluationRoom(undefining as never), null);
});

test("clear removes the key and notifies with null", () => {
  const storage = memoryStorage({
    [EVALUATION_ROOM_STORAGE_KEY]: validPayload,
  });
  const seen: (string | null)[] = [];
  clearStoredEvaluationRoom(storage, (next) => seen.push(next));
  assert.equal(storage.map.has(EVALUATION_ROOM_STORAGE_KEY), false);
  assert.deepEqual(seen, [null]);
  clearStoredEvaluationRoom(storage);
  assert.equal(storage.map.has(EVALUATION_ROOM_STORAGE_KEY), false);
});

test("clear tolerates throwing and missing storage and still notifies", () => {
  const seen: (string | null)[] = [];
  assert.doesNotThrow(() =>
    clearStoredEvaluationRoom(throwingStorage, (next) => seen.push(next)),
  );
  assert.doesNotThrow(() =>
    clearStoredEvaluationRoom(null, (next) => seen.push(next)),
  );
  assert.doesNotThrow(() =>
    clearStoredEvaluationRoom(undefined, (next) => seen.push(next)),
  );
  assert.deepEqual(seen, [null, null, null]);
});

test("a persisted room round-trips through read and the resume href", () => {
  const storage = memoryStorage();
  assert.equal(persistEvaluationRoom(storage, validPayload), validPayload);
  const stored = readStoredEvaluationRoom(storage);
  assert.equal(stored, validPayload);
  assert.ok(stored);
  assert.equal(evaluationRoomResumeHref(stored), `/portfolio${validPayload}`);
  clearStoredEvaluationRoom(storage);
  assert.equal(readStoredEvaluationRoom(storage), null);
});

test("the resume href points at the portfolio room or is null", () => {
  assert.equal(evaluationRoomResumeHref(validPayload), `/portfolio${validPayload}`);
  assert.equal(
    evaluationRoomResumeHref(`https://furma.tech/portfolio${validPayload}`),
    `/portfolio${validPayload}`,
  );
  for (const raw of [tamperedPayload, "#other=abc", "", "#evaluation-room="]) {
    assert.equal(evaluationRoomResumeHref(raw), null);
  }
  assert.equal(evaluationRoomResumeHref(null as never), null);
  assert.equal(evaluationRoomResumeHref(42 as never), null);
});

test("the store validates through the codec with no DOM or React references", () => {
  assert.match(storeSource, /decodeEvaluationRoom/);
  assert.match(storeSource, /from "\.\/evaluation-room"/);
  assert.doesNotMatch(storeSource, /window|document|React|localStorage/);
});

test("the resume door is a client component driven by hash, change and storage events", () => {
  assert.ok(resumeSource.startsWith('"use client";'));
  assert.match(resumeSource, /window\.location\.hash/);
  assert.match(resumeSource, /parseEvaluationRoomPayload/);
  assert.match(resumeSource, /persistEvaluationRoom/);
  assert.match(resumeSource, /readStoredEvaluationRoom/);
  assert.match(resumeSource, /addEventListener\("hashchange", syncFromLocation\)/);
  assert.match(
    resumeSource,
    /addEventListener\(EVALUATION_ROOM_CHANGE_EVENT, onChange\)/,
  );
  assert.match(resumeSource, /addEventListener\("storage", onStorage\)/);
  assert.match(resumeSource, /removeEventListener\("hashchange", syncFromLocation\)/);
  assert.match(
    resumeSource,
    /removeEventListener\(EVALUATION_ROOM_CHANGE_EVENT, onChange\)/,
  );
  assert.match(resumeSource, /removeEventListener\("storage", onStorage\)/);
});

test("the resume door renders the resume anchor and clear button only with a payload", () => {
  assert.match(resumeSource, /if \(payload === null\) return null;/);
  assert.match(resumeSource, /evaluationRoomResumeHref\(payload\)/);
  assert.match(resumeSource, /href=\{href\}/);
  assert.match(resumeSource, />\s*Resume evaluation room\s*</);
  assert.match(resumeSource, /type="button"/);
  assert.match(resumeSource, /onClick=\{handleClear\}/);
  assert.match(resumeSource, />\s*Clear\s*</);
  assert.match(resumeSource, /clearStoredEvaluationRoom/);
});

test("the resume door uses only token classes at or above the opacity floor", () => {
  assert.match(resumeSource, /font-mono/);
  assert.match(resumeSource, /text-label|text-meta/);
  const opacities = [...resumeSource.matchAll(/text-foreground\/(\d+)/g)].map(
    (match) => Number(match[1]),
  );
  assert.ok(opacities.length > 0);
  for (const opacity of opacities) {
    assert.ok(opacity >= 60, `text-foreground/${opacity} is below the floor`);
  }
  assert.doesNotMatch(resumeSource, /#[0-9a-fA-F]{3,8}\b|rgb\(|rgba\(|bg-(?:amber|green|blue|purple|red|yellow)-/);
});

test("StudioChrome mounts the resume door exactly once inside the header", () => {
  assert.match(
    chromeSource,
    /import \{ EvaluationRoomResume \} from "@\/components\/portfolio\/EvaluationRoomResume";/,
  );
  assert.equal((chromeSource.match(/<EvaluationRoomResume \/>/g) ?? []).length, 1);
  const headerStart = chromeSource.indexOf("<header");
  const headerEnd = chromeSource.indexOf("</header>");
  assert.ok(headerStart >= 0 && headerEnd > headerStart);
  const header = chromeSource.slice(headerStart, headerEnd);
  assert.ok(header.includes("<EvaluationRoomResume />"));
});
