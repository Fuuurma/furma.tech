import {
  createVanishingGame,
  MAX_MOVES,
  placeMark,
  type VanishingGameState,
} from "./vanishing-game.ts";

export const VANISHING_GAME_HASH_PREFIX = "#vanishing-game=";

export function replayVanishingTranscript(
  moves: readonly number[],
): VanishingGameState | null {
  if (moves.length === 0 || moves.length > MAX_MOVES) return null;
  let state = createVanishingGame();
  for (const move of moves) {
    if (!Number.isInteger(move) || move < 1 || move > 9) return null;
    const next = placeMark(state, move);
    if (next === state) return null;
    state = next;
  }
  return state;
}

export function encodeVanishingTranscript(moves: readonly number[]): string | null {
  const replayed = replayVanishingTranscript(moves);
  if (replayed === null) return null;
  return `${VANISHING_GAME_HASH_PREFIX}${moves.join("")}`;
}

function extractHash(input: string): string | null {
  const index = input.indexOf("#");
  if (index === -1) return null;
  return input.slice(index);
}

export function decodeVanishingTranscript(hash: string): readonly number[] | null {
  const fragment = hash.startsWith("#") ? hash : extractHash(hash);
  if (fragment === null || !fragment.startsWith(VANISHING_GAME_HASH_PREFIX)) return null;
  const payload = fragment.slice(VANISHING_GAME_HASH_PREFIX.length);
  if (payload.length === 0 || payload.length > MAX_MOVES) return null;
  if (!/^[1-9]+$/.test(payload)) return null;
  const moves = Array.from(payload, (ch) => Number(ch));
  if (replayVanishingTranscript(moves) === null) return null;
  return moves;
}
