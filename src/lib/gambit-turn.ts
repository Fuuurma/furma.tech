export type PieceType = "king" | "queen" | "rook" | "bishop" | "knight" | "pawn";

export type PieceColor = "white" | "black";

export interface Piece {
  readonly square: string;
  readonly type: PieceType;
  readonly color: PieceColor;
}

export interface Move {
  readonly from: string;
  readonly to: string;
  readonly piece: PieceType;
  readonly captured: PieceType | null;
}

export interface GambitCard {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly pieceType: PieceType;
}

export type GambitPhase = "awaiting-draw" | "awaiting-move" | "turn-ended";

export interface GambitTurnState {
  readonly pieces: readonly Piece[];
  readonly cardIndex: number;
  readonly phase: GambitPhase;
  readonly playedMove: Move | null;
  readonly moveHistory: readonly Move[];
}

export const GAMBIT_CARDS: readonly GambitCard[] = [
  {
    id: "knight-move",
    title: "Knight moves only",
    description:
      "The knight jumps in an L: two squares one way, then one square sideways. This card lets you move a knight, and nothing else.",
    pieceType: "knight",
  },
  {
    id: "rook-move",
    title: "Rook moves only",
    description:
      "The rook slides any number of squares along a rank or a file, stopping at the first piece in its path. This card lets you move a rook, and nothing else.",
    pieceType: "rook",
  },
  {
    id: "bishop-move",
    title: "Bishop moves only",
    description:
      "The bishop slides any number of squares along a diagonal, stopping at the first piece in its path. This card lets you move a bishop, and nothing else.",
    pieceType: "bishop",
  },
];

export const INITIAL_PIECES: readonly Piece[] = [
  { square: "a1", type: "rook", color: "white" },
  { square: "b2", type: "pawn", color: "white" },
  { square: "c1", type: "bishop", color: "white" },
  { square: "d4", type: "knight", color: "white" },
  { square: "e1", type: "king", color: "white" },
  { square: "a5", type: "pawn", color: "black" },
  { square: "e6", type: "pawn", color: "black" },
  { square: "f4", type: "pawn", color: "black" },
];

export function createGambitTurnState(): GambitTurnState {
  return {
    pieces: INITIAL_PIECES.map((piece) => ({ ...piece })),
    cardIndex: 0,
    phase: "awaiting-draw",
    playedMove: null,
    moveHistory: [],
  };
}

export function resetGambitTurnState(): GambitTurnState {
  return createGambitTurnState();
}

export function currentCard(state: GambitTurnState): GambitCard {
  const card = GAMBIT_CARDS[state.cardIndex % GAMBIT_CARDS.length];
  if (card === undefined) {
    throw new Error("gambit-turn: card deck is empty");
  }
  return card;
}

function parseSquare(square: string): { file: number; rank: number } | null {
  if (!/^[a-h][1-8]$/.test(square)) return null;
  return { file: square.charCodeAt(0) - 97, rank: square.charCodeAt(1) - 49 };
}

export function isValidSquare(square: string): boolean {
  return parseSquare(square) !== null;
}

function squareName(file: number, rank: number): string {
  return `${String.fromCharCode(97 + file)}${rank + 1}`;
}

function pieceAt(pieces: readonly Piece[], file: number, rank: number): Piece | null {
  const target = squareName(file, rank);
  return pieces.find((piece) => piece.square === target) ?? null;
}

function onBoard(file: number, rank: number): boolean {
  return file >= 0 && file <= 7 && rank >= 0 && rank <= 7;
}

const KNIGHT_OFFSETS: readonly (readonly [number, number])[] = [
  [1, 2], [2, 1], [2, -1], [1, -2],
  [-1, -2], [-2, -1], [-2, 1], [-1, 2],
];

const KING_OFFSETS: readonly (readonly [number, number])[] = [
  [1, 0], [1, 1], [0, 1], [-1, 1],
  [-1, 0], [-1, -1], [0, -1], [1, -1],
];

const ROOK_DIRS: readonly (readonly [number, number])[] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

const BISHOP_DIRS: readonly (readonly [number, number])[] = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

