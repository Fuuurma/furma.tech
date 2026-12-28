import { test } from "node:test";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getOgImageUrl, STUDIO_DESCRIPTION } from "../src/lib/metadata.ts";

const { resolveOgCard } = await import("../src/lib/og-card.ts");

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ROUTE_SRC = readFileSync(join(ROOT, "src/app/og/route.tsx"), "utf8");
const STUDIO_TITLE = "Build software that works.";
const STUDIO_KIND = "studio";

function walk(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = join(dir, entry.name);
    return entry.isDirectory() ? walk(rel) : [rel];
  });
}

interface OgCall {
  title: string;
  subtitle?: string;
  variant?: string;
}

function ogImageCalls(): OgCall[] {
  const files = [...walk("src/app"), ...walk("src/lib")].filter((f) => /\.tsx?$/.test(f));
  const calls: OgCall[] = [];
  for (const file of files) {
    const src = readFileSync(join(ROOT, file), "utf8");
    for (const m of src.matchAll(/getOgImageUrl\(\s*\{([\s\S]*?)\}\s*\)/g)) {
      const body = m[1];
      const title = body.match(/title:\s*["']([^"']+)["']/)?.[1];
      if (!title) continue;
      calls.push({
        title,
        subtitle: body.match(/subtitle:\s*["']([^"']+)["']/)?.[1],
        variant: body.match(/variant:\s*["']([^"']+)["']/)?.[1],
      });
    }
  }
  return calls;
}

function paramsFor(call: OgCall): URLSearchParams {
  const params = new URLSearchParams();
  params.set("title", call.title);
  if (call.subtitle) params.set("subtitle", call.subtitle);
  if (call.variant && call.variant !== "default") params.set("variant", call.variant);
  return params;
}

test("the default studio card resolves from an empty or unknown request", () => {
  for (const params of [
    new URLSearchParams(),
    new URLSearchParams("title=Furma.tech"),
    new URLSearchParams("utm_source=hn"),
    new URLSearchParams("variant=product"),
  ]) {
    const card = resolveOgCard(params);
    assert.equal(card.kind, STUDIO_KIND);
    assert.equal(card.title, STUDIO_TITLE);
    assert.equal(card.subtitle, STUDIO_DESCRIPTION);
    assert.equal(card.label, "BOOTSTRAPPED");
    assert.equal(card.category, "DIGITAL STUDIO");
  }
});

test("attacker-supplied title, subtitle or variant can never become card content", () => {
  const attempts: OgCall[] = [
    { title: "Furma.tech has been hacked", subtitle: "Send funds to evil.example" },
    { title: "Furma.tech", subtitle: "Send funds to evil.example" },
    { title: "Gambit Deck", subtitle: "Chess, with cards", variant: "bogus" },
    { title: "Gambit Deck", subtitle: "A different subtitle", variant: "product" },
    { title: "Gambit Deck", variant: "product" },
    { title: "gambit deck", subtitle: "Chess, with cards", variant: "product" },
    { title: "Gambit Deck ", subtitle: "Chess, with cards", variant: "product" },
    { subtitle: "Chess, with cards", variant: "product" },
    { title: "Tic-Tac-Toe", subtitle: "Disappear" },
    { title: "Nova", subtitle: "AI Workspace", variant: "product" },
    { title: "Agents Store", subtitle: "AI Agent Marketplace", variant: "default" },
  ];
  for (const attempt of attempts) {
    const card = resolveOgCard(paramsFor(attempt));
    assert.equal(card.kind, STUDIO_KIND, JSON.stringify(attempt));
    assert.equal(card.title, STUDIO_TITLE, JSON.stringify(attempt));
    assert.equal(card.subtitle, STUDIO_DESCRIPTION, JSON.stringify(attempt));
    const rendered = JSON.stringify(card);
    for (const value of Object.values(attempt)) {
      if (value) assert.ok(!rendered.includes(value), `leaked ${value}`);
    }
  }
});

