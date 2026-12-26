/**
 * Agent-guide catalogue contract.
 *
 * Zero-dependency (node:test). The agent guides (AGENTS.md, GEMINI.md,
 * QWEN.md) carry a picture of what the studio sells; the catalogue they
 * must picture is `HOME_PROJECTS` in `src/lib/home-projects.ts` — the
 * honest list the home tour, portfolio index, footers and sitemap all
 * read. The guides once said "two verticals" with Aitlas as an active
 * product above a stale list missing the four newest products; this
 * suite pins every guide's block to the catalogue so drift in any of
 * them cannot return.
 *
 * Run: `node --test tests/guide-catalogue.test.ts`
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HOME_PROJECTS,
  ARCHIVED_PROJECTS,
  latestChangeByProjectId,
  resolveLatestChange,
  type HomeProject,
} from "../src/lib/home-projects.ts";

const GUIDES = ["AGENTS.md", "GEMINI.md", "QWEN.md"] as const;

function readGuide(name: (typeof GUIDES)[number]): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

for (const guide of GUIDES) {
  const text = readGuide(guide);

  test(`${guide} names the catalogue module as its source`, () => {
    assert.match(
      text,
      /catalogue[^\n]*`src\/lib\/home-projects\.ts`/,
      "the Context block must point at src/lib/home-projects.ts",
    );
  });

  test(`${guide} lists exactly HOME_PROJECTS, name and status, in order`, () => {
    const block = text.match(/\*\*Advertised products[^\n]*\n((?:- \*\*.+\n?)+)/);
    assert.ok(block, `${guide} must carry an **Advertised products** list`);
    const listed = block[1]
      .trim()
      .split("\n")
      .map((line) => {
        const m = line.match(/^- \*\*(.+?)\*\* — .+\(([^()]+)\)$/);
        assert.ok(m, `unparsable catalogue line: ${line}`);
        return { name: m[1], status: m[2] };
      });
    assert.deepEqual(
      listed,
      HOME_PROJECTS.map((p) => ({ name: p.name, status: p.status })),
      "every advertised line must match HOME_PROJECTS name+status, in order",
    );
  });

  test(`${guide} names the archived set as reachable, not advertised`, () => {
    const line = text.split("\n").find((l) => l.startsWith("**Archived ("));
    assert.ok(line, `${guide} must carry the **Archived (...) catalogue line`);
    assert.match(line, /reachable, not advertised/);
    for (const p of ARCHIVED_PROJECTS) {
      assert.ok(line.includes(p.name), `the archived line must still name ${p.name}`);
    }
  });
}

test("resolveLatestChange rejects missing evidence", () => {
  assert.equal(resolveLatestChange(undefined), null);
  assert.equal(
    resolveLatestChange({ date: "2026-11-29", label: "Public beta opened", proof: "" }),
    null,
  );
  assert.equal(
    resolveLatestChange({ date: "2026-11-29", label: "", proof: "https://example.com" }),
    null,
  );
  assert.equal(
    resolveLatestChange({ date: "", label: "Public beta opened", proof: "https://example.com" }),
    null,
  );
});

test("resolveLatestChange rejects invalid dates and internal task links", () => {
  assert.equal(
    resolveLatestChange({ date: "2026-02-31", label: "Shipped", proof: "https://example.com" }),
    null,
  );
  assert.equal(
    resolveLatestChange({ date: "29-11-2026", label: "Shipped", proof: "https://example.com" }),
    null,
  );
  assert.equal(
    resolveLatestChange({ date: "2026-11-29", label: "Shipped", proof: "http://example.com" }),
    null,
  );
  assert.equal(
    resolveLatestChange({
      date: "2026-11-29",
      label: "Shipped",
      proof: "https://linear.app/team/issue/123",
    }),
    null,
  );
  assert.equal(
    resolveLatestChange({ date: "2026-11-29", label: "Shipped", proof: "/internal/release" }),
    null,
  );
});

test("latestChangeByProjectId dedupes proof links and excludes archived projects", () => {
  const projects: HomeProject[] = [
    {
      id: "alpha",
      name: "Alpha",
      category: "Games",
      description: "d",
      status: "Beta",
      href: "/portfolio/alpha",
      layout: "stacked",
      latestChange: {
        date: "2026-11-29",
        label: "Public beta opened",
        proof: "https://alpha.example.com",
      },
    },
    {
      id: "beta",
      name: "Beta",
      category: "Games",
      description: "d",
      status: "Beta",
      href: "/portfolio/beta",
      layout: "stacked",
      latestChange: {
        date: "2026-12-01",
        label: "Another note",
        proof: "https://alpha.example.com",
      },
    },
    {
      id: "archived-one",
      name: "Archived",
      category: "Games",
      description: "d",
      status: "Paused",
      href: "/portfolio/archived-one",
      layout: "stacked",
      latestChange: {
        date: "2026-12-01",
        label: "Should not show",
        proof: "https://archived.example.com",
      },
    },
  ];

  const changes = latestChangeByProjectId(projects, new Set(["archived-one"]));

  assert.deepEqual(changes.get("alpha"), {
    date: "2026-11-29",
    label: "Public beta opened",
    proof: "https://alpha.example.com",
  });
  assert.equal(changes.has("beta"), false);
  assert.equal(changes.has("archived-one"), false);
});

test("home catalogue keeps order and status labels while exposing a verifiable latest change", () => {
  assert.deepEqual(
    HOME_PROJECTS.map((p) => ({ name: p.name, status: p.status })),
    [
      { name: "Tic-Tac-Toe", status: "Beta" },
      { name: "Gambit Deck", status: "Beta" },
      { name: "Pond", status: "In Development" },
      { name: "QArt", status: "In Development" },
      { name: "Bloxs", status: "Prototype" },
      { name: "Renfe", status: "In Development" },
    ],
  );

  const changes = latestChangeByProjectId(HOME_PROJECTS);
  const ticTacToe = changes.get("tic-tac-toe");
  assert.ok(ticTacToe, "at least one active project must expose a verifiable latest change");
  assert.equal(ticTacToe.date, "2026-11-29");
  assert.equal(ticTacToe.label, "Public beta opened");
  assert.equal(ticTacToe.proof, "https://tic-tac-toe-1ou.pages.dev");

  for (const project of ARCHIVED_PROJECTS) {
    assert.equal(changes.has(project.id), false);
  }
});
