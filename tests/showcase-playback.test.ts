import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const filmSource = read("../src/components/ui/project/ProjectFilm.tsx");
const coverSource = read("../src/components/ui/project/ProjectCoverVisual.tsx");
const layoutSource = read("../src/components/ui/ProjectLayout.tsx");
const showcasePage = read("../src/app/showcase/page.tsx");
const FILMED_CASE_PAGES = [
  "../src/app/portfolio/tic-tac-toe-disappear/page.tsx",
  "../src/app/portfolio/qart/page.tsx",
  "../src/app/portfolio/putarenfe/page.tsx",
];

const videoTag = filmSource.match(/<video[\s\S]*?>/)?.[0] ?? "";

test("the film is a poster frame with unconditional native controls", () => {
  assert.ok(videoTag, "no video element found in ProjectFilm");
  assert.match(videoTag, /\bcontrols\b/, "the video must carry native controls");
  assert.doesNotMatch(
    videoTag,
    /\bcontrols=/,
    "controls must be unconditional, not switched by script or preference",
  );
  assert.match(videoTag, /\bposter=\{film\.poster\}/);
  assert.match(videoTag, /\baria-label=\{film\.label\}/);
  assert.match(videoTag, /\baria-describedby=\{describedBy\}/);
  assert.match(videoTag, /\bmuted\b/);
  assert.match(videoTag, /\bplaysInline\b/);
  assert.match(videoTag, /\bpreload="metadata"/);
  assert.doesNotMatch(videoTag, /\bloop\b/, "the film plays once per start");
});

test("the film plays from a local source child", () => {
  assert.match(
    filmSource,
    /<source\s+src=\{film\.mp4\}\s+type="video\/mp4"\s*\/>/,
    "the video must keep its local mp4 source",
  );
});

test("no autoplay attribute or script-driven play path remains", () => {
  assert.doesNotMatch(
    videoTag,
    /\bautoPlay\b|\bautoplay\b/,
    "the video must not carry an autoplay attribute",
  );
  assert.doesNotMatch(filmSource, /\.play\s*\(/, "nothing may call video.play()");
  assert.doesNotMatch(filmSource, /IntersectionObserver/);
  assert.doesNotMatch(
    filmSource,
    /matchMedia|prefers-reduced-motion/,
    "the preference listener that switched control modes is gone",
  );
  assert.doesNotMatch(filmSource, /<button/, "the custom play/pause button is gone");
  assert.doesNotMatch(
    filmSource,
    /useEffect|useRef|useState/,
    "the film needs no client-side playback state",
  );
});

test("the figure keeps its monochrome frame and caption", () => {
  assert.match(filmSource, /<figure[^>]*>/);
  const figcaption = filmSource.match(/<figcaption[\s\S]*?<\/figcaption>/)?.[0] ?? "";
  assert.ok(figcaption, "no figcaption found in ProjectFilm");
  assert.match(figcaption, /\{caption\}/);
  assert.match(figcaption, /\{film\.summary\}/);
});

test("the showcase page renders each film through ProjectFilm", () => {
  assert.match(
    showcasePage,
    /import \{ ProjectFilm \} from "@\/components\/ui\/project\/ProjectFilm"/,
  );
  assert.match(showcasePage, /<ProjectFilm\b/);
  assert.match(showcasePage, /film=\{item\.film\}/);
  assert.match(showcasePage, /summaryId=\{summaryId\}/);
});

test("case pages reach ProjectFilm through ProjectCoverVisual", () => {
  assert.match(coverSource, /getShowcaseFilm\(projectId\)/);
  assert.match(coverSource, /<ProjectFilm film=\{film\}/);
  assert.match(layoutSource, /<ProjectCoverVisual projectId=\{projectId\}/);
  for (const path of FILMED_CASE_PAGES) {
    const page = read(path);
    assert.match(page, /projectId="/, `${path} does not pass a projectId`);
  }
});
