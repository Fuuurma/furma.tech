import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const slide = readFileSync(
  new URL("../src/components/home/PlasticProjectSlide.tsx", import.meta.url),
  "utf8",
);

function sliceBetween(source: string, from: string, to: string): string {
  const start = source.indexOf(from);
  assert.notEqual(start, -1, `${from} must exist`);
  const end = source.indexOf(to, start + from.length);
  assert.notEqual(end, -1, `${to} must follow ${from}`);
  return source.slice(start, end);
}

const projectActions = () =>
  sliceBetween(slide, "function ProjectActions(", "function ProjectCopy(");
const projectCopy = () =>
  sliceBetween(slide, "function ProjectCopy(", "function EditorialIntro(");
const visualHeavy = () =>
  sliceBetween(slide, "function LayoutVisualHeavy(", "function LayoutStacked(");

test("the live set is exactly tic-tac-toe and gambit-deck", () => {
  const live = HOME_PROJECTS.filter((project) => project.live)
    .map((project) => project.id)
    .sort();
  assert.deepEqual(live, ["gambit-deck", "tic-tac-toe"]);
});

test("the slide branches on project.live and hardcodes no live URL", () => {
  assert.match(slide, /project\.live/);
  for (const project of HOME_PROJECTS) {
    if (project.live) {
      assert.ok(
        !slide.includes(project.live),
        `${project.id}: the slide must read project.live, not repeat "${project.live}"`,
      );
    }
  }
});

test("the live branch opens the product in a new tab", () => {
  const body = projectActions();
  const anchor = body.match(/<a\b[^>]*>[\s\S]*?<\/a>/);
  assert.ok(anchor, "ProjectActions must render an external anchor");
  assert.match(anchor[0], /href=\{project\.live\}/);
  assert.match(anchor[0], /target="_blank"/);
  assert.match(anchor[0], /rel="noreferrer"/);
  assert.match(anchor[0], /Play now/);
});

test("every branch keeps an internal View project link", () => {
  const body = projectActions();
  const links = [...body.matchAll(/<Link\b[^>]*>[\s\S]*?<\/Link>/g)].map(
    (match) => match[0],
  );
  assert.ok(links.length >= 1, "ProjectActions must keep a View project link");
  for (const link of links) {
    assert.match(link, /href=\{project\.href\}/);
    assert.match(link, /View project/);
  }
  const cta = links.filter((link) => link.includes('className="plastic-cta"'));
  assert.ok(
    cta.length >= 1,
    "the non-live branch must keep the plastic-cta View project action",
  );
});

test("ProjectCopy and LayoutVisualHeavy share ProjectActions", () => {
  assert.match(projectCopy(), /<ProjectActions\b/);
  assert.match(visualHeavy(), /<ProjectActions\b/);
});

test("Play now is rendered only inside the live branch", () => {
  const body = projectActions();
  assert.equal(
    (slide.match(/Play now/g) ?? []).length,
    1,
    "Play now must be rendered exactly once",
  );
  const gate = body.search(
    /project\.live\s*\?|if\s*\([^)]*project\.live|project\.live\s*&&/,
  );
  assert.notEqual(gate, -1, "ProjectActions must gate on project.live");
  assert.ok(
    body.indexOf("Play now") > gate,
    "Play now must sit inside the live branch",
  );
});
