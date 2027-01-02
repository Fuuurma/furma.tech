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
    alt: "Tic-Tac-Toe Disappear start screen: a 3x3 game board on the left beside a right-hand panel headed Your oldest mark vanishes. The panel offers Get started and I know how to play choices, and the screen has a language switch.",
  },
  "gambit-deck": {
    src: "/showcase/gambit-deck-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Gambit Deck home screen: the Gambit Deck title under fanned cards and a pawn on the left, beside a right-hand menu of Play Online, Daily deal, vs AI and Local 2-Player choices, with a guest Playing as chip and a tour prompt.",
  },
  burned: {
    src: "/showcase/burned-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Burned home screen: a rotating coloured-block headline with a year-with-AI-agents description and a Download the scanner panel on the left, beside a wall of AI-tool logos on the right.",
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
    alt: "QArt start page: a QR code drawn into Hokusai's South Wind, Clear Sky on the right beside the heading QR codes people actually want to scan, a link field and a row of picture choices on the left.",
  },
  bloxs: {
    src: "/showcase/bloxs-screen.jpg",
    width: 1040,
    height: 680,
    alt: "Bloxs home screen: the heading React components you can make your own. beside an Add your first component code panel, above a grid of component examples with theme controls.",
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
    alt: "puta.renfe home page in Spanish: a monthly punctuality figure for Murcia/Alicante on the left beside a chart of punctuality across commuter networks on the right.",
  },
};

export const PRODUCT_SCREENS: Record<string, ProductScreen> = SCREENS;

export function getProductScreen(projectId: string): ProductScreen | undefined {
  return SCREENS[projectId];
}

const PEEK_MASTER_IDS = new Set([
  "tic-tac-toe",
  "gambit-deck",
  "burned",
  "benxer",
  "triail",
  "qart",
  "bloxs",
  "putarenfe",
]);

const PEEK_MASTER_WIDTH = 2080;

export const PEEK_SCREEN_SIZES =
  "(min-width: 1312px) 1180px, (min-width: 400px) 90vw, calc(100vw - 40px)";

export interface PeekScreenImage {
  src: string;
  srcSet: string;
  sizes: string;
}

export function getPeekScreenImage(
  projectId: string,
  screen: ProductScreen,
): PeekScreenImage {
  const master = PEEK_MASTER_IDS.has(projectId);
  const src = master ? `/peek/${projectId}-screen.webp` : screen.src;
  const width = master ? PEEK_MASTER_WIDTH : screen.width;
  return {
    src,
    srcSet: `/peek/${projectId}-screen-960.webp 960w, ${src} ${width}w`,
    sizes: PEEK_SCREEN_SIZES,
  };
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
