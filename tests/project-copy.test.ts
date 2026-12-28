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
import { PRODUCT_SCREENS } from "../src/lib/product-screens.ts";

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

// FT-CONTENT-03: numeric marketing claims must not stand as bare facts.
// GuideTours and FinanceHub are archived now, so the unmeasured savings
// and cache claims leave the pages entirely — an archive keeps history,
// not promises.

const guidetoursDetail = readFileSync(
  new URL("../src/app/portfolio/guidetours/page.tsx", import.meta.url),
  "utf8",
);
const financehubDetail = readFileSync(
  new URL("../src/app/portfolio/financehub/page.tsx", import.meta.url),
  "utf8",
);

test("GuideTours detail drops the unmeasured hours-savings claim", () => {
  assert.doesNotMatch(guidetoursDetail, /hours per week/i);
  assert.doesNotMatch(guidetoursDetail, /8\+ hours/i);
});

test("FinanceHub detail drops the unmeasured cache hit-rate claim", () => {
  assert.doesNotMatch(financehubDetail, /85-95%/);
  assert.doesNotMatch(financehubDetail, /hit rate/i);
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

// FT-CONTENT-04: concept art is bespoke SVG; the playable betas show real
// captures instead. Every render site labels which it shows, and
// implemented work links inspectable proof where the hub knows a live URL.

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

test("every advertised product shows a real screen, and nothing else does", () => {
  assert.deepEqual(
    Object.keys(PRODUCT_SCREENS).sort(),
    HOME_PROJECTS.map((p) => p.id).sort(),
  );
  for (const screen of Object.values(PRODUCT_SCREENS)) {
    assert.equal(screen.width, 1040);
    assert.equal(screen.height, 680);
    assert.match(screen.src, /^\/showcase\/[a-z0-9-]+-screen\.jpg$/);
    assert.ok(
      screen.alt.length > 40,
      `${screen.src} needs a real text alternative`,
    );
  }
});

test("Detail cover labels the artwork as a concept visual", () => {
  assert.match(coverVisual, /Concept visual/);
  assert.match(coverVisual, /not a (product )?screenshot/i);
});

test("Detail cover resolves a real screen before film or concept art", () => {
  assert.match(coverVisual, /getProductScreen\(projectId\)/);
  assert.match(coverVisual, /Product screen/);
  const screenAt = coverVisual.indexOf("getProductScreen(projectId)");
  const filmAt = coverVisual.indexOf("getShowcaseFilm(projectId)");
  const heroAt = coverVisual.indexOf("ALL_PROJECT_HERO_MAP[projectId]");
  assert.ok(screenAt !== -1 && filmAt !== -1 && heroAt !== -1);
  assert.ok(
    screenAt < filmAt && filmAt < heroAt,
    "the cover must try screen, then film, then hero art",
  );
});

test("Home tour slide labels the artwork as a concept visual", () => {
  assert.match(projectSlide, /Concept visual/);
});

test("Home tour slide resolves a real screen before film or concept art", () => {
  assert.match(projectSlide, /getProductScreen\(projectId\)/);
  assert.match(projectSlide, /Product screen/);
  const screenAt = projectSlide.indexOf("getProductScreen(projectId)");
  const filmAt = projectSlide.indexOf("getShowcaseFilm(projectId)");
  assert.ok(screenAt !== -1 && filmAt !== -1);
  assert.ok(screenAt < filmAt, "the slide must try the screen before the film");
});

test("Home tour slide labels a showcase-film poster as a concept film", () => {
  assert.match(projectSlide, /getShowcaseFilm/);
  assert.match(projectSlide, /film\.poster/);
  assert.match(projectSlide, /Concept film/);
  assert.doesNotMatch(projectSlide, /Product preview/);
});

test("Portfolio list preview labels the artwork as a concept visual", () => {
  assert.match(listItem, /Concept visual/);
});

test("Portfolio list preview resolves a real screen before concept art", () => {
  assert.match(listItem, /getProductScreen\(projectId\)/);
  assert.match(listItem, /Product screen/);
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

test("QArt metadata names the studio, not a shipped generator", () => {
  assert.doesNotMatch(qartDetail, /AI QR Code Generator/);
  assert.match(qartDetail, /QArt — QR Studio/);
});

test("QArt copy frames scannability and brand fit as the bar being built", () => {
  assert.match(qartDetail, /quality bar/i);
});

test("QArt CTA keeps the interest link and asks for a letter", () => {
  assert.match(qartDetail, /primaryHref="\/#contact\?interest=qart"/);
  assert.match(qartDetail, /primaryLabel="Write about QArt"/);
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

const EXPECTED_HOME_DESCRIPTIONS: Record<string, string> = {
  burned:
    "See your whole year with AI in one place. Burned reads the logs of the AI tools on your own computer and turns them into a story, a card and a short reel. Nothing is uploaded.",
  benxer:
    "Which AI model is best for what you do? One index built from published benchmark results, with every source shown, that you can reweigh around what matters to you.",
  triail:
    "Find out which AI gets your questions right. Write a question that matters in your work, test the setups you already use, and grade the answers side by side.",
  qart:
    "QR codes drawn into a picture and scanned in the browser before you download them, so the art never costs you the scan. Links you can change after print are being built.",
  bloxs:
    "A React component library you copy into your project and own, including the parts agent interfaces need: prompts, approvals, traces and review.",
  linkup:
    "Talk to a stranger or a small group by text, voice or video without a public profile. Temporary names, consent before any camera or microphone, and an easy way out.",
  putarenfe:
    "How late Renfe trains really run, measured from official data: delays, cancellations, public money and safety, each figure with its source.",
};

const EXPECTED_V2_NOTES: Record<string, string> = {
  burned:
    "Your year with AI in one place, read from the logs on your own computer. Nothing is uploaded.",
  benxer:
    "AI models ranked from published benchmark results, with an index you can reweigh around your own work.",
  triail:
    "Write the questions you need answered correctly, test the setups you already use, and grade the answers.",
  qart:
    "QR codes drawn into a picture and scanned in the browser before you download them.",
  bloxs:
    "React components you copy into your project and own, including the parts agent interfaces need.",
  linkup:
    "Talk to someone new by text, voice or video, with temporary names and consent before any camera.",
  putarenfe:
    "How late Renfe trains really run, measured from official data, each figure with its source.",
};

for (const [id, expected] of Object.entries(EXPECTED_HOME_DESCRIPTIONS)) {
  test(`home card ${id} description matches its case page`, () => {
    assert.equal(
      HOME_PROJECTS.find((p) => p.id === id)?.description,
      expected,
    );
  });
}

for (const [id, expected] of Object.entries(EXPECTED_V2_NOTES)) {
  test(`v2 index note ${id} matches its case page`, () => {
    assert.equal(V2_PROJECTS.find((p) => p.id === id)?.note, expected);
  });
}

const BANNED_NON_LIVE_COPY = [
  /fully customizable/i,
  /beautiful/i,
  /shipped with its provenance/i,
  /every piece ships/i,
  /whatever you save becomes scheduled work/i,
];

const liveIds = new Set(
  HOME_PROJECTS.filter((p) => p.live).map((p) => p.id),
);

test("non-live home descriptions claim nothing already shipped", () => {
  for (const project of HOME_PROJECTS) {
    if (liveIds.has(project.id)) continue;
    for (const banned of BANNED_NON_LIVE_COPY) {
      assert.doesNotMatch(
        project.description,
        banned,
        `${project.id}: ${banned}`,
      );
    }
  }
});

test("non-live v2 notes claim nothing already shipped", () => {
  for (const project of V2_PROJECTS) {
    if (liveIds.has(project.id)) continue;
    for (const banned of BANNED_NON_LIVE_COPY) {
      assert.doesNotMatch(project.note, banned, `${project.id}: ${banned}`);
    }
  }
});
