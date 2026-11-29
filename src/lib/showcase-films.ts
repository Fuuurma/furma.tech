/**
 * Motion showcase films (rendered in the furma-motion Remotion repo).
 * Files live in public/showcase/<slug>.{mp4,jpg}; SHOWCASE_FILMS keys are
 * the projectIds case pages pass to ProjectHero, CURRENT_SHOWCASE is the
 * /showcase page list.
 */

export interface ShowcaseFilm {
  mp4: string;
  poster: string;
  /** Accessible name for the video element. */
  label: string;
}

const film = (slug: string, name: string): ShowcaseFilm => ({
  mp4: `/showcase/${slug}.mp4`,
  poster: `/showcase/${slug}.jpg`,
  label: `${name} — motion showcase`,
});

export const SHOWCASE_FILMS: Record<string, ShowcaseFilm> = {
  aitlas: film("aitlas", "Aitlas"),
  restauramanager: film("restauramanager", "restauManager"),
  guidetours: film("guidetours", "GuideTours"),
  "tic-tac-toe": film("tictactoe", "Tic-Tac-Toe Disappear"),
  qart: film("qart", "QArt"),
  financehub: film("financehub", "FinanceHub"),
  pickstracker: film("pickstracker", "PicksTracker"),
  linkup: film("linkup", "LinkUp"),
  onetomany: film("onetomany", "OneToMany"),
  opengovern: film("opengovern", "OpenGovern"),
};

export function getShowcaseFilm(projectId: string): ShowcaseFilm | undefined {
  return SHOWCASE_FILMS[projectId];
}

export interface ShowcaseEntry {
  film: ShowcaseFilm;
  name: string;
  kind: string;
  status: "In Development" | "Paused" | "Roadmap" | "Beta" | "Prototype";
  /** What the film shows, in one line. */
  line: string;
  /** Case-study page, when the product has one. */
  href?: string;
}

const entry = (
  slug: string,
  name: string,
  kind: string,
  status: ShowcaseEntry["status"],
  line: string,
  href?: string,
): ShowcaseEntry => ({ film: film(slug, name), name, kind, status, line, href });

export const CURRENT_SHOWCASE: ShowcaseEntry[] = [
  entry("tictactoe", "Tic-Tac-Toe", "Games", "Beta", "Three marks each; X's expired mark opens O's winning line.", "/portfolio/tic-tac-toe-disappear"),
  entry("qart", "QArt", "Marketing", "In Development", "A plain QR code is painted into art, then scanned.", "/portfolio/qart"),
  entry("puta-renfe", "Renfe", "Civic Tech", "In Development", "Renfe reliability from official open data: delays, cancellations, skipped stops.", "/portfolio/putarenfe"),
];
