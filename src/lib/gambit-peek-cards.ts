export type Square = readonly [x: number, y: number];

export interface Table {
  king: Square;
  left: Square;
  right: Square;
  flipped?: boolean;
  mate?: boolean;
}

export const START: Table = { king: [4, 0], left: [0, 3], right: [7, 2] };

export const GAMBIT_PEEK_CARDS = [
  {
    id: "one",
    ink: "yellow",
    face: "1",
    name: "1: one move",
    steps: [
      { ...START, right: [7, 0] },
      { ...START, right: [7, 0], king: [3, 1] },
    ],
    say: "Check. But one move lets the king run.",
  },
  {
    id: "two",
    ink: "blue",
    face: "2",
    name: "2: two moves",
    steps: [
      { ...START, left: [0, 1] },
      { ...START, left: [0, 1], right: [7, 0] },
      { ...START, left: [0, 1], right: [7, 0], mate: true },
    ],
    say: "Two moves. Checkmate.",
  },
  {
    id: "flip",
    ink: "green",
    face: "flip",
    name: "Flip: swap colours",
    steps: [
      { ...START, flipped: true },
      { ...START, flipped: true, king: [3, 1] },
    ],
    say: "Colours swap. Now you are the king. Run.",
  },
] as const satisfies readonly {
  id: string;
  ink: string;
  face: string;
  name: string;
  steps: readonly Table[];
  say: string;
}[];

export type GambitPeekCard = (typeof GAMBIT_PEEK_CARDS)[number];
