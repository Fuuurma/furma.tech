export interface ProductScreen {
  src: string;
  width: number;
  height: number;
  alt: string;
}

const SCREENS: Record<string, ProductScreen> = {
  "tic-tac-toe": {
    src: "/showcase/tictactoe-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Tic-Tac-Toe Disappear board in a computer match: X in the top-left corner and O in the centre and bottom-right squares of the nine, the player panel showing Mystic Sparrow's turn against the AI.",
  },
  "gambit-deck": {
    src: "/showcase/gambit-deck-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Gambit Deck local game: a chess board with both armies in place, the player's revealed hand of numbered move cards and STRIP and SKIP cards, the deck and discard piles, and the status panel showing GrumpyMaster's turn to play a card.",
  },
};

export const PRODUCT_SCREENS: Record<string, ProductScreen> = SCREENS;

export function getProductScreen(projectId: string): ProductScreen | undefined {
  return SCREENS[projectId];
}

export interface ProductScreenShareImage {
  url: string;
  width: number;
  height: number;
  alt: string;
  type: "image/jpeg";
}

export function getProductScreenShareImage(projectId: string): ProductScreenShareImage {
  const screen = SCREENS[projectId];
  if (!screen) {
    throw new Error(`No product screen for "${projectId}"`);
  }
  return {
    url: screen.src,
    width: screen.width,
    height: screen.height,
    alt: screen.alt,
    type: "image/jpeg",
  };
}
