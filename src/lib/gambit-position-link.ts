import { GAMBIT_CARDS } from "#gambit-turn";
import {
  isBoardSquare,
  legalDestinations,
  type BoardSquare,
} from "#gambit-own-position";

export const GAMBIT_POSITION_HASH_PREFIX = "#gambit-position=";

export interface GambitPositionSnapshot {
  readonly cardId: string;
  readonly placed: BoardSquare;
  readonly playedTo: BoardSquare | null;
}

export function encodeGambitPosition(
  snapshot: GambitPositionSnapshot,
): string | null {
  if (snapshot === null || typeof snapshot !== "object") return null;
  const { cardId, placed, playedTo } = snapshot;
  if (typeof cardId !== "string") return null;
  const card = GAMBIT_CARDS.find((entry) => entry.id === cardId);
  if (card === undefined) return null;
  if (typeof placed !== "string" || !isBoardSquare(placed)) return null;
  if (playedTo !== null) {
    if (typeof playedTo !== "string" || !isBoardSquare(playedTo)) return null;
    if (!legalDestinations(card.pieceType, placed).includes(playedTo)) {
      return null;
    }
    return `${GAMBIT_POSITION_HASH_PREFIX}${card.id},${placed},${playedTo}`;
  }
  return `${GAMBIT_POSITION_HASH_PREFIX}${card.id},${placed}`;
}

export function decodeGambitPosition(
  hash: string,
): GambitPositionSnapshot | null {
  if (typeof hash !== "string") return null;
  const hashIndex = hash.indexOf("#");
  if (hashIndex === -1) return null;
  const fragment = hash.slice(hashIndex);
  if (!fragment.startsWith(GAMBIT_POSITION_HASH_PREFIX)) return null;
  const payload = fragment.slice(GAMBIT_POSITION_HASH_PREFIX.length);
  if (payload.length === 0) return null;
  const parts = payload.split(",");
  if (parts.length !== 2 && parts.length !== 3) return null;
  const cardId = parts[0];
  const placed = parts[1];
  const card = GAMBIT_CARDS.find((entry) => entry.id === cardId);
  if (card === undefined) return null;
  if (placed === undefined || !isBoardSquare(placed)) return null;
  if (parts.length === 2) {
    return { cardId: card.id, placed, playedTo: null };
  }
  const playedTo = parts[2];
  if (playedTo === undefined || !isBoardSquare(playedTo)) return null;
  if (!legalDestinations(card.pieceType, placed).includes(playedTo)) {
    return null;
  }
  return { cardId: card.id, placed, playedTo };
}
