import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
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

const { buildShowcaseRoomLink } = await import(
  "../src/lib/showcase-room-bridge.ts"
);
const { decodeEvaluationRoom, EVALUATION_ROOM_HASH_PREFIX } = await import(
  "../src/lib/evaluation-room.ts"
);

const CATALOGUE_IDS = HOME_PROJECTS.map((project) => project.id);

test("incomplete circuit returns no room link", () => {
  assert.equal(buildShowcaseRoomLink([], "need a decision"), null);
  assert.equal(
    buildShowcaseRoomLink(CATALOGUE_IDS.slice(0, 5), "need a decision"),
    null,
  );
});

test("complete circuit encodes a room link that round-trips all six catalogue ids in order", () => {
  const fragment = buildShowcaseRoomLink(CATALOGUE_IDS, "need a decision");
  assert.notEqual(fragment, null);
  assert.ok(fragment.startsWith(EVALUATION_ROOM_HASH_PREFIX));

  const room = decodeEvaluationRoom(fragment);
  assert.notEqual(room, null);
  assert.deepEqual(room.productIds, CATALOGUE_IDS);
  assert.equal(room.need, "need a decision");
});

test("unknown and duplicate ids are normalized away before encoding", () => {
  const fragment = buildShowcaseRoomLink(
    ["unknown", ...CATALOGUE_IDS, CATALOGUE_IDS[0], "other"],
    "need a decision",
  );
  assert.notEqual(fragment, null);
  const room = decodeEvaluationRoom(fragment);
  assert.notEqual(room, null);
  assert.deepEqual(room.productIds, CATALOGUE_IDS);
});

test("empty need still encodes a complete circuit room link", () => {
  const fragment = buildShowcaseRoomLink(CATALOGUE_IDS, "");
  assert.notEqual(fragment, null);
  const room = decodeEvaluationRoom(fragment);
  assert.notEqual(room, null);
  assert.equal(room.need, "");
  assert.deepEqual(room.productIds, CATALOGUE_IDS);
});
