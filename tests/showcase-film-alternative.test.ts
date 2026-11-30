import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  CURRENT_SHOWCASE,
  SHOWCASE_FILMS,
  showcaseFilmSummaryId,
} from "../src/lib/showcase-films.ts";

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const filmsSource = read("../src/lib/showcase-films.ts");
const filmSource = read("../src/components/ui/project/ProjectFilm.tsx");
const pageSource = read("../src/app/showcase/page.tsx");

const FILMS = [
  ...new Set([
    ...Object.values(SHOWCASE_FILMS),
    ...CURRENT_SHOWCASE.map((entry) => entry.film),
  ]),
];

test("every film carries a non-empty summary", () => {
  for (const film of FILMS) {
    assert.equal(typeof film.summary, "string", `${film.mp4} has no summary`);
    assert.ok(film.summary.trim().length > 0, `${film.mp4} has an empty summary`);
  }
});

test("a film's summary is written once, in the film data", () => {
  for (const film of FILMS) {
    const written = filmsSource.split(film.summary).length - 1;
    assert.equal(
      written,
      1,
      `${film.mp4}'s summary is written ${written} times in the film data`,
    );
  }
});

test("the showcase line is the film's own summary, not a second copy", () => {
  for (const entry of CURRENT_SHOWCASE) {
    assert.equal(
      entry.line,
      entry.film.summary,
      `${entry.name} carries a line that diverges from its film's summary`,
    );
  }
});

test("each film has its own summary", () => {
  const summaries = CURRENT_SHOWCASE.map((entry) => entry.film.summary);
  assert.equal(new Set(summaries).size, summaries.length);
});

test("each film's summary id is unique and usable as an id", () => {
  const ids = FILMS.map((film) => showcaseFilmSummaryId(film));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^[A-Za-z][A-Za-z0-9_-]*$/, `"${id}" is not a usable id`);
  }
});

test("the video is described by the film's summary", () => {
  const video = filmSource.match(/<video[\s\S]*?>/)?.[0] ?? "";
  assert.ok(video, "no video element found in ProjectFilm");
  assert.match(video, /aria-describedby=/, "the video must carry aria-describedby");
});

test("the summary is rendered visibly in the figcaption", () => {
  const figcaption = filmSource.match(/<figcaption[\s\S]*?<\/figcaption>/)?.[0] ?? "";
  assert.ok(figcaption, "no figcaption found in ProjectFilm");
  assert.match(
    figcaption,
    /\{film\.summary\}/,
    "the figcaption must render the film's summary",
  );
  assert.doesNotMatch(
    figcaption,
    /sr-only|aria-hidden/,
    "the summary must be visible, not hidden from the reader",
  );
});

test("the film keeps the illustrative caption it had", () => {
  assert.match(filmSource, /illustrative, not a product screenshot/);
});

test("no fake captions track is added anywhere in src", () => {
  const dir = new URL("../src/", import.meta.url);
  const offenders: string[] = [];
  const walk = (target: URL): void => {
    for (const entry of readdirSync(target, { withFileTypes: true })) {
      const child = new URL(`${entry.name}${entry.isDirectory() ? "/" : ""}`, target);
      if (entry.isDirectory()) {
        walk(child);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const source = readFileSync(child, "utf8");
        if (/<track\b|kind=["']captions["']/.test(source)) {
          offenders.push(child.pathname);
        }
      }
    }
  };
  walk(dir);
  assert.deepEqual(offenders, []);
});

test("the showcase page shows the film's summary in the element the film names", () => {
  const paragraphId = pageSource.match(/<p\b[^>]*\bid=\{([^}]*)\}[^>]*>/)?.[1];
  const named = pageSource.match(/<ProjectFilm[\s\S]*?summaryId=\{([^}]*)\}/)?.[1];
  assert.ok(paragraphId, "the showcase page must render the summary in an element with an id");
  assert.ok(named, "the film must be given the id of the visible summary");
  assert.equal(
    paragraphId,
    named,
    "the video must describe the element that carries the summary",
  );
  assert.match(
    pageSource,
    /showcaseFilmSummaryId\(item\.film\)/,
    "the id must come from the shared film data",
  );
  assert.match(
    pageSource,
    /<p\b[^>]*\bid=\{[^}]*\}[^>]*>[\s\S]*?\{item\.line\}[\s\S]*?<\/p>/,
    "the page must render the film's line, which is the film's summary",
  );
});
