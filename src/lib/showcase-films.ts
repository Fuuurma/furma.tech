import type { HomeProject } from "./home-projects";
import type { PortfolioExample } from "./portfolio-examples";

/**
 * Motion showcase films (rendered in the furma-motion Remotion repo), for
 * advertised work only: archived pages fall back to their concept visual.
 * Files live in public/showcase/<slug>.{mp4,jpg}; SHOWCASE_FILMS keys are
 * the projectIds case pages pass to ProjectHero, CURRENT_SHOWCASE the list.
 */

export interface ShowcaseFilm {
  slug: string;
  mp4: string;
  poster: string;
  /** Accessible name for the video element. */
  label: string;
  /** What the film shows, in one sentence — the video's text alternative. */
  summary: string;
}

const film = (slug: string, label: string, summary: string): ShowcaseFilm => ({
  slug,
  mp4: `/showcase/${slug}.mp4`,
  poster: `/showcase/${slug}.jpg`,
  label,
  summary,
});

const FILMS = {
  tictactoe: film(
    "tictactoe",
    "Tic-Tac-Toe Disappear — motion showcase",
    "Three marks each; X's expired mark opens O's winning line.",
  ),
  qart: film(
    "qart",
    "QArt — motion showcase",
    "A plain QR code is painted into art, then scanned.",
  ),
  "puta-renfe": film(
    "puta-renfe",
    "Renfe — motion showcase",
    "Renfe reliability from official open data: delays, cancellations, skipped stops.",
  ),
};

export const SHOWCASE_FILMS: Record<string, ShowcaseFilm> = {
  "tic-tac-toe": FILMS.tictactoe,
  qart: FILMS.qart,
  putarenfe: FILMS["puta-renfe"],
};

export function getShowcaseFilm(projectId: string): ShowcaseFilm | undefined {
  return SHOWCASE_FILMS[projectId];
}

export function showcaseFilmSummaryId(film: ShowcaseFilm): string {
  return `showcase-film-summary-${film.slug}`;
}

export interface ShowcaseEntry {
  film: ShowcaseFilm;
  name: string;
  kind: string;
  status: "In Development" | "Paused" | "Roadmap" | "Beta" | "Prototype";
  /** The film's summary, shown as the showcase page's line. */
  line: string;
  href?: string;
}

const entry = (
  film: ShowcaseFilm,
  name: string,
  kind: string,
  status: ShowcaseEntry["status"],
  href?: string,
): ShowcaseEntry => ({ film, name, kind, status, line: film.summary, href });

export const CURRENT_SHOWCASE: ShowcaseEntry[] = [
  entry(
    FILMS.tictactoe,
    "Tic-Tac-Toe",
    "Games",
    "Beta",
    "/portfolio/tic-tac-toe-disappear",
  ),
  entry(FILMS.qart, "QArt", "Marketing", "In Development", "/portfolio/qart"),
  entry(
    FILMS["puta-renfe"],
    "Renfe",
    "Civic Tech",
    "In Development",
    "/portfolio/putarenfe",
  ),
];

export interface ShowcaseExample {
  href: string;
  action: string;
}

export interface ShowcaseItem {
  id: string;
  name: string;
  kind: string;
  status: ShowcaseEntry["status"];
  line: string;
  href?: string;
  film?: ShowcaseFilm;
  example?: ShowcaseExample;
}

const EXAMPLE_ACTION_FALLBACK: Record<string, string> = {
  "gambit-deck": "draw a card and play its move",
  bloxs: "inspect a provenance record",
};

export function buildShowcaseItems(
  projects: readonly HomeProject[],
  exampleFor: (projectId: string) => PortfolioExample | undefined,
): ShowcaseItem[] {
  return projects.map((project) => {
    const filmed = CURRENT_SHOWCASE.find((entry) => entry.href === project.href);
    if (filmed) {
      return {
        id: project.id,
        name: filmed.name,
        kind: filmed.kind,
        status: filmed.status,
        line: filmed.line,
        href: filmed.href,
        film: filmed.film,
      };
    }
    const example = exampleFor(project.id);
    return {
      id: project.id,
      name: project.name,
      kind: project.category,
      status: project.status as ShowcaseEntry["status"],
      line: project.description,
      example: {
        href: example?.href ?? `${project.href}#example`,
        action:
          example?.action ??
          EXAMPLE_ACTION_FALLBACK[project.id] ??
          "try the example",
      },
    };
  });
}