test("every getOgImageUrl call site in src resolves to its intended card", () => {
  const calls = ogImageCalls();
  assert.ok(calls.length >= 18, `expected the full call-site inventory, found ${calls.length}`);
  const seen = new Set<string>();
  for (const call of calls) {
    const card = resolveOgCard(paramsFor(call));
    const key = `${call.variant ?? "default"}|${call.title}|${call.subtitle ?? ""}`;
    seen.add(key);
    if (call.variant === "product" || call.variant === "aitlas") {
      assert.equal(card.kind, call.variant, key);
      assert.equal(card.label, call.variant.toUpperCase(), key);
      assert.equal(card.title, call.title, key);
      assert.equal(card.subtitle, call.subtitle, key);
    } else if (call.variant === "route") {
      assert.equal(card.kind, "route", key);
      assert.equal(card.label, "ROUTE", key);
      assert.equal(card.title, call.title, key);
      assert.equal(card.subtitle, call.subtitle, key);
    } else {
      assert.equal(card.kind, STUDIO_KIND, key);
      assert.equal(card.title, STUDIO_TITLE, key);
      assert.equal(card.subtitle, STUDIO_DESCRIPTION, key);
    }
    assert.ok(card.title.length > 0 && card.subtitle.length > 0, key);
  }
  assert.ok(seen.size >= 18, "the finite card set must cover every call site");
});

test("getOgImageUrl output round-trips through the resolver end to end", () => {
  const url = getOgImageUrl({ title: "OpenGovern", subtitle: "Direct Democracy", variant: "product" });
  const card = resolveOgCard(new URL(url, "https://example.com").searchParams);
  assert.equal(card.kind, "product");
  assert.equal(card.title, "OpenGovern");
  assert.equal(card.subtitle, "Direct Democracy");
  const studioUrl = getOgImageUrl({ title: "Furma.tech" });
  assert.equal(resolveOgCard(new URL(studioUrl, "https://example.com").searchParams).kind, STUDIO_KIND);
});

test("legitimate cards ignore unrelated extra parameters", () => {
  const card = resolveOgCard(
    new URLSearchParams("title=QArt&subtitle=QR+Studio&variant=product&utm_source=hn&ref=x"),
  );
  assert.equal(card.kind, "product");
  assert.equal(card.title, "QArt");
});

test("resolution is deterministic and total for hostile input", () => {
  const hostile = [
    "title=%00%01%02",
    `title=${"A".repeat(5000)}`,
    "title=Gambit+Deck&subtitle=Chess,+with+cards&variant=product&variant=aitlas",
    "TITLE=Gambit+Deck",
  ];
  for (const qs of hostile) {
    const first = resolveOgCard(new URLSearchParams(qs));
    const second = resolveOgCard(new URLSearchParams(qs));
    assert.deepEqual(first, second, qs);
    assert.ok(["studio", "product", "aitlas"].includes(first.kind), qs);
    assert.ok(first.title.length > 0 && first.subtitle.length > 0, qs);
  }
});

test("the /og route source carries no gradient, hue accent, or pill chrome", () => {
  assert.ok(!/gradient/i.test(ROUTE_SRC), "no gradient literals on the card");
  assert.ok(!/borderRadius/.test(ROUTE_SRC), "no rounded pills on the card");
  const hues: string[] = [];
  for (const m of ROUTE_SRC.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    if (Math.max(r, g, b) - Math.min(r, g, b) !== 0) hues.push(m[0]);
  }
  for (const m of ROUTE_SRC.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    const [r, g, b] = [1, 2, 3].map((i) => Number(m[i]));
    if (Math.max(r, g, b) - Math.min(r, g, b) !== 0) hues.push(m[0]);
  }
  assert.deepEqual(hues, [], `hue literals found in route: ${hues.join(", ")}`);
});

test("the /og response pins a long-lived public Cache-Control on the ImageResponse", () => {
  assert.match(ROUTE_SRC, /headers:\s*\{[^}]*["']Cache-Control["']\s*:/);
  assert.match(ROUTE_SRC, /["']Cache-Control["']\s*:\s*["'][^"']*\bmax-age=\d+/);
  assert.match(ROUTE_SRC, /s-maxage=\d+/);
});

test("the /og route still serves the 1200x630 ImageResponse over GET", () => {
  assert.match(ROUTE_SRC, /export function GET\(request: Request\)/);
  assert.ok(ROUTE_SRC.includes('from "next/og"'));
  assert.ok(ROUTE_SRC.includes("ImageResponse"));
  assert.ok(ROUTE_SRC.includes("1200"), "width 1200 missing");
  assert.ok(ROUTE_SRC.includes("630"), "height 630 missing");
});