function destination(
  state: GambitTurnState,
  mover: Piece,
  file: number,
  rank: number,
): Move | null {
  if (!onBoard(file, rank)) return null;
  const occupant = pieceAt(state.pieces, file, rank);
  if (occupant !== null && occupant.color === mover.color) return null;
  return {
    from: mover.square,
    to: squareName(file, rank),
    piece: mover.type,
    captured: occupant === null ? null : occupant.type,
  };
}

function movesForPiece(state: GambitTurnState, mover: Piece): Move[] {
  const origin = parseSquare(mover.square);
  if (origin === null) return [];
  const { file, rank } = origin;
  const moves: Move[] = [];
  const push = (targetFile: number, targetRank: number) => {
    const move = destination(state, mover, targetFile, targetRank);
    if (move !== null) moves.push(move);
  };
  if (mover.type === "knight") {
    for (const [df, dr] of KNIGHT_OFFSETS) push(file + df, rank + dr);
    return moves;
  }
  if (mover.type === "king") {
    for (const [df, dr] of KING_OFFSETS) push(file + df, rank + dr);
    return moves;
  }
  if (mover.type === "pawn") {
    const dir = mover.color === "white" ? 1 : -1;
    const startRank = mover.color === "white" ? 1 : 6;
    if (onBoard(file, rank + dir) && pieceAt(state.pieces, file, rank + dir) === null) {
      push(file, rank + dir);
      if (
        rank === startRank &&
        pieceAt(state.pieces, file, rank + 2 * dir) === null
      ) {
        push(file, rank + 2 * dir);
      }
    }
    for (const df of [-1, 1]) {
      const occupant = onBoard(file + df, rank + dir)
        ? pieceAt(state.pieces, file + df, rank + dir)
        : null;
      if (occupant !== null && occupant.color !== mover.color) {
        push(file + df, rank + dir);
      }
    }
    return moves;
  }
  const dirs: readonly (readonly [number, number])[] =
    mover.type === "rook"
      ? ROOK_DIRS
      : mover.type === "bishop"
        ? BISHOP_DIRS
        : [...ROOK_DIRS, ...BISHOP_DIRS];
  for (const [df, dr] of dirs) {
    let targetFile = file + df;
    let targetRank = rank + dr;
    while (onBoard(targetFile, targetRank)) {
      const occupant = pieceAt(state.pieces, targetFile, targetRank);
      if (occupant !== null && occupant.color === mover.color) break;
      push(targetFile, targetRank);
      if (occupant !== null) break;
      targetFile += df;
      targetRank += dr;
    }
  }
  return moves;
}

function compareMoves(left: Move, right: Move): number {
  if (left.from !== right.from) return left.from < right.from ? -1 : 1;
  if (left.to !== right.to) return left.to < right.to ? -1 : 1;
  return 0;
}

export function legalMoves(state: GambitTurnState): readonly Move[] {
  if (state.phase !== "awaiting-move") return [];
  const card = currentCard(state);
  const movers = state.pieces.filter(
    (piece) => piece.type === card.pieceType && piece.color === "white",
  );
  return movers.flatMap((mover) => movesForPiece(state, mover)).sort(compareMoves);
}

export function drawCard(state: GambitTurnState): GambitTurnState {
  if (state.phase === "awaiting-move") return state;
  if (state.phase === "turn-ended") {
    return {
      ...state,
      cardIndex: (state.cardIndex + 1) % GAMBIT_CARDS.length,
      phase: "awaiting-move",
      playedMove: null,
    };
  }
  return { ...state, phase: "awaiting-move" };
}

export function playMove(
  state: GambitTurnState,
  from: string,
  to: string,
): GambitTurnState {
  if (state.phase !== "awaiting-move") return state;
  if (!isValidSquare(from) || !isValidSquare(to)) return state;
  const move = legalMoves(state).find(
    (candidate) => candidate.from === from && candidate.to === to,
  );
  if (move === undefined) return state;
  const pieces = state.pieces
    .filter((piece) => piece.square !== to)
    .map((piece) =>
      piece.square === from ? { ...piece, square: to } : piece,
    );
  return {
    ...state,
    pieces,
    phase: "turn-ended",
    playedMove: move,
    moveHistory: [...state.moveHistory, move],
  };
}
