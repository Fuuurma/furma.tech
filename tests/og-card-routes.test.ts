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
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";

const { resolveOgCard } = await import("../src/lib/og-card.ts");

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ROUTE_SRC = readFileSync(join(ROOT, "src/app/og/route.tsx"), "utf8");

test("Portfolio, Showcase, and Privacy resolve to dedicated route cards", () => {
  const cases = [
    {
      title: "Portfolio",
      subtitle: "The catalogue of products the studio builds.",
      category: "WORK",
    },
    {
      title: "Showcase",
      subtitle: "Recorded product films.",
      category: "FILMS",
    },
    {
      title: "Privacy",
      subtitle: "What this site collects.",
      category: "POLICY",
    },
  ] as const;

  for (const entry of cases) {
    const params = new URLSearchParams({
      title: entry.title,
      subtitle: entry.subtitle,
      variant: "route",
    });
    const card = resolveOgCard(params);
    assert.equal(card.kind, "route", entry.title);
    assert.equal(card.label, "ROUTE", entry.title);
    assert.equal(card.category, entry.category, entry.title);
    assert.equal(card.title, entry.title, entry.title);
    assert.equal(card.subtitle, entry.subtitle, entry.title);
    assert.equal(card.status, undefined, `${entry.title} must not carry a product status`);
  }
});

test("advertised product cards carry authoritative status from home-projects", () => {
  for (const project of HOME_PROJECTS) {
    const match = resolveOgCard(
      new URLSearchParams(`title=${encodeURIComponent(project.name)}`),
    );
    const card = resolveOgCard(
      new URLSearchParams({
        title: project.name,
        subtitle: {
          "Tic-Tac-Toe": "Disappear",
          "Gambit Deck": "Chess, with cards",
          Burned: "Your year with AI",
          Benxer: "Find your best AI model",
          Triail: "Questions into benchmarks",
          QArt: "QR Studio",
          Bloxs: "React components you own",
          LinkUp: "Conversation rooms",
          "Puta Renfe": "Measured, not complained about",
        }[project.name],
        variant: "product",
      }),
    );
    assert.equal(card.kind, "product", project.name);
    assert.equal(card.status, project.status, `${project.name} status must match ALL_PROJECTS`);
    const source = ALL_PROJECTS.find((p) => p.name === project.name);
    assert.equal(card.status, source?.status, `${project.name} status must come from ALL_PROJECTS`);
    assert.equal(match.kind, "studio", `${project.name} without exact allowlisted params must not resolve`);
  }
});

test("unknown or arbitrary route-shaped params fall back to the studio card", () => {
  const attempts = [
    new URLSearchParams("title=Portfolio&subtitle=The+catalogue+of+products+the+studio+builds.&variant=product"),
    new URLSearchParams("title=Portfolio&subtitle=Hacked&variant=route"),
    new URLSearchParams("title=Privacy&subtitle=Steal+your+data&variant=route"),
    new URLSearchParams("title=Showcase&subtitle=Recorded+product+films."),
    new URLSearchParams("title=Admin&subtitle=Secret&variant=route"),
    new URLSearchParams("title=Portfolio&subtitle=The+catalogue+of+products+the+studio+builds.&variant=studio"),
  ];

  for (const params of attempts) {
    const card = resolveOgCard(params);
    assert.equal(card.kind, "studio", params.toString());
    assert.equal(card.title, "Build software that works.", params.toString());
  }
});

test("the /og route renders status in the top-right metadata row when present", () => {
  assert.match(ROUTE_SRC, /card\.status/);
  assert.match(ROUTE_SRC, /card\.label/);
  assert.match(ROUTE_SRC, /status[\s\S]*label|label[\s\S]*status/);
});
