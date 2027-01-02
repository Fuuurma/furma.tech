import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import jsQR from "jsqr";
import sharp from "sharp";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import { BOARDS } from "../src/components/peek/benxer-boards.ts";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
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

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const shell = read("src/components/peek/PeekPage.tsx");
const styles = read("src/components/peek/peek.css");
const pages = HOME_PROJECTS.map((project) => ({
  project,
  source: read(`src/app${project.href}/page.tsx`),
}));

const prop = (source: string, name: string) =>
  source.match(new RegExp(`\\n\\s+${name}="([^"]*)"`))?.[1] ?? "";

async function renderPaintScene(): Promise<string> {
  const source = read("src/components/peek/scenes/PaintScene.tsx");
  const compiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "PaintScene.tsx",
  }).outputText.replace(
    'from "@/lib/use-reduced-motion"',
    'from "../src/lib/use-reduced-motion.ts"',
  );
  const path = fileURLToPath(
    new URL(`./.paint-scene-${process.pid}.mjs`, import.meta.url),
  );
  writeFileSync(path, compiled);
  try {
    const { PaintScene } = (await import(pathToFileURL(path).href)) as {
      PaintScene: () => ReactNode;
    };
    return renderToStaticMarkup(createElement(PaintScene));
  } finally {
    rmSync(path, { force: true });
  }
}

test("every advertised product has its own peek, palette and scene", () => {
  const scenes = new Set<string>();
  for (const { project, source } of pages) {
    assert.equal(prop(source, "projectId"), project.id);
    assert.match(styles, new RegExp(`\\.peek--${project.id} \\{ --paper:`));
    const scene = source.match(/@\/components\/peek\/scenes\/(\w+)"/)?.[1];
    assert.ok(scene, `${project.id} needs a scene`);
    scenes.add(scene);
  }
  assert.equal(scenes.size, HOME_PROJECTS.length);
});

test("a peek stays short", () => {
  for (const { project, source } of pages) {
    const line = prop(source, "line");
    const state = prop(source, "state");
    assert.ok(line.length > 0 && line.length <= 60, `${project.id} line`);
    assert.ok(state.length > 0 && state.length <= 90, `${project.id} state`);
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
  for (const name of ["fuji", "shower", "adeline"]) {
    assert.ok(existsSync(`public/peek/qart-${name}.webp`));
    assert.ok(existsSync(`public/peek/thumb-${name}.webp`));
  }
  const list = read("src/components/peek/PeekScreen.tsx").match(
    /new Set\(\[([\s\S]*?)\]\)/,
  )?.[1];
  for (const [, id] of (list ?? "").matchAll(/"([^"]+)"/g)) {
    assert.ok(existsSync(`public/peek/${id}-screen.webp`), id);
  }
});

test("QArt's painted codes scan at their scene and phone sizes", async () => {
  for (const name of ["fuji", "shower", "adeline"]) {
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

test("the QArt scene opens on a credited painted working code", async () => {
  const markup = await renderPaintScene();
  assert.match(
    markup,
    /aria-label="Working QR code drawn into South Wind, Clear Sky by Hokusai\. It opens github\.com\/Fuuurma\."/,
  );
  for (const label of [
    "South Wind, Clear Sky, Hokusai",
    "Sudden Shower over Shin-Ōhashi Bridge, Hiroshige",
    "Adeline Ravoux, Van Gogh",
  ]) {
    assert.ok(markup.includes(`aria-label="${label}"`), `${label} choice`);
  }
  assert.equal(markup.match(/aria-pressed="true"/g)?.length, 1);
  assert.equal(markup.match(/aria-pressed="false"/g)?.length, 2);
  assert.match(
    markup,
    /aria-pressed="true"[^>]*aria-label="South Wind, Clear Sky, Hokusai"/,
    "the open painting is the pressed choice",
  );
  assert.match(markup, /src="\/peek\/qart-fuji\.webp"/);
  assert.match(markup, /clip-path:circle\(75% at 50% 50%\)/);
  assert.doesNotMatch(markup, /qart-plain/);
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
  assert.match(burned.alt, /How many tokens did you burn\?/);
  assert.match(burned.alt, /Copy the prompt/);
  assert.match(burned.alt, /chat apps/);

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
  assert.match(bloxs.alt, /Copy-owned React components for agent interfaces/);
  assert.match(bloxs.alt, /prompt box/);
  assert.match(bloxs.alt, /source code/);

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
