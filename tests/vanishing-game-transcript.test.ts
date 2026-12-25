import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  createVanishingGame,
  MAX_MOVES,
  placeMark,
  type VanishingGameState,
} from "../src/lib/vanishing-game.ts";
import {
  VANISHING_GAME_HASH_PREFIX,
  decodeVanishingTranscript,
  encodeVanishingTranscript,
  replayVanishingTranscript,
} from "../src/lib/vanishing-game-transcript.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function playSequence(moves: readonly number[]): VanishingGameState {
  let state = createVanishingGame();
  for (const square of moves) {
    state = placeMark(state, square);
  }
  return state;
}

test("VANISHING_GAME_HASH_PREFIX is the expected fragment prefix", () => {
  assert.equal(VANISHING_GAME_HASH_PREFIX, "#vanishing-game=");
});

test("encode/decode round-trips a short legal game", () => {
  const moves = [1, 4, 2, 5, 3];
  const hash = encodeVanishingTranscript(moves);
  assert.equal(hash, "#vanishing-game=14253");
  assert.deepEqual(decodeVanishingTranscript(hash as string), moves);
});

test("round-trip preserves a game with evictions", () => {
  const moves = [1, 4, 2, 6, 5, 9, 3];
  const hash = encodeVanishingTranscript(moves);
  assert.equal(hash, "#vanishing-game=1426593");
  const decoded = decodeVanishingTranscript(hash as string);
  assert.deepEqual(decoded, moves);
  const replayed = replayVanishingTranscript(decoded as number[]);
  const expected = playSequence(moves);
  assert.deepEqual(replayed, expected);
  assert.equal(replayed?.outcome, null);
  assert.equal(replayed?.board[0], null);
  assert.equal(replayed?.board[2], "X");
});

test("round-trip preserves a terminal outcome", () => {
  const moves = [1, 4, 2, 5, 3];
  const decoded = decodeVanishingTranscript(
    encodeVanishingTranscript(moves) as string,
  );
  assert.deepEqual(decoded, moves);
  const replayed = replayVanishingTranscript(decoded as number[]);
  assert.equal(replayed?.outcome, "x-win");
  assert.deepEqual(replayed?.winningLine, [1, 2, 3]);
});

test("round-trip preserves a max-length draw", () => {
  const moves: number[] = [];
  let state = createVanishingGame();
  const xCycle = [1, 2, 6, 8];
  const oCycle = [3, 4, 7, 9];
  let xi = 0;
  let oi = 0;
  for (let i = 0; i < MAX_MOVES; i += 1) {
    const square =
      state.turn === "X"
        ? xCycle[xi++ % xCycle.length]!
        : oCycle[oi++ % oCycle.length]!;
    moves.push(square);
    state = placeMark(state, square);
  }
  assert.equal(state.outcome, "draw");
  assert.equal(moves.length, MAX_MOVES);
  const hash = encodeVanishingTranscript(moves);
  assert.equal(typeof hash, "string");
  assert.deepEqual(decodeVanishingTranscript(hash as string), moves);
  assert.equal(replayVanishingTranscript(moves)?.outcome, "draw");
});

test("decodeVanishingTranscript extracts the fragment from a full URL", () => {
  const moves = [5, 1, 9];
  const hash = encodeVanishingTranscript(moves) as string;
  const url = `https://furma.tech/portfolio/tic-tac-toe-disappear?ref=share${hash}`;
  assert.deepEqual(decodeVanishingTranscript(url), moves);
  assert.deepEqual(decodeVanishingTranscript(hash), moves);
});

test("encodeVanishingTranscript rejects empty, illegal, out-of-range, and over-length sequences", () => {
  assert.equal(encodeVanishingTranscript([]), null);
  assert.equal(encodeVanishingTranscript([0]), null);
  assert.equal(encodeVanishingTranscript([10]), null);
  assert.equal(encodeVanishingTranscript([1.5]), null);
  assert.equal(encodeVanishingTranscript([1, 1]), null);
  assert.equal(encodeVanishingTranscript([1, 4, 2, 5, 3, 6]), null);
  const overLength = Array.from({ length: MAX_MOVES + 1 }, (_, i) => (i % 9) + 1);
  assert.equal(encodeVanishingTranscript(overLength), null);
});

test("decodeVanishingTranscript rejects empty, non-digit, illegal, post-win, and over-length payloads", () => {
  assert.equal(decodeVanishingTranscript("#vanishing-game="), null);
  assert.equal(decodeVanishingTranscript("#vanishing-game=0"), null);
  assert.equal(decodeVanishingTranscript("#vanishing-game=12a"), null);
  assert.equal(decodeVanishingTranscript("#vanishing-game=1 2"), null);
  assert.equal(decodeVanishingTranscript("#vanishing-game=11"), null);
  assert.equal(decodeVanishingTranscript("#vanishing-game=142536"), null);
  assert.equal(
    decodeVanishingTranscript(`#vanishing-game=${"1".repeat(MAX_MOVES + 1)}`),
    null,
  );
  assert.equal(decodeVanishingTranscript("https://furma.tech/no-hash"), null);
  assert.equal(decodeVanishingTranscript("#other=123"), null);
  assert.equal(decodeVanishingTranscript("not-a-hash"), null);
});

test("replayVanishingTranscript returns the resulting state or null", () => {
  const state = replayVanishingTranscript([1, 4, 2]);
  assert.deepEqual(state, playSequence([1, 4, 2]));
  assert.equal(replayVanishingTranscript([]), null);
  assert.equal(replayVanishingTranscript([1, 1]), null);
  assert.equal(replayVanishingTranscript([9, 9]), null);
});

test("VanishingGame wires share link restore without persistence or extra tracking", () => {
  const source = read("../src/components/portfolio/VanishingGame.tsx");
  assert.match(source, /from "@\/lib\/vanishing-game-transcript"/);
  assert.match(source, /decodeVanishingTranscript/);
  assert.match(source, /encodeVanishingTranscript/);
  assert.match(source, /VANISHING_GAME_HASH_PREFIX/);
  assert.match(source, /Copy game link/);
  assert.match(source, /window\.location\.hash/);
  assert.match(source, /navigator\.clipboard\.writeText/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /moveCount > 0/);
  assert.match(source, /focus-visible:outline-2 focus-visible:outline-foreground/);
  assert.match(source, /min-h-\[44px\]/);

  assert.doesNotMatch(source, /localStorage/);
  assert.doesNotMatch(source, /sessionStorage/);
  assert.doesNotMatch(source, /document\.cookie/);
  assert.equal(
    source.match(/trackEvent\(/g)?.length,
    1,
    "only the existing finish tracking call may remain",
  );
  assert.match(
    source,
    /trackEvent\("vanishing_game_finish",\s*\{\s*product:\s*"tic-tac-toe",\s*outcome:\s*next\.outcome,\s*\}\)/,
  );
});
