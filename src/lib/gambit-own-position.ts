import {
  GAMBIT_CARDS,
  type GambitCard,
  type PieceType,
} from "#gambit-turn";

export const BOARD_FILES = [
  "a", "b", "c", "d", "e", "f", "g", "h",
] as const;

export const BOARD_RANKS = [
  "1", "2", "3", "4", "5", "6", "7", "8",
] as const;

export type BoardFile = (typeof BOARD_FILES)[number];
export type BoardRank = (typeof BOARD_RANKS)[number];
export type BoardSquare = `${BoardFile}${BoardRank}`;

export const BOARD_SQUARES: readonly BoardSquare[] = BOARD_RANKS.flatMap(
  (rank) => BOARD_FILES.map((file) => `${file}${rank}` as BoardSquare),
);

export function isBoardSquare(value: string): value is BoardSquare {
  return /^[a-h][1-8]$/.test(value);
}

const CARD_PIECE_TYPES: ReadonlySet<PieceType> = new Set(
  GAMBIT_CARDS.map((card) => card.pieceType),
);

const KNIGHT_OFFSETS: readonly (readonly [number, number])[] = [
  [1, 2], [2, 1], [2, -1], [1, -2],
  [-1, -2], [-2, -1], [-2, 1], [-1, 2],
];

const ROOK_DIRS: readonly (readonly [number, number])[] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

const BISHOP_DIRS: readonly (readonly [number, number])[] = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

export function legalDestinations(
  pieceType: PieceType,
  square: string,
): readonly BoardSquare[] {
  if (!isBoardSquare(square)) return [];
  if (!CARD_PIECE_TYPES.has(pieceType)) return [];
  const file = square.charCodeAt(0) - 97;
  const rank = square.charCodeAt(1) - 49;
  const destinations: BoardSquare[] = [];
  const add = (targetFile: number, targetRank: number) => {
    if (targetFile < 0 || targetFile > 7) return;
    if (targetRank < 0 || targetRank > 7) return;
    destinations.push(
      `${String.fromCharCode(97 + targetFile)}${targetRank + 1}` as BoardSquare,
    );
  };
  if (pieceType === "knight") {
    for (const [fileStep, rankStep] of KNIGHT_OFFSETS) {
      add(file + fileStep, rank + rankStep);
    }
    return destinations.sort();
  }
  const dirs = pieceType === "rook" ? ROOK_DIRS : BISHOP_DIRS;
  for (const [fileStep, rankStep] of dirs) {
    let targetFile = file + fileStep;
    let targetRank = rank + rankStep;
    while (
      targetFile >= 0 && targetFile <= 7 &&
      targetRank >= 0 && targetRank <= 7
    ) {
      add(targetFile, targetRank);
      targetFile += fileStep;
      targetRank += rankStep;
    }
  }
  return destinations.sort();
}

export function describeOwnPositionMove(
  card: GambitCard,
  from: BoardSquare,
  to: BoardSquare,
): string {
  const allowed = legalDestinations(card.pieceType, from).length;
  return `${card.title}: ${card.pieceType} ${from} \u2192 ${to}. The card allows ${allowed} squares from ${from} on an empty board.`;
}
