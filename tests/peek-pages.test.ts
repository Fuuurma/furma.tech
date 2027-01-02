import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import jsQR from "jsqr";
import sharp from "sharp";
import { BOARDS } from "../src/components/peek/benxer-boards.ts";
import { parseAnalyticsEventBody } from "../src/lib/analytics-events.ts";
import { GAMBIT_PEEK_CARDS } from "../src/lib/gambit-peek-cards.ts";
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
import {
  COPY_STATUS_RESET_MS,
  beginCopyAttempt,
  expireCopyStatus,
  initialCopyState,
  resolveCopyFailure,
  resolveCopySuccess,
  resolvePeekShareUrl,
} from "../src/lib/peek-link.ts";
import {
  boardsFromPages,
  formatCapturedOn,
  refresh,
} from "../scripts/refresh-benxer-boards.mjs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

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

test("QArt's painted codes scan at their scene and phone sizes", async () => {
  for (const { id: name } of PICTURES) {
    const bytes = readFileSync(
      new URL(`../public/peek/qart-${name}.webp`, import.meta.url),
    );
    const metadata = await sharp(bytes).metadata();
    assert.equal(metadata.width, 720, `${name} width`);
    assert.equal(metadata.height, 720, `${name} height`);
    for (const size of [720, 240]) {
      const { data, info } = await sharp(bytes)
        .resize(size, size)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height);
      assert.equal(
        decoded?.data,
        "https://github.com/Fuuurma",
        `${name} does not scan at ${size}px`,
      );
    }
  }
});

