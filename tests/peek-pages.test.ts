import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { getPeekCopy, PEEK_COPY } from "../src/lib/peek-copy.ts";
import {
  PICTURES,
  currentPaintPicture,
  initialPaintLayers,
  paintTilt,
  showPaintPicture,
} from "../src/lib/paint-scene.ts";
import { PRODUCT_SCREENS } from "../src/lib/product-screens.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const shell = read("src/components/peek/PeekPage.tsx");
const styles = read("src/components/peek/peek.css");
const pages = HOME_PROJECTS.map((project) => ({
  project,
  source: read(`src/app${project.href}/page.tsx`),
}));

test("every advertised product has its own peek, palette and scene", () => {
  const scenes = new Set<string>();
  for (const { project, source } of pages) {
    assert.ok(
      source.includes(`projectId="${project.id}"`),
      `${project.id} page must pass its own projectId`,
    );
    assert.match(styles, new RegExp(`\\.peek--${project.id} \\{ --paper:`));
    const scene = source.match(/@\/components\/peek\/scenes\/(\w+)"/)?.[1];
    assert.ok(scene, `${project.id} needs a scene`);
    scenes.add(scene);
  }
  assert.equal(scenes.size, HOME_PROJECTS.length);
});

test("every advertised product has exactly one peek copy entry", () => {
  assert.deepEqual(
    Object.keys(PEEK_COPY).sort(),
    HOME_PROJECTS.map((project) => project.id).sort(),
  );
  for (const { project, source } of pages) {
    assert.doesNotMatch(
      source,
      /\s(?:line|state|openLabel)=/,
      `${project.id} must take its copy from the registry`,
    );
  }
});

test("a peek stays short", () => {
  for (const { project, source } of pages) {
    const copy = getPeekCopy(project.id);
    assert.ok(copy, `${project.id} needs a peek copy entry`);
    assert.ok(
      copy.line.length > 0 && copy.line.length <= 60,
      `${project.id} line`,
    );
    assert.ok(
      copy.state.length > 0 && copy.state.length <= 90,
      `${project.id} state`,
    );
    assert.doesNotMatch(source, /ProjectSection|ProjectFeatures|ProjectCTA/);
  }
});

test("a live product opens; the others only offer a letter", () => {
  assert.match(shell, /project\.live \?/);
  assert.match(shell, /href=\{project\.live\}/);
  assert.match(shell, /rel="noopener noreferrer"/);
  assert.match(shell, /\/#contact\?interest=\$\{project\.id\}/);
});

test("peek shell emits per-product JSON-LD only with a configured origin", () => {
  assert.match(shell, /import\s*\{[^}]*\bsiteOrigin\b[^}]*\}\s*from\s*["']@\/lib\/site-origin["']/);
  assert.match(shell, /import\s*\{[^}]*\bbuildProductJsonLd\b[^}]*\bserializeJsonLd\b[^}]*\}\s*from\s*["']@\/lib\/structured-data["']/);
  assert.match(shell, /const origin = siteOrigin\(\)/);
  assert.match(shell, /serializeJsonLd\(buildProductJsonLd\(project,\s*origin\)\)/);
  assert.match(shell, /type="application\/ld\+json"/);
  assert.match(shell, /origin !== null\s*\?\s*\(/);
  const guard = shell.indexOf("origin !== null");
  const script = shell.indexOf('type="application/ld+json"');
  const container = shell.indexOf('<section id="example"');
  assert.ok(guard !== -1 && script > guard && container > script);
  assert.doesNotMatch(shell, /["']use client["']/);
});

test("old example links still land on the stage", () => {
  assert.match(shell, /<section id="example"/);
});

test("product pages keep the smooth scroll", () => {
  const chrome = read("src/components/LayoutChrome.tsx");
  assert.match(chrome, /useSiteMotion = !isImmersiveHome && !isV2/);
  assert.match(chrome, /<SiteSmoothScroll>/);
});

test("scenes that show invented data say so", () => {
  const scene = (name: string) =>
    read(`src/components/peek/scenes/${name}.tsx`);
  assert.match(scene("MeetScene"), /scripted stranger/i);
  assert.match(scene("RailScene"), /A joke on the real map\. Track data: Adif/);
});

test("every image a scene names exists", () => {
  for (const { id } of PICTURES) {
    assert.ok(existsSync(`public/peek/qart-${id}.webp`));
    assert.ok(existsSync(`public/peek/thumb-${id}.webp`));
  }
  const list = read("src/components/peek/PeekScreen.tsx").match(
    /new Set\(\[([\s\S]*?)\]\)/,
  )?.[1];
  for (const [, id] of (list ?? "").matchAll(/"([^"]+)"/g)) {
    assert.ok(existsSync(`public/peek/${id}-screen.webp`), id);
  }
});

test("the QArt scene's layer stack and pointer tilt are pure lib transitions", () => {
  const scene = read("src/components/peek/scenes/PaintScene.tsx");

  let layers = initialPaintLayers();
  assert.deepEqual(layers, ["fuji"]);

  layers = showPaintPicture(layers, "adeline");
  assert.deepEqual(layers, ["fuji", "adeline"]);
  assert.equal(currentPaintPicture(layers).id, "adeline");

  layers = showPaintPicture(layers, "shower");
  assert.deepEqual(layers, ["fuji", "adeline", "shower"]);

  assert.equal(
    showPaintPicture(layers, "shower"),
    layers,
    "choosing the open painting keeps the same stack",
  );

  layers = showPaintPicture(layers, "fuji");
  assert.deepEqual(
    layers,
    ["adeline", "shower", "fuji"],
    "a buried painting resurfaces on top without duplicating",
  );

  const box = { left: 100, top: 50, width: 200, height: 200 };
  const center = paintTilt(200, 150, box);
  assert.ok(center.x === 0 && center.y === 0, "the middle holds no tilt");
  assert.deepEqual(paintTilt(200, 50, box), { x: 6, y: 0 });
  assert.deepEqual(paintTilt(300, 100, box), { x: 3, y: 6 });
  assert.deepEqual(paintTilt(100, 250, box), { x: -6, y: -6 });

  assert.ok(
    scene.includes('if (still || event.pointerType === "touch") return;'),
    "touch pointers and reduced motion keep the painting still",
  );
  assert.ok(scene.includes("setTilt({ x: 0, y: 0 })"));
});

test("two different fonts never share a generated family name", () => {
  const files = new Map<string, string>();
  for (const { source } of pages) {
    const name = source.match(/const (\w+) = localFont/)?.[1];
    const file = source.match(/fonts\/peek\/([\w-]+)\.woff2/)?.[1];
    if (!name || !file) continue;
    assert.equal(files.get(name) ?? file, file, `${name} names two fonts`);
    files.set(name, file);
  }
});

test("mobile studio chrome keeps contact on one row", () => {
  const chrome = read("src/components/studio/StudioChrome.tsx");
  const css = read("src/app/globals.css");

  assert.match(chrome, /studio-chrome__action--inline/);
  assert.match(chrome, /studio-chrome__slot--default/);

  const mobileStart = css.indexOf("@media (max-width: 768px)");
  assert.ok(mobileStart !== -1, "mobile chrome breakpoint exists");
  const mobile = css.slice(mobileStart);

  assert.match(mobile, /\.studio-chrome__slot--default\s*\{[^}]*display:\s*none/);
  assert.match(mobile, /\.studio-chrome__action--inline\s*\{[^}]*display:\s*inline-flex/);
  assert.match(
    mobile,
    /\.studio-chrome__row:has\(> \.studio-chrome__slot--default\)\s*\{[^}]*grid-template-rows:\s*auto/,
  );
  assert.match(
    mobile,
    /\.studio-chrome__row:has\(> \.studio-chrome__slot--default\)\s*\{[^}]*min-height:\s*var\(--plastic-nav-h/,
  );

  assert.match(chrome, /<PortfolioNavDropdown \/>/);
  assert.doesNotMatch(chrome, /Explore|Index/, "one page needs no mode switch");
});

test("mobile peek stage fits the mobile chrome and oversized scenes shrink", () => {
  const mobileStart = styles.indexOf("@media (max-width: 860px)");
  const mobileEnd = styles.indexOf("@media (max-height:");
  const mobile = styles.slice(mobileStart, mobileEnd);

  assert.match(mobile, /min-height:\s*calc\(100svh\s*-\s*57px\)/);
  assert.match(mobile, /scroll-margin-top:\s*57px/);
  assert.doesNotMatch(mobile, /100svh\s*-\s*94px/);
  assert.doesNotMatch(mobile, /scroll-margin-top:\s*94px/);

  assert.match(styles, /\.peek-stage\s*\{[^}]*min-height:\s*calc\(100svh\s*-\s*57px\)/);

  assert.match(mobile, /\.peek--burned\s+\.burn__words\s*\{[^}]*font-size:/);
  assert.doesNotMatch(mobile, /\.peek--burned\s+\.burn__words\s*\{[^}]*font-size:\s*22vw/);
  assert.match(mobile, /\.peek--benxer\s+\.weigh__row\s*\{[^}]*height:/);
  assert.match(mobile, /\.peek--benxer\s+\.weigh__board\s*\{[^}]*margin-top:/);
  assert.match(mobile, /\.peek--triail\s+\.judge__stamp\s*\{[^}]*bottom:\s*\d+px[^}]*width:\s*44px/);
});

test("peek scenes hold still when the visitor asks for reduced motion", () => {
  const run = read("src/components/peek/use-run.ts");
  assert.match(run, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.ok(
    run.indexOf("prefers-reduced-motion") < run.indexOf("window.setTimeout"),
    "useRun checks the query before scheduling",
  );

  for (const name of [
    "VanishScene",
    "GambitScene",
    "WeighScene",
    "StackScene",
    "PaintScene",
  ]) {
    const scene = read(`src/components/peek/scenes/${name}.tsx`);
    assert.match(
      scene,
      /import \{ useStableReducedMotion \} from "@\/lib\/use-reduced-motion"/,
      `${name} reads the reduced-motion preference`,
    );
    assert.doesNotMatch(
      scene,
      /useRun\([\s\S]*?,\s*true\s*[,)]/,
      `${name} must not pass true to useRun`,
    );
  }
});

test("the Burned scene keeps the burn control usable with reduced motion", () => {
  const scene = read("src/components/peek/scenes/BurnScene.tsx");

  assert.doesNotMatch(
    scene,
    /\{still\s*\?\s*null\s*:\s*\(\s*<button/,
    "reduced motion must keep the burn control rendered",
  );
  assert.match(
    scene,
    /if\s*\(still\)\s*\{[^}]*setBurnt\(WORDS\.map/,
    "reduced motion should burn every word at once",
  );
  assert.match(
    scene,
    /setTimeout\(\(\)\s*=>\s*setBurnt\(\[\]\),\s*RESET\)/,
    "reduced motion should reset after the same cycle",
  );
  assert.doesNotMatch(
    scene,
    /if\s*\(still\)\s*\{[^}]*requestAnimationFrame/,
    "reduced motion must not start the particle loop",
  );
});

test("product screen alts describe the current screens of all nine advertised products", () => {
  const ticTacToe = PRODUCT_SCREENS["tic-tac-toe"];
  assert.equal(ticTacToe.src, "/showcase/tictactoe-screen.jpg");
  assert.equal(ticTacToe.width, 1040);
  assert.equal(ticTacToe.height, 680);
  assert.match(ticTacToe.alt, /start screen/i);
  assert.match(ticTacToe.alt, /Your oldest mark vanishes\./);
  assert.match(ticTacToe.alt, /Get started/);
  assert.match(ticTacToe.alt, /I know how to play/);
  assert.match(ticTacToe.alt, /language switch/i);
  assert.doesNotMatch(ticTacToe.alt, /Mystic Sparrow/);
  assert.doesNotMatch(ticTacToe.alt, /vs Computer/);

  const gambitDeck = PRODUCT_SCREENS["gambit-deck"];
  assert.equal(gambitDeck.src, "/showcase/gambit-deck-screen.jpg");
  assert.equal(gambitDeck.width, 1040);
  assert.equal(gambitDeck.height, 680);
  assert.match(gambitDeck.alt, /Gambit Deck/);
  assert.match(gambitDeck.alt, /fanned cards/);
  assert.match(gambitDeck.alt, /pawn/);
  assert.match(gambitDeck.alt, /Play Online/);
  assert.match(gambitDeck.alt, /Daily deal/);
  assert.match(gambitDeck.alt, /vs AI/);
  assert.match(gambitDeck.alt, /Local 2-Player/);
  assert.match(gambitDeck.alt, /Playing as/);
  assert.doesNotMatch(gambitDeck.alt, /GrumpyMaster/);
  assert.doesNotMatch(gambitDeck.alt, /STRIP/);
  assert.doesNotMatch(gambitDeck.alt, /SKIP/);

  const burned = PRODUCT_SCREENS["burned"];
  assert.equal(burned.src, "/showcase/burned-screen.jpg");
  assert.equal(burned.width, 1040);
  assert.equal(burned.height, 680);
  assert.match(burned.alt, /rotating coloured-block headline/);
  assert.match(burned.alt, /year-with-AI-agents description/);
  assert.match(burned.alt, /Download the scanner/);
  assert.match(burned.alt, /wall of AI-tool logos/);

  const benxer = PRODUCT_SCREENS["benxer"];
  assert.equal(benxer.src, "/showcase/benxer-screen.jpg");
  assert.equal(benxer.width, 1040);
  assert.equal(benxer.height, 680);
  assert.match(benxer.alt, /Benxer rankings/);
  assert.match(benxer.alt, /index score with bars/);
  assert.match(benxer.alt, /score against cost per task/);

  const triail = PRODUCT_SCREENS["triail"];
  assert.equal(triail.src, "/showcase/triail-screen.jpg");
  assert.equal(triail.width, 1040);
  assert.equal(triail.height, 680);
  assert.match(triail.alt, /What do you need AI to get right\?/);
  assert.match(triail.alt, /box for the question/);
  assert.match(triail.alt, /three ready examples/);

  const qart = PRODUCT_SCREENS["qart"];
  assert.equal(qart.src, "/showcase/qart-screen.jpg");
  assert.equal(qart.width, 1040);
  assert.equal(qart.height, 680);
  assert.match(qart.alt, /Hokusai's South Wind, Clear Sky/);
  assert.match(qart.alt, /QR codes people actually want to scan/);
  assert.match(qart.alt, /row of picture choices/);

  const bloxs = PRODUCT_SCREENS["bloxs"];
  assert.equal(bloxs.src, "/showcase/bloxs-screen.jpg");
  assert.equal(bloxs.width, 1040);
  assert.equal(bloxs.height, 680);
  assert.match(bloxs.alt, /React components you can make your own/);
  assert.match(bloxs.alt, /Add your first component/);
  assert.match(bloxs.alt, /grid of component examples/);
  assert.match(bloxs.alt, /theme controls/);

  const linkup = PRODUCT_SCREENS["linkup"];
  assert.equal(linkup.src, "/showcase/linkup-screen.jpg");
  assert.equal(linkup.width, 1040);
  assert.equal(linkup.height, 680);
  assert.match(linkup.alt, /Strangers for a second/);
  assert.match(linkup.alt, /text, voice or video/);
  assert.match(linkup.alt, /topic/);

  const putarenfe = PRODUCT_SCREENS["putarenfe"];
  assert.equal(putarenfe.src, "/showcase/puta-renfe-screen.jpg");
  assert.equal(putarenfe.width, 1040);
  assert.equal(putarenfe.height, 680);
  assert.match(putarenfe.alt, /monthly punctuality figure/);
  assert.match(putarenfe.alt, /Murcia\/Alicante/);
  assert.match(putarenfe.alt, /commuter networks/);
  assert.doesNotMatch(putarenfe.alt, /52,8/);
});

test("no peek carries a second interactive tool section between the stage and the screen", () => {
  assert.doesNotMatch(shell, /example\?:\s*ReactNode/);
  assert.doesNotMatch(shell, /\{example\}/);
  assert.doesNotMatch(shell, /peek-example/);
  assert.doesNotMatch(styles, /\.peek-example\s*\{/);

  for (const { project, source } of pages) {
    assert.doesNotMatch(source, /example=/, `${project.id} must not mount an example slot`);
    assert.doesNotMatch(source, /QArtOwnText/, `${project.id} must not import QArtOwnText`);
  }
  assert.equal(pages.filter(({ source }) => source.includes("afterDoor=")).length, 0);
});

export const RANKINGS_FIXTURE = {
  overall: {
    area: "overall",
    updatedOn: "2027-01-02",
    rows: [
      ["gpt-6-3-astra", "GPT-6.3 Astra", "openai", false, "2026-12-11", 2.67, 736, 85.50622422072357, 23, 0.484383753501401],
      ["gemini-4-neon", "Gemini 4 Neon", "google", false, "2026-11-18", 2.61, 907, 85.37999419720194, 26, 0.5422268907563028],
      ["gemini-4-carbon", "Gemini 4 Carbon", "google", false, "2026-11-10", 2.35, 1120, 82.88858080671032, 22, 0.49516806722689105],
      ["claude-fable-5-2", "Claude Fable 5.2", "anthropic", false, "2026-11-09", 7.14, 1120, 80.65387579400505, 24, 0.5530112044817931],
      ["claude-opus-5-6", "Claude Opus 5.6", "anthropic", false, "2026-12-21", 2.22, 709, 77.94128140276923, 19, 0.41092436974789953],
      ["gpt-6-astra", "GPT-6 Astra", "openai", false, "2026-09-04", 3.63, 787, 76.96439289781617, 34, 0.7401960784313727],
      ["gemini-4-argon", "Gemini 4 Argon", "google", false, "2026-10-13", 2.52, 822, 76.72497391360936, 33, 0.7135154061624651],
      ["claude-opus-5-5", "Claude Opus 5.5", "anthropic", false, "2026-09-22", 3.37, 1280, 76.06779284554483, 37, 0.7625350140056024],
      ["gpt-6-2-astra", "GPT-6.2 Astra", "openai", false, "2026-11-17", 1.96, 765, 76.00530424972278, 24, 0.4983893557422972],
      ["gemini-4-hydrogen", "Gemini 4 Hydrogen", "google", false, "2026-11-12", 1.45, 653, 75.6821274641035, 20, 0.5039915966386559],
      ["gemini-4-helium", "Gemini 4 Helium", "google", false, "2026-12-18", 0.734, 416, 73.60430548507574, 15, 0.3317226890756306],
      ["claude-sonnet-5-6", "Claude Sonnet 5.6", "anthropic", false, "2026-12-21", 1.17, 533, 72.68084269067528, 17, 0.38886554621848773],
      ["gpt-6-2-sol", "GPT-6.2 Sol", "openai", false, "2026-11-17", 0.524, 626, 72.2775230749341, 25, 0.5170168067226895],
      ["muse-wonder-full", "Muse Wonder Full", "meta", false, null, 2.18, 1310, 71.56408075338261, 15, 0.30504201680672294],
      ["claude-sonnet-5-5", "Claude Sonnet 5.5", "anthropic", false, "2026-09-28", 3.06, 1460, 71.30638892202346, 30, 0.6742997198879556],
      ["claude-fable-5-1", "Claude Fable 5.1", "anthropic", false, "2026-09-01", 5.16, 960, 70.64830178463411, 35, 0.756652661064426],
      ["gpt-6-1-sol", "GPT-6.1 Sol", "openai", false, "2026-09-29", 0.582, 730, 68.80168937948515, 34, 0.649089635854342],
      ["claude-opus-5", "Claude Opus 5", "anthropic", false, "2026-07-24", 3.69, 899, 68.52785760769049, 35, 0.7640056022408965],
      ["muse-wonder-1", "Muse Wonder 1", "meta", false, "2026-10-12", 1.9, 685, 65.54866942423648, 25, 0.5796918767507007],
      ["gpt-6-sol", "GPT-6 Sol", "openai", false, "2026-09-22", 0.967, 556, 65.50354848667192, 28, 0.5895658263305326],
      ["gpt-5-6-sol", "GPT-5.6 Sol", "openai", false, "2026-07-09", 2.56, 728, 62.874285442783325, 35, 0.7829131652661065],
      ["claude-fable-5", "Claude Fable 5", "anthropic", false, "2026-06-07", 5.8, 861, 62.71727244495189, 27, 0.5547619047619051],
    ],
  },
  coding: {
    area: "coding",
    updatedOn: "2027-01-02",
    rows: [
      ["claude-fable-5-2", "Claude Fable 5.2", "anthropic", false, "2026-11-09", 21.5, 4620, 77.50529829177881, 5, 0.7142857142857143],
      ["gpt-6-3-astra", "GPT-6.3 Astra", "openai", false, "2026-12-11", 5.88, 1900, 75.93776336905111, 5, 0.7142857142857143],
      ["claude-opus-5-6", "Claude Opus 5.6", "anthropic", false, "2026-12-21", 3.87, null, 73.84120369913359, 3, 0.4285714285714285],
      ["claude-opus-5-5", "Claude Opus 5.5", "anthropic", false, "2026-09-22", 15.8, 4390, 73.38167911545608, 6, 0.8571428571428571],
      ["gpt-6-2-astra", "GPT-6.2 Astra", "openai", false, "2026-11-17", 7.78, null, 72.67388622390038, 4, 0.5714285714285714],
      ["gemini-4-neon", "Gemini 4 Neon", "google", false, "2026-11-18", 7.99, 3080, 72.1798266640262, 5, 0.7142857142857143],
      ["claude-sonnet-5-6", "Claude Sonnet 5.6", "anthropic", false, "2026-12-21", 2.63, null, 71.58244525620472, 3, 0.4285714285714285],
    ],
  },
  agents: {
    area: "agents",
    updatedOn: "2027-01-02",
    rows: [
      ["gemini-4-neon", "Gemini 4 Neon", "google", false, "2026-11-18", null, null, 87.85340425994379, 2, 0.5],
      ["gemini-4-carbon", "Gemini 4 Carbon", "google", false, "2026-11-10", 3.3, 2440, 84.89339055714436, 3, 0.75],
      ["gemini-4-hydrogen", "Gemini 4 Hydrogen", "google", false, "2026-11-12", 1.98, 2590, 80.12832659456794, 3, 0.75],
      ["gpt-6-2-astra", "GPT-6.2 Astra", "openai", false, "2026-11-17", 1.68, 454, 79.6745439660838, 2, 0.5],
      ["gpt-6-astra", "GPT-6 Astra", "openai", false, "2026-09-04", 4.17, 1250, 77.61016426123476, 3, 0.75],
      ["gemini-4-argon", "Gemini 4 Argon", "google", false, "2026-10-13", 2.97, 1360, 77.29718383222848, 3, 0.75],
      ["gpt-6-3-astra", "GPT-6.3 Astra", "openai", false, "2026-12-11", null, 508, 76.03133919171212, 1, 0.25],
    ],
  },
};

export const EXPECTED_BOARDS = {
  capturedOn: "2 January 2027",
  boards: [
    {
      id: "overall",
      label: "Overall",
      measure: "Benxer Index, out of 100",
      rows: [
        ["GPT-6.3 Astra", "openai", "85.5", 85.51],
        ["Gemini 4 Neon", "google", "85.4", 85.38],
        ["Gemini 4 Carbon", "google", "82.9", 82.89],
        ["Claude Fable 5.2", "anthropic", "80.7", 80.65],
        ["Claude Opus 5.6", "anthropic", "77.9", 77.94],
        ["GPT-6 Astra", "openai", "77.0", 76.96],
      ],
    },
    {
      id: "coding",
      label: "Coding",
      measure: "Coding score, out of 100",
      rows: [
        ["Claude Fable 5.2", "anthropic", "77.5", 77.51],
        ["GPT-6.3 Astra", "openai", "75.9", 75.94],
        ["Claude Opus 5.6", "anthropic", "73.8", 73.84],
        ["Claude Opus 5.5", "anthropic", "73.4", 73.38],
        ["GPT-6.2 Astra", "openai", "72.7", 72.67],
        ["Gemini 4 Neon", "google", "72.2", 72.18],
      ],
    },
    {
      id: "agents",
      label: "Agents",
      measure: "Agents score, out of 100",
      rows: [
        ["Gemini 4 Neon", "google", "87.9", 87.85],
        ["Gemini 4 Carbon", "google", "84.9", 84.89],
        ["Gemini 4 Hydrogen", "google", "80.1", 80.13],
        ["GPT-6.2 Astra", "openai", "79.7", 79.67],
        ["GPT-6 Astra", "openai", "77.6", 77.61],
        ["Gemini 4 Argon", "google", "77.3", 77.3],
      ],
    },
    {
      id: "cost",
      label: "Low cost",
      measure: "Cost per task, shorter is better",
      rows: [
        ["GPT-6.2 Sol", "openai", "$0.52", 7.34],
        ["GPT-6.1 Sol", "openai", "$0.58", 8.15],
        ["Gemini 4 Helium", "google", "$0.73", 10.28],
        ["GPT-6 Sol", "openai", "$0.97", 13.54],
        ["Claude Sonnet 5.6", "anthropic", "$1.17", 16.39],
        ["Gemini 4 Hydrogen", "google", "$1.45", 20.31],
      ],
    },
    {
      id: "time",
      label: "Speed",
      measure: "Time per task, shorter is better",
      rows: [
        ["Gemini 4 Helium", "google", "7 min", 28.49],
        ["Claude Sonnet 5.6", "anthropic", "9 min", 36.51],
        ["GPT-6 Sol", "openai", "9 min", 38.08],
        ["GPT-6.2 Sol", "openai", "10 min", 42.88],
        ["Gemini 4 Hydrogen", "google", "11 min", 44.73],
        ["Claude Opus 5.6", "anthropic", "12 min", 48.56],
      ],
    },
  ],
};

export const EXPECTED_BOARDS_FILE = `export type Lab = "openai" | "google" | "anthropic";
export type BoardRow = readonly [model: string, lab: Lab, value: string, bar: number];

export const CAPTURED_ON = "2 January 2027";

export const BOARDS: readonly {
  id: string;
  label: string;
  measure: string;
  rows: readonly BoardRow[];
}[] = [
  {
    id: "overall",
    label: "Overall",
    measure: "Benxer Index, out of 100",
    rows: [
      ["GPT-6.3 Astra", "openai", "85.5", 85.51],
      ["Gemini 4 Neon", "google", "85.4", 85.38],
      ["Gemini 4 Carbon", "google", "82.9", 82.89],
      ["Claude Fable 5.2", "anthropic", "80.7", 80.65],
      ["Claude Opus 5.6", "anthropic", "77.9", 77.94],
      ["GPT-6 Astra", "openai", "77.0", 76.96],
    ],
  },
  {
    id: "coding",
    label: "Coding",
    measure: "Coding score, out of 100",
    rows: [
      ["Claude Fable 5.2", "anthropic", "77.5", 77.51],
      ["GPT-6.3 Astra", "openai", "75.9", 75.94],
      ["Claude Opus 5.6", "anthropic", "73.8", 73.84],
      ["Claude Opus 5.5", "anthropic", "73.4", 73.38],
      ["GPT-6.2 Astra", "openai", "72.7", 72.67],
      ["Gemini 4 Neon", "google", "72.2", 72.18],
    ],
  },
  {
    id: "agents",
    label: "Agents",
    measure: "Agents score, out of 100",
    rows: [
      ["Gemini 4 Neon", "google", "87.9", 87.85],
      ["Gemini 4 Carbon", "google", "84.9", 84.89],
      ["Gemini 4 Hydrogen", "google", "80.1", 80.13],
      ["GPT-6.2 Astra", "openai", "79.7", 79.67],
      ["GPT-6 Astra", "openai", "77.6", 77.61],
      ["Gemini 4 Argon", "google", "77.3", 77.3],
    ],
  },
  {
    id: "cost",
    label: "Low cost",
    measure: "Cost per task, shorter is better",
    rows: [
      ["GPT-6.2 Sol", "openai", "$0.52", 7.34],
      ["GPT-6.1 Sol", "openai", "$0.58", 8.15],
      ["Gemini 4 Helium", "google", "$0.73", 10.28],
      ["GPT-6 Sol", "openai", "$0.97", 13.54],
      ["Claude Sonnet 5.6", "anthropic", "$1.17", 16.39],
      ["Gemini 4 Hydrogen", "google", "$1.45", 20.31],
    ],
  },
  {
    id: "time",
    label: "Speed",
    measure: "Time per task, shorter is better",
    rows: [
      ["Gemini 4 Helium", "google", "7 min", 28.49],
      ["Claude Sonnet 5.6", "anthropic", "9 min", 36.51],
      ["GPT-6 Sol", "openai", "9 min", 38.08],
      ["GPT-6.2 Sol", "openai", "10 min", 42.88],
      ["Gemini 4 Hydrogen", "google", "11 min", 44.73],
      ["Claude Opus 5.6", "anthropic", "12 min", 48.56],
    ],
  },
];
`;

