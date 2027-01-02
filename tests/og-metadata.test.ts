/**
 * Social-preview contracts (FT-DEEP-04).
 *
 * Zero-dependency (node:test). Pins that every OG/Twitter image reference
 * resolves to the real PNG /og route (not the unrasterizable SVG and not
 * the 404 /og.png the dead helper defaulted to), that metadataBase and
 * canonicals exist, and that JSON-LD is emitted by the root layout.
 *
 * Run: `node --test tests/`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { getOgImageUrl, constructMetadata } from "../src/lib/metadata.ts";
import { ARCHIVED_PROJECTS } from "../src/lib/home-projects.ts";
import {
  getProductScreen,
  getProductScreenShareImage,
  PRODUCT_SCREENS,
} from "../src/lib/product-screens.ts";

const ORIGINAL_SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN;

function withSiteOrigin<T>(origin: string | undefined, run: () => T): T {
  if (origin === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
  } else {
    process.env.NEXT_PUBLIC_SITE_ORIGIN = origin;
  }
  try {
    return run();
  } finally {
    if (ORIGINAL_SITE_ORIGIN === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SITE_ORIGIN = ORIGINAL_SITE_ORIGIN;
    }
  }
}

test("getOgImageUrl returns the PNG /og route on the configured origin, never SVG (F99: per-title cards keep the dynamic route)", () => {
  withSiteOrigin("https://origin.example.com", () => {
    const url = getOgImageUrl({ title: "OpenGovern", subtitle: "Direct Democracy", variant: "product" });
    assert.ok(url.startsWith("https://origin.example.com/og?"), url);
    assert.ok(!url.includes("furma.tech"), url);
    assert.ok(!url.endsWith(".svg"), url);
    assert.ok(!url.includes("/og.png"), url);
    assert.ok(url.includes("title=OpenGovern"), url);
    assert.ok(url.includes("subtitle=Direct"), url);
    assert.ok(url.includes("variant=product"), url);
  });
});

test("getOgImageUrl emits a relative /og path when no origin is configured", () => {
  withSiteOrigin(undefined, () => {
    const url = getOgImageUrl({ title: "OpenGovern", variant: "product" });
    assert.ok(url.startsWith("/og?"), url);
    assert.ok(!url.includes("furma.tech"), url);
    assert.ok(url.includes("variant=product"), url);
  });
});

test("getOgImageUrl encodes special characters", () => {
  const url = getOgImageUrl({ title: "A & B", subtitle: "x?y" });
  assert.ok(url.includes("A+%26+B") || url.includes("A%20%26%20B"), url);
});

test("the /og route handler exists and renders via ImageResponse", () => {
  const src = readFileSync("src/app/og/route.tsx", "utf8");
  assert.ok(src.includes('from "next/og"') || src.includes("from 'next/og'"));
  assert.ok(src.includes("ImageResponse"));
});

test("constructMetadata carries metadataBase, canonical support, and a live default image", () => {
  withSiteOrigin("https://origin.example.com", () => {
    const m = constructMetadata({ title: "X", path: "/portfolio/x" });
    assert.equal(m.metadataBase?.toString(), "https://origin.example.com/");
    const alt = m.alternates as { canonical?: string } | undefined;
    assert.equal(alt?.canonical, "/portfolio/x");
    const og = m.openGraph as { images?: { url: string }[] };
    const img = og?.images?.[0]?.url ?? "";
    assert.ok(img.startsWith("https://origin.example.com/og"), img);
    assert.ok(!img.includes("furma.tech"), img);
    assert.ok(!img.endsWith(".svg") && !img.includes("/og.png"), img);
  });
});

test("constructMetadata emits relative images and no metadataBase when no origin is configured", () => {
  withSiteOrigin(undefined, () => {
    const m = constructMetadata({ title: "X", path: "/portfolio/x" });
    assert.equal(m.metadataBase, null);
    const og = m.openGraph as { images?: { url: string }[] };
    const img = og?.images?.[0]?.url ?? "";
    assert.ok(img.startsWith("/og?"), img);
    assert.ok(!JSON.stringify(m).includes("furma.tech"));
  });
});

test("root layout sets metadataBase, canonical, OG image, and JSON-LD", () => {
  const src = readFileSync("src/app/layout.tsx", "utf8");
  assert.ok(src.includes("metadataBase"), "layout.tsx missing metadataBase");
  assert.match(src, /canonical:\s*"\/"/, "layout.tsx missing canonical /");
  // The shared card is the designed /og.png asset; per-title cards keep
  // the dynamic /og route through getOgImageUrl.
  assert.match(src, /images:\s*\["\/og\.png"\]/, "layout.tsx missing OG image");
  assert.ok(src.includes("application/ld+json"), "layout.tsx missing JSON-LD");
});

test("every indexable app page declares a canonical; noindex pages declare none", () => {
  const appDir = "src/app";
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = join(dir, e.name);
      return e.isDirectory() ? walk(p) : [p];
    });
  const metaFiles = walk(appDir).filter((f) => /(page|layout)\.tsx$/.test(f));
  const withMeta = metaFiles.filter((f) => readFileSync(f, "utf8").includes("export const metadata"));
  assert.ok(withMeta.length > 0);
  for (const f of withMeta) {
    const src = readFileSync(f, "utf8");
    const noindex = /robots:\s*\{[^}]*index:\s*false/.test(src);
    const hasCanonical = /alternates:\s*\{\s*canonical/.test(src);
    if (f === join(appDir, "layout.tsx")) {
      assert.ok(hasCanonical, "root layout needs canonical /");
    } else if (noindex) {
      assert.ok(!hasCanonical, `${f} is noindex and must not declare a canonical`);
    } else {
      assert.ok(hasCanonical, `${f} is indexable and must declare a canonical`);
    }
  }
});

test("og-image.svg is no longer referenced anywhere", () => {
  const appSrc = readFileSync("src/lib/metadata.ts", "utf8") + readFileSync("src/app/layout.tsx", "utf8");
  assert.ok(!appSrc.includes("og-image.svg"));
  assert.equal(existsSync("public/og-image.svg"), false);
});

test("every archived route is noindex and declares no canonical", () => {
  const archivedPages = ARCHIVED_PROJECTS.flatMap((project) => {
    const dir = join("src/app", project.href);
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((entry) => {
        const path = join(d, entry.name);
        if (entry.isDirectory()) return walk(path);
        return entry.name === "page.tsx" ? [path] : [];
      });
    return walk(dir);
  });
  assert.ok(
    archivedPages.length >= 10,
    "the archived route set must cover Aitlas and its nested pages",
  );
  for (const file of archivedPages) {
    const src = readFileSync(file, "utf8");
    assert.match(
      src,
      /robots:\s*\{[^}]*index:\s*false/,
      `${file} must be noindex`,
    );
    assert.match(
      src,
      /robots:\s*\{[^}]*follow:\s*false/,
      `${file} must be nofollow`,
    );
    assert.ok(
      !/alternates:\s*\{\s*canonical/.test(src),
      `${file} is noindex and must not declare a canonical`,
    );
  }
});

test("portfolio, showcase and privacy declare route OG images and a matching twitter card", () => {
  const cases = [
    {
      file: "src/app/portfolio/page.tsx",
      title: "Portfolio",
      subtitle: "The catalogue of products the studio builds.",
      pageTitle: "Portfolio — Furma.tech",
      description:
        "Games, tools and civic software from a bootstrapped studio. Explore the Furma.tech portfolio.",
    },
    {
      file: "src/app/showcase/page.tsx",
      title: "Showcase",
      subtitle: "Recorded product films.",
      pageTitle: "Showcase — Furma.tech",
      description:
        "The current catalogue: a short film for each product that has one, and a door to the case page's tryable example for every product.",
    },
    {
      file: "src/app/privacy/page.tsx",
      title: "Privacy",
      subtitle: "What this site collects.",
      pageTitle: "Privacy Policy — Furma.tech",
      description: "Privacy policy for Furma.tech - how we handle your data.",
    },
  ];

  for (const entry of cases) {
    const src = readFileSync(entry.file, "utf8");
    assert.match(src, /import\s*\{[^}]*getOgImageUrl[^}]*\}\s*from\s*["']@\/lib\/metadata["']/, `${entry.file} must import getOgImageUrl`);

    const ogTitle = new RegExp(`openGraph:\\s*\\{[\\s\\S]*?title:\\s*["']${entry.pageTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`);
    assert.match(src, ogTitle, `${entry.file} openGraph.title must match page metadata title`);
    const ogDescription = new RegExp(`openGraph:\\s*\\{[\\s\\S]*?description:\\s*["']${entry.description.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`);
    assert.match(src, ogDescription, `${entry.file} openGraph.description must match page metadata description`);
    const ogImage = new RegExp(
      `openGraph:\\s*\\{[\\s\\S]*?images:\\s*\\[\\s*getOgImageUrl\\(\\{[\\s\\S]*?title:\\s*["']${entry.title}["'][\\s\\S]*?subtitle:\\s*["']${entry.subtitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][\\s\\S]*?variant:\\s*["']route["'][\\s\\S]*?\\}\\),?\\s*\\]`,
    );
    assert.match(src, ogImage, `${entry.file} openGraph image must use getOgImageUrl with route variant and og-card strings`);

    assert.match(src, /twitter:\s*\{/, `${entry.file} must declare twitter`);
    assert.match(src, /twitter:\s*\{[\s\S]*?card:\s*["']summary_large_image["']/, `${entry.file} twitter.card must be summary_large_image`);
    const twTitle = new RegExp(`twitter:\\s*\\{[\\s\\S]*?title:\\s*["']${entry.pageTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`);
    assert.match(src, twTitle, `${entry.file} twitter.title must mirror openGraph title`);
    const twDescription = new RegExp(`twitter:\\s*\\{[\\s\\S]*?description:\\s*["']${entry.description.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`);
    assert.match(src, twDescription, `${entry.file} twitter.description must mirror openGraph description`);
    const twImage = new RegExp(
      `twitter:\\s*\\{[\\s\\S]*?images:\\s*\\[\\s*getOgImageUrl\\(\\{[\\s\\S]*?title:\\s*["']${entry.title}["'][\\s\\S]*?subtitle:\\s*["']${entry.subtitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][\\s\\S]*?variant:\\s*["']route["'][\\s\\S]*?\\}\\),?\\s*\\]`,
    );
    assert.match(src, twImage, `${entry.file} twitter images must mirror openGraph image`);
  }
});

function readMetadataBlock(src: string, key: "openGraph" | "twitter"): string {
  const marker = `${key}:`;
  const start = src.indexOf(marker);
  assert.notEqual(start, -1, `missing ${key} block`);
  let depth = 0;
  let began = false;
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === "{") {
      depth += 1;
      began = true;
    } else if (ch === "}") {
      depth -= 1;
      if (began && depth === 0) {
        return src.slice(start, i + 1);
      }
    }
  }
  assert.fail(`unterminated ${key} block`);
}

test("advertised product pages declare twitter cards mirroring their openGraph", () => {
  const files = [
    "src/app/portfolio/tic-tac-toe-disappear/page.tsx",
    "src/app/portfolio/gambit-deck/page.tsx",
    "src/app/portfolio/burned/page.tsx",
    "src/app/portfolio/benxer/page.tsx",
    "src/app/portfolio/triail/page.tsx",
    "src/app/portfolio/linkup/page.tsx",
    "src/app/portfolio/qart/page.tsx",
    "src/app/portfolio/bloxs/page.tsx",
    "src/app/portfolio/putarenfe/page.tsx",
  ];

  for (const file of files) {
    const src = readFileSync(file, "utf8");
    const og = readMetadataBlock(src, "openGraph");
    const tw = readMetadataBlock(src, "twitter");

    const ogTitle = og.match(/title:\s*["']([^"']+)["']/)?.[1];
    const ogDescription = og.match(/description:\s*["']([^"']+)["']/)?.[1];
    const ogImage = og
      .match(/images:\s*\[([\s\S]*?)\]\s*,/)?.[1]
      ?.replace(/\s+/g, " ")
      .trim();

    assert.ok(ogTitle, `${file} openGraph title missing`);
    assert.ok(ogDescription, `${file} openGraph description missing`);
    assert.ok(ogImage, `${file} openGraph image missing`);

    assert.match(tw, /card:\s*["']summary_large_image["']/, `${file} twitter.card must be summary_large_image`);
    assert.equal(tw.match(/title:\s*["']([^"']+)["']/)?.[1], ogTitle, `${file} twitter.title must mirror openGraph`);
    assert.equal(
      tw.match(/description:\s*["']([^"']+)["']/)?.[1],
      ogDescription,
      `${file} twitter.description must mirror openGraph`,
    );
    assert.equal(
      tw
        .match(/images:\s*\[([\s\S]*?)\]\s*,/)?.[1]
        ?.replace(/\s+/g, " ")
        .trim(),
      ogImage,
      `${file} twitter image must mirror openGraph`,
    );
  }
});

test("getProductScreenShareImage returns the real screen as a metadata-ready image", () => {
  const expected: Record<string, { url: string; width: number; height: number }> = {
    "tic-tac-toe": { url: "/showcase/tictactoe-screen.jpg", width: 1040, height: 680 },
    "gambit-deck": { url: "/showcase/gambit-deck-screen.jpg", width: 1040, height: 680 },
  };
  for (const [projectId, want] of Object.entries(expected)) {
    const screen = getProductScreen(projectId);
    assert.ok(screen, `${projectId} catalogue screen missing`);
    assert.deepEqual(getProductScreenShareImage(projectId), {
      url: want.url,
      width: want.width,
      height: want.height,
      alt: screen.alt,
      type: "image/jpeg",
    });
    assert.equal(screen.src, want.url);
    assert.equal(screen.width, want.width);
    assert.equal(screen.height, want.height);
  }
});

function readJpegDimensions(filePath: string): { width: number; height: number } {
  const bytes = readFileSync(filePath);
  assert.ok(bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8, `${filePath} is not a JPEG`);
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      assert.fail(`${filePath} is not a JPEG`);
    }
    let marker = bytes[offset + 1];
    while (marker === 0xff && offset + 2 < bytes.length) {
      offset += 1;
      marker = bytes[offset + 1];
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (offset + 4 > bytes.length) break;
    const length = bytes.readUInt16BE(offset + 2);
    assert.ok(length >= 2 && offset + 2 + length <= bytes.length, `${filePath} is not a JPEG`);
    if (marker === 0xc0 || marker === 0xc2) {
      assert.ok(length >= 7, `${filePath} is not a JPEG`);
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      return { width, height };
    }
    offset += 2 + length;
  }
  assert.fail(`${filePath} is not a JPEG`);
}

test("every product screen JPEG on disk matches its declared size", () => {
  const entries = Object.entries(PRODUCT_SCREENS);
  assert.equal(entries.length, 9);
  for (const [projectId, screen] of entries) {
    const filePath = join("public", screen.src.replace(/^\//, ""));
    const { width, height } = readJpegDimensions(filePath);
    assert.equal(width, screen.width, `${filePath} width (${projectId})`);
    assert.equal(height, screen.height, `${filePath} height (${projectId})`);
  }
});

test("live product screen alts describe the refreshed composition without volatile facts", () => {
  const expected: Record<string, string> = {
    "tic-tac-toe":
      "Tic-Tac-Toe Disappear start screen: a 3x3 game board on the left beside a right-hand panel headed Your oldest mark vanishes. The panel offers Get started and I know how to play choices, and the screen has a language switch.",
    "gambit-deck":
      "Gambit Deck home screen: the Gambit Deck title under fanned cards and a pawn on the left, beside a right-hand menu of Play Online, Daily deal, vs AI and Local 2-Player choices, with a guest Playing as chip and a tour prompt.",
    burned:
      "Burned home screen: a rotating coloured-block headline with a year-with-AI-agents description and a Download the scanner panel on the left, beside a wall of AI-tool logos on the right.",
    qart:
      "QArt start page: a QR code drawn into Hokusai's South Wind, Clear Sky on the right beside the heading QR codes people actually want to scan, a link field and a row of picture choices on the left.",
    bloxs:
      "Bloxs home screen: the heading React components you can make your own. beside an Add your first component code panel, above a grid of component examples with theme controls.",
    putarenfe:
      "puta.renfe home page in Spanish: a monthly punctuality figure for Murcia/Alicante on the left beside a chart of punctuality across commuter networks on the right.",
  };
  for (const [projectId, alt] of Object.entries(expected)) {
    const screen = getProductScreen(projectId);
    assert.ok(screen, `${projectId} catalogue screen missing`);
    assert.equal(screen.alt, alt, `${projectId} alt must describe the current composition`);
    assert.doesNotMatch(
      screen.alt,
      /\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/,
      `${projectId} alt must not pin a daily date`,
    );
    assert.doesNotMatch(
      screen.alt,
      /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/,
      `${projectId} alt must not pin a monthly date`,
    );
    assert.doesNotMatch(
      screen.alt,
      /\bPlaying as\s+[A-Z]/,
      `${projectId} alt must not pin a guest name`,
    );
  }
});

test("live product screen pairs match their refreshed SHA-256 pins", () => {
  const pins: Record<string, string> = {
    "public/showcase/tictactoe-screen.jpg":
      "38ab65a30c4ba35dd4f5ac0d6239429c43ffab9fad05299c805c548a0a163096",
    "public/peek/tic-tac-toe-screen.webp":
      "12037456822a4547e874c44919ca5f5e4de4057822ce3359f6a81651d5b320d9",
    "public/showcase/burned-screen.jpg":
      "e967e56d631300db4fa08eb6667f0d3766c92f60ab0b9a98061423cb44ef9ceb",
    "public/peek/burned-screen.webp":
      "db67660d88fd2d8973bcd5edbf4b0fc9684b58a36549ee9ed652c5b69be37726",
    "public/showcase/bloxs-screen.jpg":
      "1653ec6608b80021820d5b778b74f5dd74e35388034efc1c107f38cfcdca2a34",
    "public/peek/bloxs-screen.webp":
      "dd193ddf539a914748d594013f92679b0f29bc7b010dd787c1d66fbac4a7c7d7",
    "public/showcase/puta-renfe-screen.jpg":
      "f9b14696cd198701dd218e06297e873ac35acbf50f257e1f58ddc94f86ca62c6",
    "public/peek/putarenfe-screen.webp":
      "57f423301339d0bc7ac8632b5dd53d1d9f5f237cd86d220b4a3709c0c50f4a37",
  };
  for (const [filePath, digest] of Object.entries(pins)) {
    const actual = createHash("sha256").update(readFileSync(filePath)).digest("hex");
    assert.equal(actual, digest, `${filePath} must match the refreshed live capture`);
  }
});

test("getProductScreenShareImage throws for an unknown or missing screen", () => {
  assert.throws(() => getProductScreenShareImage("pond"));
  assert.throws(() => getProductScreenShareImage("no-such-product"));
  assert.throws(() => getProductScreenShareImage(""));
});

test("advertised product pages lead with the real screen and keep the dynamic card second", () => {
  const cases = [
    {
      file: "src/app/portfolio/tic-tac-toe-disappear/page.tsx",
      projectId: "tic-tac-toe",
      screenUrl: "/showcase/tictactoe-screen.jpg",
    },
    {
      file: "src/app/portfolio/gambit-deck/page.tsx",
      projectId: "gambit-deck",
      screenUrl: "/showcase/gambit-deck-screen.jpg",
    },
    {
      file: "src/app/portfolio/burned/page.tsx",
      projectId: "burned",
      screenUrl: "/showcase/burned-screen.jpg",
    },
    {
      file: "src/app/portfolio/benxer/page.tsx",
      projectId: "benxer",
      screenUrl: "/showcase/benxer-screen.jpg",
    },
    {
      file: "src/app/portfolio/triail/page.tsx",
      projectId: "triail",
      screenUrl: "/showcase/triail-screen.jpg",
    },
    {
      file: "src/app/portfolio/qart/page.tsx",
      projectId: "qart",
      screenUrl: "/showcase/qart-screen.jpg",
    },
    {
      file: "src/app/portfolio/bloxs/page.tsx",
      projectId: "bloxs",
      screenUrl: "/showcase/bloxs-screen.jpg",
    },
    {
      file: "src/app/portfolio/linkup/page.tsx",
      projectId: "linkup",
      screenUrl: "/showcase/linkup-screen.jpg",
    },
    {
      file: "src/app/portfolio/putarenfe/page.tsx",
      projectId: "putarenfe",
      screenUrl: "/showcase/puta-renfe-screen.jpg",
    },
  ];
  for (const entry of cases) {
    const src = readFileSync(entry.file, "utf8");
    const screen = getProductScreen(entry.projectId);
    assert.ok(screen, `${entry.projectId} catalogue screen missing`);
    assert.match(
      src,
      /import\s*\{[^}]*getProductScreenShareImage[^}]*\}\s*from\s*["']@\/lib\/product-screens["']/,
      `${entry.file} must import getProductScreenShareImage`,
    );
    assert.ok(
      src.includes(`getProductScreenShareImage("${entry.projectId}")`),
      `${entry.file} must request the ${entry.projectId} share image`,
    );
    assert.ok(!src.includes(entry.screenUrl), `${entry.file} must not duplicate the screen path`);
    assert.ok(!src.includes(screen.alt), `${entry.file} must not duplicate the screen alt text`);
    for (const key of ["openGraph", "twitter"] as const) {
      const block = readMetadataBlock(src, key);
      const images = block.match(/images:\s*\[([\s\S]*?)\]\s*,/)?.[1] ?? "";
      const first = images.trimStart();
      assert.ok(
        first.startsWith("shareImage") ||
          first.startsWith(`getProductScreenShareImage("${entry.projectId}")`),
        `${entry.file} ${key} images must lead with the real screen, got: ${images.trim()}`,
      );
      assert.match(
        images,
        /getOgImageUrl\(/,
        `${entry.file} ${key} images must keep the dynamic card as fallback`,
      );
      assert.ok(
        images.indexOf("getOgImageUrl(") > images.indexOf("shareImage") ||
          images.indexOf("getOgImageUrl(") >
            images.indexOf(`getProductScreenShareImage("${entry.projectId}")`),
        `${entry.file} ${key} images must put the real screen before the fallback`,
      );
    }
  }
});

test("non-beta product pages state their status in the share descriptions", () => {
  const cases = [
    { file: "src/app/portfolio/burned/page.tsx", status: "In development" },
    { file: "src/app/portfolio/benxer/page.tsx", status: "In development" },
    { file: "src/app/portfolio/triail/page.tsx", status: "In development" },
    { file: "src/app/portfolio/bloxs/page.tsx", status: "Prototype" },
    { file: "src/app/portfolio/linkup/page.tsx", status: "In development" },
  ];
  for (const entry of cases) {
    const src = readFileSync(entry.file, "utf8");
    for (const key of ["openGraph", "twitter"] as const) {
      const block = readMetadataBlock(src, key);
      const description =
        block.match(/description:\s*["']([^"']+)["']/)?.[1] ?? "";
      assert.ok(
        description.includes(entry.status),
        `${entry.file} ${key} description must state "${entry.status}"`,
      );
    }
  }
});

test("beta product pages state their Beta status in the share descriptions", () => {
  const cases = [
    { file: "src/app/portfolio/qart/page.tsx" },
    { file: "src/app/portfolio/putarenfe/page.tsx" },
  ];
  for (const entry of cases) {
    const src = readFileSync(entry.file, "utf8");
    for (const key of ["openGraph", "twitter"] as const) {
      const block = readMetadataBlock(src, key);
      const description =
        block.match(/description:\s*["']([^"']+)["']/)?.[1] ?? "";
      assert.ok(
        description.includes("Beta"),
        `${entry.file} ${key} description must state "Beta"`,
      );
      assert.doesNotMatch(
        description,
        /in development/i,
        `${entry.file} ${key} description must not state "In development"`,
      );
    }
  }
});