test("the QArt scene opens on a credited painted working code", () => {
  const scene = read("src/components/peek/scenes/PaintScene.tsx");

  assert.deepEqual(PICTURES, [
    { id: "fuji", title: "South Wind, Clear Sky", artist: "Hokusai" },
    {
      id: "shower",
      title: "Sudden Shower over Shin-Ōhashi Bridge",
      artist: "Hiroshige",
    },
    { id: "adeline", title: "Adeline Ravoux", artist: "Van Gogh" },
  ]);

  const opening = currentPaintPicture(initialPaintLayers());
  assert.equal(opening.id, "fuji");
  assert.equal(
    PICTURES.filter((picture) => picture.id === opening.id).length,
    1,
    "one choice is pressed when the scene opens",
  );

  assert.ok(
    scene.includes('from "@/lib/paint-scene"'),
    "the scene takes its pictures and transitions from the lib",
  );
  assert.ok(
    scene.includes(
      "aria-label={`Working QR code drawn into ${current.title} by ${current.artist}. It opens github.com/Fuuurma.`}",
    ),
    "the code announces the open painting and where it leads",
  );
  assert.ok(
    scene.includes("aria-label={`${picture.title}, ${picture.artist}`}"),
    "each choice is labelled with its credit",
  );
  assert.ok(scene.includes("aria-pressed={current.id === picture.id}"));
  assert.ok(scene.includes("PICTURES.map((picture)"));
  assert.ok(scene.includes("src={`/peek/qart-${id}.webp`}"));
  assert.ok(scene.includes("src={`/peek/thumb-${picture.id}.webp`}"));
  assert.ok(scene.includes('clipPath: "circle(75% at 50% 50%)"'));
  assert.doesNotMatch(scene, /qart-plain/);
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

test("the QArt peek lets a phone take the painting it cannot scan", () => {
  const scene = read("src/components/peek/scenes/PaintScene.tsx");

  assert.equal(
    currentPaintPicture(initialPaintLayers()).id,
    "fuji",
    "the take block opens on the first painting",
  );
  const save = scene.match(/<a[^>]*className="paint__save"[^>]*>/)?.[0] ?? "";
  assert.ok(save, "the take block carries a save link");
  assert.ok(
    save.includes("href={`/peek/qart-${current.id}.webp`}"),
    "the download follows the chosen painting",
  );
  assert.match(save, /\bdownload\b/);
  assert.ok(scene.includes("Save painting"));

  assert.ok(scene.includes("Point your phone at it. It works."));
  assert.ok(
    scene.includes("This phone cannot scan its own screen"),
    "the phone instruction names the real limit",
  );
  assert.match(scene, /or open the\s+studio/);

  const mobileStart = styles.indexOf("@media (max-width: 860px)");
  const mobileEnd = styles.indexOf("@media (max-height:");
  const mobile = styles.slice(mobileStart, mobileEnd);
  assert.match(mobile, /\.paint__scan\s*\{[^}]*display:\s*none/);
  assert.match(mobile, /\.paint__take\s*\{[^}]*display:\s*flex/);

  const base = styles.slice(0, mobileStart);
  assert.match(base, /\.paint__take\s*\{[^}]*display:\s*none/);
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

test("Benxer ranks real models, dated, in order, from a zero baseline", () => {
  const scene = read("src/components/peek/scenes/WeighScene.tsx");
  assert.match(scene, /Published results in Benxer, \{CAPTURED_ON\}/);
  for (const { id, rows } of BOARDS) {
    const lowWins = id === "cost" || id === "time";
    rows.forEach(([model, lab, value, bar], index) => {
      assert.ok(existsSync(`public/peek/labs/${lab}.svg`));
      if (!lowWins) assert.equal(Number(value), Math.round(bar * 10) / 10 || bar, model);
      if (index === 0) return;
      const before = rows[index - 1][3];
      assert.ok(lowWins ? before <= bar : before >= bar, `${id}: ${model}`);
    });
  }
  assert.equal(new Set(BOARDS.map(({ rows }) => rows[0][0])).size, BOARDS.length);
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

test("bloxs stack parts stay clear of the title and readable when apart on a phone", () => {
  const mobileStart = styles.indexOf("@media (max-width: 860px)");
  const mobileEnd = styles.indexOf("@media (prefers-reduced-motion");
  const mobile = styles.slice(mobileStart, mobileEnd);

  const apart = mobile.match(/\.stack__space--apart\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.ok(apart, "phone apart rule exists");
  const tilt = apart.match(/rotateX\(([-\d.]+)deg\)/);
  assert.ok(tilt && Number(tilt[1]) <= 30, "phone apart tilt stays gentle so part text keeps its height");
  assert.doesNotMatch(apart, /scale\(/, "phone apart does not shrink the parts");
  assert.doesNotMatch(apart, /rotateZ\(/, "phone apart keeps no in-plane twist");
  const rowGap = apart.match(/row-gap:\s*(\d+)px/);
  assert.ok(rowGap && Number(rowGap[1]) >= 24, "apart parts separate so file labels sit in the gaps");
  const padTop = apart.match(/padding-top:\s*(\d+)px/);
  assert.ok(padTop && Number(padTop[1]) >= 20, "apart space reserves room for the first file label");
  assert.match(mobile, /\.stack__space\s*\{[^}]*row-gap/, "the apart separation animates with the transform");

  const part = mobile.match(/\.stack__space--apart\s+\.stack__part\s*\{([^}]+)\}/)?.[1] ?? "";
  const depth = part.match(/--depth\)\s*\*\s*([-\d.]+)px/);
  assert.ok(depth && Number(depth[1]) <= 16, "phone apart depth stays compact");

  const file = mobile.match(/\.stack__file\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(file, /pointer-events:\s*none/, "the decorative file label never intercepts taps");
  assert.doesNotMatch(file, /(?:^|;)\s*(?:top|bottom)\s*:\s*\d+px/, "the file label stays above its part, clear of part content");

  const base = styles.slice(0, styles.indexOf("@media"));
  assert.match(base, /\.stack__space--apart\s*\{[^}]*rotateX\(54deg\)[^}]*rotateZ\(-34deg\)[^}]*scale\(0\.86\)/, "desktop apart transform is unchanged");
  assert.match(base, /\.stack__space--apart\s+\.stack__part\s*\{[^}]*\* 74px/, "desktop apart depth is unchanged");
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?transition: none !important/, "reduced motion still collapses every transition");
});

test("bloxs stack stays compact on phone widths so the door fits the first screen", () => {
  const mobileStart = styles.indexOf("@media (max-width: 860px)");
  const mobileEnd = styles.indexOf("@media (max-height:");
  const mobile = styles.slice(mobileStart, mobileEnd);

  assert.match(mobile, /\.peek--bloxs\s+\.stack\s*\{[^}]*gap:\s*14px/);
  assert.match(mobile, /\.peek--bloxs\s+\.stack__part\s*\{[^}]*padding:\s*8px 14px/);
  assert.match(mobile, /\.peek--bloxs\s+\.stack__part\s*\{[^}]*font-size:\s*15px/);
  assert.match(mobile, /\.peek--bloxs\s+\.stack__trace\s*\{[^}]*gap:\s*4px/);
  assert.match(mobile, /\.peek--bloxs\s+\.stack__diff\s*\{[^}]*font-size:\s*13px/);
  assert.match(mobile, /\.peek--bloxs\s+\.stack__diff span\s*\{[^}]*padding:\s*2px 6px/);

  const base = styles.slice(0, mobileStart);
  assert.match(base, /\.stack\s*\{[^}]*gap:\s*28px/, "desktop stack gap is unchanged");
  assert.match(base, /\.stack__part\s*\{[^}]*padding:\s*24px 26px/, "desktop part padding is unchanged");
});

test("compact-height peek stage shrinks the oversized scenes on both layouts", () => {
  const bare = /@media \(max-height: \d+px\) \{/;
  assert.match(
    styles,
    bare,
    "compact-height rules must not be gated to one layout width",
  );
  const shortStart = styles.indexOf("@media (max-height:");
  const shortEnd = styles.indexOf("@media (prefers-reduced-motion");
  const short = styles.slice(shortStart, shortEnd);
  assert.ok(shortStart !== -1 && shortEnd > shortStart);

  assert.match(short, /\.peek-stage\s*\{[^}]*row-gap:/);
  assert.match(short, /\.peek-stage\s*\{[^}]*padding-block:/);
  assert.match(short, /\.peek-state\s*\{[^}]*margin-top:/);

  for (const rule of [
    /\.peek--tic-tac-toe\s+\.vanish\s*\{[^}]*svh/,
    /\.peek--gambit-deck\s+\.gambit__board\s*\{[^}]*px/,
    /\.peek--gambit-deck\s+\.gambit__card\s*\{[^}]*svh/,
    /\.peek--benxer\s+\.weigh__row\s*\{[^}]*height:/,
    /\.peek--benxer\s+\.weigh__need\s*\{[^}]*font-size:/,
    /\.peek--triail\s+\.judge__answer\s*\{[^}]*min-height:/,
    /\.peek--triail\s+\.judge__reply\s*\{[^}]*svh/,
    /\.peek--triail\s+\.judge__stamp\s*\{[^}]*bottom:\s*\d+px[^}]*width:\s*44px/,
    /\.peek--qart\s+\.paint__code\s*\{[^}]*svh/,
    /\.peek--bloxs\s+\.stack__part\s*\{[^}]*padding:/,
    /\.peek--linkup\s+\.meet__talk\s*\{[^}]*padding:/,
    /\.peek--putarenfe\s+\.rail__map\s*\{[^}]*svh/,
  ]) {
    assert.match(short, rule);
  }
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

test("peek game scenes count a visitor's finished game and played card once", () => {
  const vanish = read("src/components/peek/scenes/VanishScene.tsx");
  const gambit = read("src/components/peek/scenes/GambitScene.tsx");

  assert.match(vanish, /from "@\/lib\/track-event"/);
  assert.match(
    vanish,
    /trackEvent\("vanishing_game_finish",\s*\{\s*product:\s*"tic-tac-toe",\s*outcome:\s*state\.outcome,?\s*\}\)/,
  );
  assert.equal(
    vanish.match(/vanishing_game_finish/g)?.length,
    1,
    "the finish event fires from a single guarded call site",
  );
  assert.match(vanish, /finishedRef\.current = true/);
  assert.match(vanish, /visitorRef\.current = true/);
  const again = vanish.slice(vanish.indexOf("peek-quiet"));
  assert.match(
    again,
    /onClick=\{\(\) => \{[\s\S]*?finishedRef\.current = false[\s\S]*?setState\(createVanishingGame\(\)\)/,
    "Again re-arms the finish event for the next game",
  );

  assert.match(gambit, /from "@\/lib\/track-event"/);
  assert.equal(
    gambit.match(/gambit_own_position_move/g)?.length,
    1,
    "the move event fires from a single call site",
  );
  const playFn = gambit.slice(
    gambit.indexOf("const play ="),
    gambit.indexOf("const stop = useRun("),
  );
  assert.doesNotMatch(
    playFn,
    /trackEvent/,
    "the shared play path must stay silent so the autoplay demo counts nothing",
  );
  const click = gambit.slice(gambit.indexOf("onClick="));
  assert.match(
    click,
    /trackEvent\("gambit_own_position_move", \{ card: card\.id \}\)/,
  );
});

test("peek gambit card ids are accepted by the analytics event domain", () => {
  assert.ok(GAMBIT_PEEK_CARDS.length > 0, "the lib declares peek card ids");
  for (const card of GAMBIT_PEEK_CARDS) {
    assert.deepEqual(
      parseAnalyticsEventBody(
        JSON.stringify({ name: "gambit_own_position_move", data: { card: card.id } }),
      ),
      { ok: true, event: { name: "gambit_own_position_move", data: { card: card.id } } },
      `peek card ${card.id} must be accepted by /api/events`,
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

test("peek share link renders a server fallback field and hydrates the copy button", () => {
  assert.match(
    shell,
    /import\s*\{\s*headers\s*\}\s*from\s*["']next\/headers["']/,
  );
  assert.match(shell, /resolvePeekShareUrl/);
  assert.match(
    shell,
    /resolvePeekShareUrl\(\s*project\.href\s*,\s*process\.env\.NEXT_PUBLIC_SITE_ORIGIN\s*,\s*host\s*,?\s*\)/,
  );
  assert.match(shell, /await headers\(\)/);
  assert.match(shell, /get\(\s*["']host["']\s*\)/);
  assert.doesNotMatch(shell, /x-forwarded-host/);

  const copy = read("src/components/peek/PeekCopyLink.tsx");
  const buttonIndex = copy.indexOf("Copy link");
  const fieldIndex = copy.indexOf('"peek-copy__field"');
  const mountedIndex = copy.indexOf("mounted ?");
  assert.ok(buttonIndex !== -1, "copy button present");
  assert.ok(fieldIndex !== -1, "copy field present");
  assert.ok(mountedIndex !== -1 && mountedIndex < buttonIndex, "button is gated behind mount");
  const gateEnd = copy.indexOf(") : null}", mountedIndex);
  assert.ok(gateEnd > mountedIndex, "mounted gate closes");
  assert.doesNotMatch(
    copy.slice(mountedIndex, gateEnd),
    /<input/,
    "the address field is not gated behind mount",
  );
  assert.match(copy, /value=\{shareUrl\}/);
  assert.doesNotMatch(copy, /manualLink/);

  const rowStart = copy.indexOf('className="peek-copy__row"');
  const rowEnd = copy.indexOf("</div>", rowStart);
  const row = copy.slice(rowStart, rowEnd);
  assert.match(row, /mounted \?/);
  assert.match(row, /Copy link/);
  assert.match(row, /role="status"/);
});

test("the share address stays hidden until a copy fails, then appears selected", () => {
  const copy = read("src/components/peek/PeekCopyLink.tsx");

  assert.match(
    copy,
    /copy\.status === "copied"[\s\S]*?copy\.status === "manual"[\s\S]*?Copy failed\. Select the link below\./,
  );
  assert.match(copy, /mounted && copy\.status !== "manual"/);
  assert.match(copy, /"peek-copy__field--hidden"/);
  assert.match(
    copy,
    /useLayoutEffect\(\(\) => \{[\s\S]*?copy\.status !== "manual"[\s\S]*?field\.focus\([\s\S]*?field\.select\(\)/,
  );
  assert.doesNotMatch(copy, /<input[^>]*\shidden[\s=>]/);

  const hiddenRule = styles.match(/\.peek-copy__field--hidden\s*\{([^}]*)\}/);
  assert.ok(hiddenRule, "peek.css hides the address without dropping its box");
  assert.match(hiddenRule[1], /visibility:\s*hidden/);
  assert.doesNotMatch(hiddenRule[1], /display:\s*none/);

  const rowRule = styles.match(/\.peek-copy__row\s*\{([^}]*)\}/);
  assert.ok(rowRule, "peek.css keeps the copy row");
  assert.match(rowRule[1], /min-height:\s*44px/);
});

test("resolvePeekShareUrl uses configured origin or local loopback host only", () => {
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned",
      "https://furma.tech",
      "localhost:3080",
    ),
    "https://furma.tech/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/tic-tac-toe-disappear",
      null,
      "localhost:3080",
    ),
    "http://localhost:3080/portfolio/tic-tac-toe-disappear",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned?ref=x#top",
      null,
      "127.0.0.1:4000",
    ),
    "http://127.0.0.1:4000/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned",
      "http://localhost:3080",
      "localhost:3080",
    ),
    "http://localhost:3080/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl("/portfolio/burned", null, "evil.example:3080"),
    "/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl("/portfolio/burned", null, "evil.example.com"),
    "/portfolio/burned",
  );
  assert.equal(
    resolvePeekShareUrl(
      "/portfolio/burned",
      "https://furma.tech/",
      "localhost:3080",
    ),
    "https://furma.tech/portfolio/burned",
  );
});

test("copy feedback resets after two seconds and handles retry and refusal", () => {
  assert.equal(COPY_STATUS_RESET_MS, 2000);

  const started = beginCopyAttempt(initialCopyState);
  assert.equal(started.attempt, 1);
  assert.equal(started.status, "idle");

  const copied = resolveCopySuccess(started, 1);
  assert.deepEqual(copied, { status: "copied", attempt: 1, manualUrl: "" });

  const expired = expireCopyStatus(copied, 1);
  assert.deepEqual(expired, { status: "idle", attempt: 1, manualUrl: "" });

  const retryStart = beginCopyAttempt(copied);
  assert.deepEqual(retryStart, { status: "idle", attempt: 2, manualUrl: "" });
  assert.deepEqual(expireCopyStatus(retryStart, 1), retryStart);
  assert.deepEqual(resolveCopySuccess(retryStart, 1), retryStart);
  assert.deepEqual(
    resolveCopyFailure(retryStart, 1, "http://localhost:3080/portfolio/burned"),
    retryStart,
  );

  const copiedAgain = resolveCopySuccess(retryStart, 2);
  assert.deepEqual(copiedAgain, { status: "copied", attempt: 2, manualUrl: "" });

  const staleExpiry = expireCopyStatus(copiedAgain, 1);
  assert.deepEqual(staleExpiry, copiedAgain);

  assert.deepEqual(expireCopyStatus(copiedAgain, 2), {
    status: "idle",
    attempt: 2,
    manualUrl: "",
  });

  const refusedRetryStart = beginCopyAttempt(copiedAgain);
  assert.deepEqual(refusedRetryStart, {
    status: "idle",
    attempt: 3,
    manualUrl: "",
  });
  assert.deepEqual(expireCopyStatus(refusedRetryStart, 2), refusedRetryStart);
  const refusedRetry = resolveCopyFailure(
    refusedRetryStart,
    3,
    "http://localhost:3080/portfolio/burned",
  );
  assert.deepEqual(refusedRetry, {
    status: "manual",
    attempt: 3,
    manualUrl: "http://localhost:3080/portfolio/burned",
  });
  assert.deepEqual(expireCopyStatus(refusedRetry, 2), refusedRetry);

  const refusedStart = beginCopyAttempt(initialCopyState);
  const refused = resolveCopyFailure(
    refusedStart,
    1,
    "http://localhost:3080/portfolio/burned",
  );
  assert.deepEqual(refused, {
    status: "manual",
    attempt: 1,
    manualUrl: "http://localhost:3080/portfolio/burned",
  });

  const lateSuccess = resolveCopySuccess(refused, 99);
  assert.deepEqual(lateSuccess, refused);

  const manualExpiry = expireCopyStatus(refused, 1);
  assert.deepEqual(manualExpiry, refused);

  assert.deepEqual(beginCopyAttempt(refused), {
    status: "idle",
    attempt: 2,
    manualUrl: "",
  });
});

test("peek door offers a quiet copy-link control after the state line", () => {
  assert.match(
    shell,
    /import\s*\{\s*PeekCopyLink\s*\}\s*from\s*["']@\/components\/peek\/PeekCopyLink["']/,
  );
  assert.doesNotMatch(shell, /["']use client["']/);

  const doorOpen = shell.indexOf('className="peek-door"');
  const doorClose = shell.indexOf("</div>", doorOpen);
  const stateAt = shell.indexOf('className="peek-state"');
  const copyAt = shell.indexOf("<PeekCopyLink");
  assert.ok(doorOpen !== -1 && doorClose > doorOpen);
  assert.ok(stateAt > doorOpen && copyAt > stateAt && copyAt < doorClose);
  assert.match(
    shell,
    /<PeekCopyLink\s+projectId=\{project\.id\}\s+shareUrl=\{shareUrl\}\s*\/>/,
  );

  const copy = read("src/components/peek/PeekCopyLink.tsx");
  assert.match(copy, /["']use client["']/);
  assert.match(copy, /export function PeekCopyLink/);
  assert.match(copy, /navigator\.clipboard/);
  assert.match(copy, /clipboard\.writeText\(shareUrl\)/);
  assert.match(
    copy,
    /trackEvent\(\s*["']peek_link_copy["']\s*,\s*\{\s*product:\s*projectId\s*\}\s*\)/,
  );
  assert.match(copy, /<button[\s\S]*type="button"[\s\S]*>\s*Copy link\s*<\/button>/);
  assert.match(copy, /<p[\s\S]*role="status"[\s\S]*aria-live="polite"[\s\S]*className="peek-copy__status"/);
  assert.match(copy, /<input[\s\S]*readOnly[\s\S]*aria-label="Product page link"/);
  assert.match(copy, /onFocus=\{\(event\) => event\.currentTarget\.select\(\)\}/);

  const analytics = read("src/lib/analytics-events.ts");
  assert.match(analytics, /peek_link_copy:\s*\[\s*["']product["']\s*\]/);

  const copyRule = styles.match(/\.peek-copy__button\s*\{([^}]*)\}/);
  assert.ok(copyRule, "peek.css has a .peek-copy__button rule");
  const minHeight = copyRule[1].match(/min-height:\s*(\d+)px/);
  assert.ok(minHeight, "peek-copy__button sets min-height");
  assert.ok(Number(minHeight[1]) >= 44, "peek-copy__button min-height >= 44px");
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
const RANKINGS_FIXTURE = {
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

const EXPECTED_BOARDS = {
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

const EXPECTED_BOARDS_FILE = `export type Lab = "openai" | "google" | "anthropic";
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

async function serveRankings(
  pages: Record<string, unknown>,
  run: (origin: string) => Promise<void>,
): Promise<void> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "", "http://127.0.0.1");
    const page = pages[url.searchParams.get("area") ?? ""];
    res.writeHead(page === undefined ? 400 : 200, { "content-type": "application/json" });
    res.end(JSON.stringify(page === undefined ? { error: "Unknown area" } : page));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const boardsOut = () =>
  fileURLToPath(new URL(`./.refresh-boards-${process.pid}.ts`, import.meta.url));

test("the refresh command derives all five Benxer boards from a rankings response", () => {
  assert.deepEqual(boardsFromPages(RANKINGS_FIXTURE), EXPECTED_BOARDS);
  assert.equal(formatCapturedOn("2026-12-28"), "28 December 2026");
});

test("the refresh command writes the boards file and repeats it identically", async () => {
  const out = boardsOut();
  try {
    await serveRankings(RANKINGS_FIXTURE, async (origin) => {
      await refresh(origin, out);
      const first = readFileSync(out, "utf8");
      assert.equal(first, EXPECTED_BOARDS_FILE);
      await refresh(origin, out);
      assert.equal(readFileSync(out, "utf8"), first);
    });
  } finally {
    rmSync(out, { force: true });
  }
});

test("the refresh command changes nothing when a board comes back short", async () => {
  const out = boardsOut();
  writeFileSync(out, "sentinel\n");
  const short = {
    ...RANKINGS_FIXTURE,
    coding: {
      ...RANKINGS_FIXTURE.coding,
      rows: RANKINGS_FIXTURE.coding.rows.slice(0, 3),
    },
  };
  try {
    await serveRankings(short, async (origin) => {
      await assert.rejects(refresh(origin, out), /coding/);
    });
    assert.equal(readFileSync(out, "utf8"), "sentinel\n");
  } finally {
    rmSync(out, { force: true });
  }
});

test("the refresh command refuses a board without a score, out of order, or on a disagreeing date", () => {
  const noScore = {
    ...RANKINGS_FIXTURE,
    overall: {
      ...RANKINGS_FIXTURE.overall,
      rows: RANKINGS_FIXTURE.overall.rows.map((row, index) =>
        index === 0 ? [...row.slice(0, 7), null, row[8], row[9]] : row,
      ),
    },
  };
  assert.throws(() => boardsFromPages(noScore), /overall.*no score/);
  const unordered = {
    ...RANKINGS_FIXTURE,
    coding: {
      ...RANKINGS_FIXTURE.coding,
      rows: [
        ...RANKINGS_FIXTURE.coding.rows.slice(0, 6).reverse(),
        ...RANKINGS_FIXTURE.coding.rows.slice(6),
      ],
    },
  };
  assert.throws(() => boardsFromPages(unordered), /coding.*order/);
  const disagreeing = {
    ...RANKINGS_FIXTURE,
    agents: { ...RANKINGS_FIXTURE.agents, updatedOn: "2027-01-03" },
  };
  assert.throws(() => boardsFromPages(disagreeing), /disagree/);
});

test("the refresh command ranks cost and speed inside the twenty best overall models", () => {
  const rows = Array.from({ length: 21 }, (_, index) => [
    `model-${index + 1}`,
    `Model ${index + 1}`,
    "openai",
    false,
    null,
    index === 20 ? 0.01 : index + 1,
    1000 - (index + 1) * 10,
    100 - index,
    1,
    1,
  ]);
  const result = boardsFromPages({
    overall: { area: "overall", updatedOn: "2027-01-02", rows },
    coding: { area: "coding", updatedOn: "2027-01-02", rows: rows.slice(0, 6) },
    agents: { area: "agents", updatedOn: "2027-01-02", rows: rows.slice(0, 6) },
  });
  const cost = result.boards.find((board) => board.id === "cost");
  const time = result.boards.find((board) => board.id === "time");
  assert.equal(cost?.rows[0]?.[0], "Model 1");
  assert.equal(time?.rows[0]?.[0], "Model 20");
});

test("the Benxer peek reads its boards from the static module with no request to Benxer", () => {
  for (const path of [
    "src/components/peek/benxer-boards.ts",
    "src/components/peek/scenes/WeighScene.tsx",
  ]) {
    assert.doesNotMatch(read(path), /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/, path);
  }
});
