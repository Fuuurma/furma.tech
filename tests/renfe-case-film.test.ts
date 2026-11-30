/**
 * Renfe's case page plays the recorded motion film — the same one /showcase
 * plays — instead of a static concept mock. The cover stays honestly
 * labelled: the film caption, not a product screenshot's claim.
 *
 * Run: `node --test tests/renfe-case-film.test.ts`
 */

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

test("Renfe's film is registered under the putarenfe project id", () => {
  const film = SHOWCASE_FILMS.putarenfe;
  assert.ok(film, "no showcase film for putarenfe");
  assert.equal(film.mp4, "/showcase/puta-renfe.mp4");
  assert.equal(film.poster, "/showcase/puta-renfe.jpg");
});

test("Renfe's film ships an mp4 and a poster", () => {
  const film = SHOWCASE_FILMS.putarenfe;
  assert.ok(film, "no showcase film for putarenfe");
  assert.ok(existsSync(publicFile(film.mp4)), `missing public${film.mp4}`);
  assert.ok(existsSync(publicFile(film.poster)), `missing public${film.poster}`);
});

test("putarenfe is advertised work", () => {
  assert.ok(
    HOME_PROJECTS.some((project) => project.id === "putarenfe"),
    "putarenfe is not in HOME_PROJECTS",
  );
});

test("the Renfe case page asks the hero for the putarenfe cover", () => {
  assert.match(
    pageSource,
    /<ProjectHero\b[^>]*projectId="putarenfe"/,
    "ProjectHero does not receive projectId=\"putarenfe\"",
  );
});

test("the Renfe case page carries no manual concept figure", () => {
  assert.doesNotMatch(
    pageSource,
    /import\s*\{[^}]*\bRenfeHero\b/,
    "the page still imports RenfeHero",
  );
  assert.doesNotMatch(pageSource, /<RenfeHero\b/, "the page still renders RenfeHero");
  assert.doesNotMatch(
    pageSource,
    /\bvisual=\{/,
    "the page still passes a manual visual figure",
  );
  assert.ok(
    !pageSource.includes("Concept visual — illustrative mock"),
    "the page still carries the concept-mock caption",
  );
});
