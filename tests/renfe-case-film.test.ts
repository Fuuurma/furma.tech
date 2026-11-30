import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { SHOWCASE_FILMS } from "../src/lib/showcase-films.ts";

const publicFile = (p: string) => new URL(`../public${p}`, import.meta.url);
const pageSource = readFileSync(
  new URL("../src/app/portfolio/putarenfe/page.tsx", import.meta.url),
  "utf8",
);

test("the Renfe case page has a registered showcase film", () => {
  const film = SHOWCASE_FILMS.putarenfe;
  assert.ok(film, "SHOWCASE_FILMS has no putarenfe entry");
  assert.equal(film.mp4, "/showcase/puta-renfe.mp4");
  assert.equal(film.poster, "/showcase/puta-renfe.jpg");
  assert.match(film.label, /Renfe/);
});

test("the Renfe film and its poster ship in public/", () => {
  const film = SHOWCASE_FILMS.putarenfe;
  assert.ok(film, "SHOWCASE_FILMS has no putarenfe entry");
  assert.ok(existsSync(publicFile(film.mp4)), `missing public${film.mp4}`);
  assert.ok(existsSync(publicFile(film.poster)), `missing public${film.poster}`);
});

test("putarenfe is advertised work", () => {
  assert.ok(
    HOME_PROJECTS.some((project) => project.id === "putarenfe"),
    "putarenfe is not in HOME_PROJECTS",
  );
});

test("the Renfe case page plays the film through ProjectHero", () => {
  assert.match(
    pageSource,
    /projectId="putarenfe"/,
    "the case page does not pass projectId to ProjectHero",
  );
});

test("the Renfe case page carries no concept visual of its own", () => {
  assert.doesNotMatch(pageSource, /RenfeHero/);
  assert.doesNotMatch(pageSource, /visual=/);
  assert.doesNotMatch(pageSource, /Concept visual/);
});
