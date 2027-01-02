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

const NEW_TAB_NOTE = "(opens in a new tab)";

const LIVE_DOOR_FILES = [
  "src/components/home/PlasticProjectSlide.tsx",
  "src/components/ui/project/ProjectLive.tsx",
  "src/components/home/PlasticHome.tsx",
  "src/components/studio/StudioWaterFooter.tsx",
  "src/components/peek/PeekPage.tsx",
];

function blankDoorAnchors(source: string): string[] {
  return [...source.matchAll(/<a\b[\s\S]*?<\/a>/g)]
    .map((match) => match[0])
    .filter((anchor) => anchor.includes('target="_blank"'));
}

const OPEN_TAG = /<a\b(?:[^>"']|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*>/;

function announcesNewTab(anchor: string): boolean {
  const openTag = anchor.match(OPEN_TAG)?.[0] ?? "";
  const label = openTag.match(
    /aria-label=(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|'[^']*')/,
  );
  if (label?.[1]?.includes(NEW_TAB_NOTE)) return true;
  return (
    /<span\b[^>]*className="[^"]*(?:sr-only|visually-hidden)[^"]*"[^>]*>[^<]*\(opens in a new tab\)/.test(
      anchor,
    )
  );
}

test("the live set is exactly tic-tac-toe, gambit-deck, qart and putarenfe", () => {
  const live = HOME_PROJECTS.filter((project) => project.live)
    .map((project) => project.id)
    .sort();
  assert.deepEqual(live, [
    "gambit-deck",
    "putarenfe",
    "qart",
    "tic-tac-toe",
  ]);
});

test("every live door says Beta and every letter-only door does not", () => {
  for (const project of HOME_PROJECTS) {
    if (project.live) {
      assert.equal(
        project.status,
        "Beta",
        `${project.id} opens today, so its status must say Beta`,
      );
    } else {
      assert.notEqual(
        project.status,
        "Beta",
        `${project.id} opens a letter, not a link, so it must not say Beta`,
      );
    }
  }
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
  assert.match(anchor[0], /rel="noopener noreferrer"/);
  assert.match(anchor[0], /Open it/);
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

test("Open it is rendered only inside the live branch", () => {
  const body = projectActions();
  assert.equal(
    (slide.match(/Open it/g) ?? []).length,
    1,
    "Open it must be rendered exactly once",
  );
  const gate = body.search(
    /project\.live\s*\?|if\s*\([^)]*project\.live|project\.live\s*&&/,
  );
  assert.notEqual(gate, -1, "ProjectActions must gate on project.live");
  assert.ok(
    body.indexOf("Open it") > gate,
    "Open it must sit inside the live branch",
  );
});

test("every target=_blank door on the tour announces that it opens a new tab", () => {
  for (const path of LIVE_DOOR_FILES) {
    const source = readFileSync(
      new URL(`../${path}`, import.meta.url),
      "utf8",
    );
    const doors = blankDoorAnchors(source);
    assert.ok(
      doors.length > 0,
      `${path} must keep at least one target="_blank" door`,
    );
    for (const door of doors) {
      assert.ok(
        announcesNewTab(door),
        `${path}: target="_blank" door needs an accessible name containing "${NEW_TAB_NOTE}": ${door.slice(0, 160)}`,
      );
    }
  }
});
