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
  burned: {
    src: "/showcase/burned-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Burned start page: the question How many tokens did you burn? set in coloured blocks, a Copy the prompt button, and the chat apps whose exports it reads.",
  },
  benxer: {
    src: "/showcase/benxer-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Benxer rankings: AI models listed by index score with bars, beside a chart of score against cost per task.",
  },
  triail: {
    src: "/showcase/triail-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Triail start page asking What do you need AI to get right?, with a box for the question and three ready examples.",
  },
  qart: {
    src: "/showcase/qart-screen.jpg",
    width: 1040,
    height: 680,
    alt: "QArt start page: a QR code drawn into Hokusai's South Wind, Clear Sky beside a field for the link to encode.",
  },
  bloxs: {
    src: "/showcase/bloxs-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Bloxs home page: Copy-owned React components for agent interfaces, beside a working prompt box and its source code.",
  },
  linkup: {
    src: "/showcase/linkup-screen.jpg",
    width: 1040,
    height: 680,
    alt: "LinkUp start page: Strangers for a second, beside a form to choose text, voice or video and a topic.",
  },
  putarenfe: {
    src: "/showcase/puta-renfe-screen.jpg",
    width: 1040,
    height: 680,
    alt: "puta.renfe home page in Spanish: 52,8 % of Murcia/Alicante trains under five minutes late in November 2026, beside punctuality for 13 commuter networks.",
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
