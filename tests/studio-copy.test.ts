/**
 * Studio copy contract: the shared identity, the closing surfaces, /privacy.
 *
 * Zero-dependency (node:test). DESIGN.md retired the two-vertical story —
 * "industry-grade SaaS tools and the Aitlas AI ecosystem", "Two verticals:
 * B2B SaaS + Aitlas AI ecosystem", "Bootstrapped venture studio" — for a
 * showcase of Furma's own games, tools and civic tech. The first half pins
 * the shared STUDIO_* constants in src/lib/metadata.ts and their wiring
 * into every public surface; the middle pins the closing surfaces — water
 * footer, contact lede, brand page; the last pins /privacy: what a letter
 * sends, where it lands, and what must stay gone.
 * Run: `node --test tests/studio-copy.test.ts`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  STUDIO_DESCRIPTION,
  STUDIO_DESCRIPTION_SHORT,
  STUDIO_FOOTER_LINE,
  STUDIO_KEYWORDS,
  STUDIO_WHO_WE_ARE,
  constructMetadata,
} from "../src/lib/metadata.ts";

const COPY_STRINGS = {
  STUDIO_DESCRIPTION,
  STUDIO_DESCRIPTION_SHORT,
  STUDIO_FOOTER_LINE,
  STUDIO_WHO_WE_ARE,
} as const;

const SURFACES = [
  "src/lib/metadata.ts",
  "src/app/layout.tsx",
  "src/app/og/route.tsx",
  "src/components/studio/StudioSiteFooter.tsx",
  "src/app/privacy/page.tsx",
  "src/app/styleguide/page.tsx",
] as const;

const RETIRED_PHRASES = [
  "Aitlas AI ecosystem",
  "industry-grade SaaS",
  "Two verticals",
  "B2B SaaS",
  "Bootstrapped venture studio",
] as const;

test("each studio copy string names games, tools and civic tech", () => {
  for (const [name, copy] of Object.entries(COPY_STRINGS)) {
    assert.match(copy, /games/i, `${name} must name games`);
    assert.match(copy, /tools/i, `${name} must name tools`);
    assert.match(copy, /civic tech/i, `${name} must name civic tech`);
  }
});

test("each studio copy string frames the studio as its own products", () => {
  for (const [name, copy] of Object.entries(COPY_STRINGS)) {
    assert.match(copy, /own products/i, `${name} must frame the work as own products`);
  }
});

test("no studio copy string revives the retired story", () => {
  for (const [name, copy] of Object.entries(COPY_STRINGS)) {
    assert.doesNotMatch(
      copy,
      /saas|aitlas|mcp|venture/i,
      `${name} still carries retired positioning`,
    );
  }
});

test("no studio copy string offers building work for hire", () => {
  for (const [name, copy] of Object.entries(COPY_STRINGS)) {
    assert.doesNotMatch(
      copy,
      /building (games|tools)|studio building|for hire|clients/i,
      `${name} must not read like a studio for hire`,
    );
  }
});

test("STUDIO_KEYWORDS covers the studio's kinds and drops retired terms", () => {
  const lower = STUDIO_KEYWORDS.map((keyword) => keyword.toLowerCase());
  for (const keyword of ["games", "tools", "civic tech"]) {
    assert.ok(lower.includes(keyword), `keywords missing "${keyword}"`);
  }
  for (const keyword of lower) {
    assert.doesNotMatch(
      keyword,
      /aitlas|saas|mcp/,
      `keyword "${keyword}" is retired`,
    );
  }
});

test("no public surface carries the retired two-vertical phrases", () => {
  for (const file of SURFACES) {
    const source = readFileSync(file, "utf8");
    for (const phrase of RETIRED_PHRASES) {
      assert.ok(
        !source.includes(phrase),
        `${file} still contains the retired phrase "${phrase}"`,
      );
    }
  }
});

test("STUDIO_DESCRIPTION stays within a snippet length", () => {
  assert.ok(
    STUDIO_DESCRIPTION.length <= 165,
    `STUDIO_DESCRIPTION is too long for a search snippet (${STUDIO_DESCRIPTION.length})`,
  );
});

test("STUDIO_DESCRIPTION says some products are open today and others are in development", () => {
  assert.match(STUDIO_DESCRIPTION, /playable builds open today/i);
  assert.match(STUDIO_DESCRIPTION, /others in development/i);
  assert.doesNotMatch(STUDIO_DESCRIPTION, /two playable betas/i);
  assert.doesNotMatch(STUDIO_DESCRIPTION, /\d+\s+playable/i);
});

test("constructMetadata defaults to the studio description", () => {
  assert.equal(constructMetadata().description, STUDIO_DESCRIPTION);
});

test("every surface is wired to the shared studio constants", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /description:\s*STUDIO_DESCRIPTION\b/);
  assert.match(layout, /keywords:\s*STUDIO_KEYWORDS\b/);
  assert.match(layout, /STUDIO_DESCRIPTION_SHORT/);

  const metadata = readFileSync("src/lib/metadata.ts", "utf8");
  assert.match(metadata, /description\s*=\s*STUDIO_DESCRIPTION\b/);

  const og = readFileSync("src/app/og/route.tsx", "utf8");
  assert.ok(og.includes("STUDIO_DESCRIPTION"));

  const footer = readFileSync(
    "src/components/studio/StudioSiteFooter.tsx",
    "utf8",
  );
  assert.ok(footer.includes("STUDIO_FOOTER_LINE"));

  const privacy = readFileSync("src/app/privacy/page.tsx", "utf8");
  assert.ok(privacy.includes("STUDIO_WHO_WE_ARE"));

  const styleguide = readFileSync("src/app/styleguide/page.tsx", "utf8");
  assert.ok(styleguide.includes("STUDIO_DESCRIPTION_SHORT"));
});

test("metadata titles frame the site as Furma's own products", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const metadata = readFileSync("src/lib/metadata.ts", "utf8");
  for (const [file, source] of [
    ["src/app/layout.tsx", layout],
    ["src/lib/metadata.ts", metadata],
  ] as const) {
    assert.doesNotMatch(source, /Digital Studio/, `${file} must not title the site as a digital studio`);
    assert.match(source, /Furma's own products/, `${file} must title the site as Furma's own products`);
  }
});

const CLOSING_SURFACES = [
  "src/components/studio/StudioWaterFooter.tsx",
  "src/components/home/PlasticHome.tsx",
  "src/app/brand/page.tsx",
] as const;

const RETIRED_POSITIONING = [
  "sovereign digital futures",
  "industry saas",
  "autonomous ai ecosystems",
  "integrating sovereign ai",
] as const;

test("the closing surfaces carry no sovereign-AI, SaaS or ecosystem positioning", () => {
  for (const file of CLOSING_SURFACES) {
    const source = readFileSync(file, "utf8").toLowerCase();
    for (const phrase of RETIRED_POSITIONING) {
      assert.ok(
        !source.includes(phrase),
        `${file} still contains the retired phrase "${phrase}"`,
      );
    }
    assert.doesNotMatch(
      source,
      /sovereign|saas|ecosystem/,
      `${file} still carries sovereign, SaaS or ecosystem positioning`,
    );
  }
});

test("the water footer headlines working software and shares its supporting line", () => {
  const footer = readFileSync(
    "src/components/studio/StudioWaterFooter.tsx",
    "utf8",
  );
  assert.ok(
    footer.includes('text="We build software that works."'),
    "the footer must headline the studio's working-software line",
  );
  assert.match(
    footer,
    /import\s*\{\s*STUDIO_FOOTER_LINE\s*\}\s*from\s*"@\/lib\/metadata"/,
    "the footer must import the shared supporting line",
  );
  assert.ok(
    footer.includes("{STUDIO_FOOTER_LINE}"),
    "the footer must render the shared supporting line",
  );
});

test("the contact lede invites questions and feedback about the products", () => {
  const home = readFileSync("src/components/home/PlasticHome.tsx", "utf8");
  const lede = home.match(/Ask about a product[\s\S]*?reads every message\./);
  assert.ok(lede, "the contact lede must carry the studio's invitation");
  const text = lede[0]
    .replace(/<[^>]*>/g, " ")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  assert.equal(
    text,
    "Ask about a product, report a bug, or say what you think. One person reads every message.",
  );
});

test("the brand page speaks monochrome craft, not sovereignty", () => {
  const brand = readFileSync("src/app/brand/page.tsx", "utf8");
  assert.match(
    brand,
    /Minimalist, clean, and restrained\./,
    "the brand metadata must drop the sovereign claim",
  );
  assert.match(
    brand,
    /monochrome identity for software that works/,
    "the brand header must speak working software",
  );
  assert.match(
    brand,
    /const restraint = true;/,
    "the mono specimen must drop the sovereignty pun",
  );
});

const PRIVACY_SOURCE = readFileSync("src/app/privacy/page.tsx", "utf8");

function visibleText(source: string): string {
  return source
    .replace(/<[^>]*>/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const PRIVACY_TEXT = visibleText(PRIVACY_SOURCE);

const OBSOLETE_SECTIONS = [
  { label: "payments", pattern: /stripe|payment/i },
  { label: "API keys", pattern: /api[ -]?keys?\b|byok|aes-256/i },
  {
    label: "vendors the studio site does not use",
    pattern: /neon|supabase|openai|anthropic|deepseek/i,
  },
  { label: "the fixed deletion promise", pattern: /\b30 days\b/i },
  { label: "studio-site accounts", pattern: /\baccounts?\b|sign[ -]?up/i },
];

test("the privacy notice says what a letter sends and where it is delivered", () => {
  assert.match(PRIVACY_TEXT, /\bname\b/i, "the notice must name the sender");
  assert.match(PRIVACY_TEXT, /\bemail\b/i, "the notice must name the address");
  assert.match(PRIVACY_TEXT, /\bmessage\b/i, "the notice must name the message");
  assert.match(PRIVACY_TEXT, /\bsubject\b/i, "the notice must name the subject");
  assert.match(PRIVACY_TEXT, /interest/i, "the notice must name the interest");
  assert.match(PRIVACY_TEXT, /reply/i, "the notice must say why we use it");
  assert.match(PRIVACY_TEXT, /deliver/i, "the notice must say it is delivered");
  assert.match(PRIVACY_TEXT, /provider/i, "the notice must name the delivery provider");
});

test("the privacy notice names the fixed subject and the submission time", () => {
  assert.match(PRIVACY_TEXT, /fixed label/i);
  assert.match(PRIVACY_TEXT, /&quot;general&quot;/);
  assert.match(PRIVACY_TEXT, /submission time/i);
  assert.match(PRIVACY_TEXT, /six things/);
  assert.doesNotMatch(PRIVACY_TEXT, /five things/);
});

test("the privacy notice says how a submission is limited", () => {
  assert.match(PRIVACY_TEXT, /rate[- ]?limit/i, "the notice must say submissions are limited");
  assert.match(PRIVACY_TEXT, /email address/i, "the notice must name the address scope");
  assert.match(PRIVACY_TEXT, /origin/i, "the notice must name the request origin scope");
});

test("the privacy notice describes the cookieless event count and the stored theme setting", () => {
  assert.doesNotMatch(
    PRIVACY_TEXT,
    /vercel|web analytics|speed insights|page views?|page speed/i,
    "the notice must not claim integrations that are not installed",
  );
  assert.match(PRIVACY_TEXT, /cookie/i, "the notice must say events skip cookies");
  assert.match(PRIVACY_TEXT, /visitor id/i, "the notice must deny a visitor id");
  assert.match(
    PRIVACY_TEXT,
    /visitor-typed content|typed content/i,
    "the notice must say typed content is not sent",
  );
  assert.match(PRIVACY_TEXT, /network origin/i, "the notice must name the limit scope");
  assert.match(
    PRIVACY_TEXT,
    /not written to the analytics dataset/i,
    "the notice must say the network address stays out of the dataset",
  );
  assert.match(PRIVACY_TEXT, /preference/i, "the notice must name the preference");
  assert.match(PRIVACY_TEXT, /browser/i, "the notice must say where it is kept");
  assert.match(PRIVACY_TEXT, /\blight\b/i, "the notice must name the light side");
  assert.match(PRIVACY_TEXT, /\bdark\b/i, "the notice must name the dark side");
  assert.match(PRIVACY_TEXT, /locally|stored/i, "the notice must say it is stored locally");
});

test("the privacy notice drops the obsolete sections", () => {
  for (const { label, pattern } of OBSOLETE_SECTIONS) {
    assert.doesNotMatch(
      PRIVACY_SOURCE,
      pattern,
      `the privacy notice still carries ${label}`,
    );
  }
});

test("the privacy notice keeps the studio's identity, address and way back", () => {
  assert.match(PRIVACY_SOURCE, /STUDIO_WHO_WE_ARE/, "the studio identity must stay");
  assert.match(PRIVACY_SOURCE, /mailto:hello@furma\.tech/, "the privacy address must stay");
  assert.match(PRIVACY_SOURCE, /href="\/#contact"/, "the contact navigation must stay");
  assert.match(PRIVACY_SOURCE, /canonical:\s*"\/privacy"/, "the canonical must stay");
  assert.match(PRIVACY_SOURCE, /title:\s*"Privacy Policy/, "the title must stay");
});

test("no source file introduces the site as a digital studio", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file));
  assert.ok(files.length > 50, "the scan must reach the site's source");
  const offenders = files.filter((file) =>
    /digital\s+studio/i.test(readFileSync(`src/${file}`, "utf8")),
  );
  assert.deepEqual(offenders, []);
});

test("the styleguide close carries no studio-for-hire call to action", () => {
  const styleguide = readFileSync("src/app/styleguide/page.tsx", "utf8");
  assert.doesNotMatch(
    styleguide,
    /Ready to build\?/,
    "the styleguide must not ask the visitor what they need built",
  );
  assert.doesNotMatch(
    styleguide,
    /Contact Us/,
    "the styleguide must not carry a Contact Us button",
  );
});
