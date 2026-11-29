/**
 * Portfolio marketing-accuracy contracts (FT-CONTENT-01).
 *
 * Zero-dependency (node:test). The tic-tac-toe game's real rule — from its
 * own help text — is "3 marks per player; place a 4th and your oldest
 * vanishes". Every marketing surface must state that rule (never the
 * turn-based "vanishes after each turn" misreading), and the In-Dev
 * detail page must not promise Play in its CTA.
 *
 * Run: `node --test tests/project-copy.test.ts`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { V2_PROJECTS } from "../src/lib/v2-projects.ts";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const indexNote = V2_PROJECTS.find((p) => p.id === "tic-tac-toe")?.note ?? "";
const homeDescription =
  HOME_PROJECTS.find((p) => p.id === "tic-tac-toe")?.description ?? "";
const detailPage = readFileSync(
  new URL("../src/app/portfolio/tic-tac-toe-disappear/page.tsx", import.meta.url),
  "utf8",
);

test("index note states the 3-piece rule", () => {
  assert.match(indexNote, /3 pieces?/i);
  assert.doesNotMatch(indexNote, /vanish(es)? after each turn/i);
});

test("home card description states the 3-piece rule", () => {
  assert.match(homeDescription, /3-piece/i);
  assert.doesNotMatch(homeDescription, /vanish after each turn/i);
});

test("Detail hero states the 3-piece rule, not turn-based vanishing", () => {
  assert.doesNotMatch(detailPage, /vanish after a set number of turns/i);
  assert.match(detailPage, /three pieces each/i);
  assert.match(detailPage, /place a fourth and your oldest one vanishes/i);
});

test("detail CTA matches the live beta (the door is the game)", () => {
  // It is playable in public, so the page's action is the game itself — not a
  // mailing list for a product a stranger can already open.
  assert.match(detailPage, /status=\{\{ label: "Beta"/);
  assert.match(detailPage, /const LIVE = liveUrlFor\("tic-tac-toe"\)/);
  assert.match(detailPage, /primaryHref=\{LIVE\}/);
  assert.match(detailPage, /primaryLabel="Play Tic-Tac-Toe Disappear"/);
  assert.doesNotMatch(detailPage, /Get updates/);
});

// FT-CONTENT-02: QArt is stage=building, so index/home/detail must all
// say In Development like the other building projects — never the
// expired "Coming Soon · Q2 2026" promise, and never three different
// stages at once. (The row text said "roadmap", but the hub STATE and
// sibling convention both say building → In Development; roadmap
// would understate a product with landed slices. Deviation annotated.)

const qartIndex = V2_PROJECTS.find((p) => p.id === "qart");
const qartHome = HOME_PROJECTS.find((p) => p.id === "qart");
const qartDetail = readFileSync(
  new URL("../src/app/portfolio/qart/page.tsx", import.meta.url),
  "utf8",
);

test("QArt index badge says in-dev", () => {
  assert.equal(qartIndex?.status, "in-dev");
});

test("QArt home card says In Development", () => {
  assert.equal(qartHome?.status, "In Development");
});

test("QArt detail badge says In Development with no expired date", () => {
  assert.doesNotMatch(qartDetail, /Q2 2026/);
  assert.doesNotMatch(qartDetail, /Coming Soon/);
  assert.match(qartDetail, /label: "In Development", variant: "soon"/);
});

// FT-CONTENT-03: numeric marketing claims must read as labeled
// estimates/targets unless a measurement backs them. Neither claim has
// one: guides-tours has no time-savings study, and FinanceHub is a
// parked gh-only repo — so both stay on the page as qualified claims,
// never bare facts.

const guidetoursDetail = readFileSync(
  new URL("../src/app/portfolio/guidetours/page.tsx", import.meta.url),
  "utf8",
);
const financehubDetail = readFileSync(
  new URL("../src/app/portfolio/financehub/page.tsx", import.meta.url),
  "utf8",
);

test("GuideTours hours claim reads as an estimate", () => {
  assert.doesNotMatch(guidetoursDetail, /save you 8\+ hours per week/);
  assert.match(guidetoursDetail, /estimated 8\+ hours per week/i);
});

test("FinanceHub cache claim reads as a target, not a measured rate", () => {
  assert.doesNotMatch(financehubDetail, /achieving 85-95% hit rate/);
  assert.doesNotMatch(financehubDetail, /with 85-95% hit rate/);
  assert.match(financehubDetail, /target(ing|ed)?[^.]{0,40}85-95% hit rate/i);
});

// The index is one word about what the studio builds, set as the page's title.
// The kind changes at a walk's pace so the panel says one thing at a time
// instead of listing four. The screen carries nothing else — no count line, no
// tour button, no skip link, no contents list — and the kinds are exposed once,
// as the headline's own text.

const plasticHome = readFileSync(
  new URL("../src/components/home/PlasticHome.tsx", import.meta.url),
  "utf8",
);

test("the index states what the studio builds, one kind at a time", () => {
  assert.match(
    plasticHome,
    /STUDIO_TYPES = \["games", "tools", "civic tech"\]/,
    "the kinds the index rotates through must be the kinds the studio shows",
  );
  assert.match(
    plasticHome,
    /sr-only">\{STUDIO_TYPES\.join\(", "\)\}/,
    "the kinds must be readable once, not four times as decoration",
  );
  assert.doesNotMatch(
    plasticHome,
    /products across/,
    "the index carries the rotating word and nothing else",
  );
});

test("the index carries nothing but that sentence", () => {
  assert.doesNotMatch(plasticHome, /Start with \{/);
  assert.doesNotMatch(plasticHome, /skip the tour/i);
  assert.doesNotMatch(plasticHome, /plastic-contents/);
  assert.doesNotMatch(plasticHome, /<p className="plastic-label" data-screen-reserve>\s*Portfolio\s*<\/p>/);
});

// FT-CONTENT-04: every hero is bespoke SVG artwork — no surface shows
// a real product capture. Each render site must label the visual as
// conceptual, and implemented work links inspectable proof where the
// hub knows a live URL (tic-tac-toe's public preview).

const coverVisual = readFileSync(
  new URL("../src/components/ui/project/ProjectCoverVisual.tsx", import.meta.url),
  "utf8",
);
const projectSlide = readFileSync(
  new URL("../src/components/home/PlasticProjectSlide.tsx", import.meta.url),
  "utf8",
);
const listItem = readFileSync(
  new URL("../src/components/portfolio/PortfolioListItem.tsx", import.meta.url),
  "utf8",
);
const tttDetail = readFileSync(
  new URL("../src/app/portfolio/tic-tac-toe-disappear/page.tsx", import.meta.url),
  "utf8",
);

test("Detail cover labels the artwork as a concept visual", () => {
  assert.match(coverVisual, /Concept visual/);
  assert.match(coverVisual, /not a (product )?screenshot/i);
});

test("Home tour slide labels the artwork as a concept visual", () => {
  assert.match(projectSlide, /Concept visual/);
});

test("Portfolio list preview labels the artwork as a concept visual", () => {
  assert.match(listItem, /Concept visual/);
});

test("Tic-tac-toe detail links the live game as inspectable proof", () => {
  assert.match(tttDetail, /liveUrlFor\("tic-tac-toe"\)/);
  assert.match(tttDetail, /href=\{LIVE\}/);
  assert.match(tttDetail, /Play a game/);
});

const putarenfeDetail = readFileSync(
  new URL("../src/app/portfolio/putarenfe/page.tsx", import.meta.url),
  "utf8",
);

test("QArt detail drops launch-page slogans and guarantees", () => {
  for (const banned of [
    /100% scannable/i,
    /we guarantee readability/i,
    /complete creative control/i,
    /stunning/i,
    /commissioned artwork/i,
    /perfect for brands and marketing/i,
    /be first in line/i,
    /request access/i,
  ]) {
    assert.doesNotMatch(qartDetail, banned);
  }
});

test("QArt detail states the not-public state like its in-dev siblings", () => {
  assert.match(qartDetail, /label="State"/);
  assert.match(qartDetail, /title="In development"/);
  assert.match(qartDetail, /not public yet/i);
});

test("QArt copy frames scannability and brand fit as the bar being built", () => {
  assert.match(qartDetail, /quality bar/i);
});

test("QArt CTA keeps the interest link but asks for updates", () => {
  assert.match(qartDetail, /primaryHref="\/#contact\?interest=qart"/);
  assert.match(qartDetail, /primaryLabel="Get updates"/);
});

test("Renfe metadata description carries a real apostrophe, not an entity", () => {
  const metadata = putarenfeDetail.slice(
    putarenfeDetail.indexOf("export const metadata"),
    putarenfeDetail.indexOf(
      "};",
      putarenfeDetail.indexOf("export const metadata"),
    ),
  );
  assert.doesNotMatch(metadata, /&apos;/);
  assert.match(metadata, /operator's own open-data feeds/);
});
