import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import jsQR from "jsqr";
import sharp from "sharp";
import { parseAnalyticsEventBody } from "../src/lib/analytics-events.ts";
import { GAMBIT_PEEK_CARDS } from "../src/lib/gambit-peek-cards.ts";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import {
  PICTURES,
  currentPaintPicture,
  initialPaintLayers,
} from "../src/lib/paint-scene.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const styles = read("src/components/peek/peek.css");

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

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const mediaBlock = (prelude: string) => {
  const start = styles.indexOf(prelude);
  if (start === -1) return "";
  const open = styles.indexOf("{", start);
  if (open === -1) return "";
  let depth = 0;
  for (let index = open; index < styles.length; index += 1) {
    if (styles[index] === "{") depth += 1;
    if (styles[index] === "}") {
      depth -= 1;
      if (depth === 0) return styles.slice(open + 1, index);
    }
  }
  return "";
};

const ruleBody = (source: string, selector: string) => {
  const pattern = new RegExp(
    `(?:^|})\\s*${escapeRegExp(selector)}\\s*\\{([^}]*)`,
    "m",
  );
  return source.match(pattern)?.[1] ?? "";
};

const phoneMobile = mediaBlock("@media (max-width: 860px)");
const compactPhone = mediaBlock(
  "@media (max-width: 860px) and (max-height: 750px)",
);
const desktopBase = styles.slice(0, styles.indexOf("@media"));

const PHONE_SCENE_RULES: Readonly<
  Record<string, readonly (readonly [string, RegExp, string])[]>
> = {
  "tic-tac-toe": [
    [
      ".peek--tic-tac-toe .vanish",
      /width:\s*min\(100%,\s*35svh\)/,
      "the board is capped to 35svh",
    ],
  ],
  "gambit-deck": [
    [
      ".peek--gambit-deck .gambit__board",
      /width:\s*min\(100%,\s*200px\)/,
      "the board is capped to 200px",
    ],
    [
      ".peek--gambit-deck .gambit__card",
      /width:\s*clamp\(64px,\s*9svh,\s*100px\)/,
      "the cards are capped to 9svh",
    ],
  ],
  burned: [
    [
      ".peek--burned .burn__words",
      /font-size:\s*min\(16vw,\s*20svh\)/,
      "the word wall is capped to 16vw and 20svh",
    ],
  ],
  benxer: [
    [
      ".peek--benxer .weigh__needs",
      /flex-wrap:\s*nowrap/,
      "the needs stay on one row",
    ],
    [
      ".peek--benxer .weigh__row",
      /height:\s*28px/,
      "each ranking row is 28px tall",
    ],
    [
      ".peek--benxer .weigh__need",
      /padding-inline:\s*4px/,
      "the needs give up inline padding",
    ],
  ],
  triail: [
    [
      ".peek--triail .judge__question",
      /padding:\s*10px 14px/,
      "the question block is compact",
    ],
    [
      ".peek--triail .judge__answer",
      /min-height:\s*112px/,
      "the answer cards are capped to 112px",
    ],
    [
      ".peek--triail .judge__reply",
      /font-size:\s*clamp\(40px,\s*7svh,\s*56px\)/,
      "the reply is capped to 7svh",
    ],
  ],
  qart: [
    [
      ".peek--qart .paint__code",
      /width:\s*min\(100%,\s*34svh\)/,
      "the painted code is capped to 34svh",
    ],
    [
      ".peek--qart .paint__choice",
      /margin-top:\s*6px/,
      "the picture choices sit closer",
    ],
    [".paint__take", /margin-top:\s*6px/, "the phone take block sits closer"],
  ],
  bloxs: [
    [".peek--bloxs .stack", /gap:\s*8px/, "the stack gap is 8px"],
    [
      ".peek--bloxs .stack__part",
      /padding:\s*6px 12px/,
      "the parts are compact",
    ],
    [
      ".peek--bloxs .stack__space--apart .stack__part",
      /padding-block:\s*4px/,
      "the apart parts give up block padding",
    ],
  ],
  linkup: [
    [
      ".peek--linkup .meet__one",
      /width:\s*min\(40%,\s*360px,\s*36svh\)/,
      "the portraits are capped to 36svh",
    ],
    [
      ".peek--linkup .meet__talk",
      /margin-top:\s*10px/,
      "the talk card sits closer",
    ],
    [
      ".peek--linkup .meet__talk",
      /padding:\s*10px 16px/,
      "the talk card is compact",
    ],
  ],
  putarenfe: [
    [
      ".peek--putarenfe .rail__map",
      /width:\s*min\(100%,\s*25svh\)/,
      "the map is capped to 25svh",
    ],
    [
      ".peek--putarenfe .rail__cities",
      /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
      "the cities form two rows of three",
    ],
  ],
};

function assertPhoneFirstScreen(projectId: string): void {
  const stage = ruleBody(phoneMobile, ".peek .peek-stage");
  assert.match(
    stage,
    /grid-template:\s*"title"\s+auto\s+"scene"\s+1fr\s+"door"\s+auto\s*\/\s*minmax\(0,\s*1fr\)/,
    `${projectId} stacks title, scene and door in one column on a phone`,
  );
  assert.match(
    stage,
    /min-height:\s*calc\(100svh\s*-\s*57px\)/,
    `${projectId} fits one screen under the 57px mobile chrome`,
  );
  assert.match(
    stage,
    /scroll-margin-top:\s*57px/,
    `${projectId} scrolls clear of the mobile chrome`,
  );

  const desktop = ruleBody(desktopBase, ".peek-stage");
  assert.match(
    desktop,
    /grid-template:\s*"title scene"\s+1fr\s+"door scene"\s+auto\s*\/\s*minmax\(0,\s*5fr\)\s+minmax\(0,\s*7fr\)/,
    `${projectId} keeps its two-column desktop stage`,
  );

  const rules = PHONE_SCENE_RULES[projectId];
  assert.ok(rules, `${projectId} declares its compact phone scene rules`);
  for (const [selector, pattern, need] of rules) {
    assert.match(
      ruleBody(compactPhone, selector),
      pattern,
      `${projectId} needs ${need}`,
    );
  }
}

for (const project of HOME_PROJECTS) {
  test(`${project.name}'s phone peek keeps title, scene and door in one first screen`, () => {
    assertPhoneFirstScreen(project.id);
  });
}
