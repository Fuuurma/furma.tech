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

  const compact = css.match(
    /@media \(max-width: (\d+)px\)\s*\{(?:(?!@media)[\s\S])*?plastic-reel__portfolio > span:first-child[\s\S]*?display:\s*none/,
  );
  assert.ok(compact, "phone compaction keeps only the menu arrow");
  assert.ok(
    Number(compact[1]) >= 488,
    "compaction covers the 488px the uncompacted row needs",
  );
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
