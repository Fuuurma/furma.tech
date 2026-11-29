import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ARCHIVED_PROJECTS } from "../src/lib/home-projects.ts";

const root = (path: string) =>
  fileURLToPath(new URL(`../${path}`, import.meta.url));

function archivedPageFiles(): string[] {
  return ARCHIVED_PROJECTS.flatMap((project) => {
    const dir = root(`src/app${project.href}`);
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((entry) => {
        const path = join(d, entry.name);
        if (entry.isDirectory()) return walk(path);
        return entry.name === "page.tsx" ? [path] : [];
      });
    return walk(dir);
  });
}

const RICH_ARCHIVE_PAGES = [
  "src/app/portfolio/aitlas/page.tsx",
  "src/app/portfolio/aitlas/nova/page.tsx",
  "src/app/portfolio/aitlas/nexus/page.tsx",
  "src/app/portfolio/aitlas/agents/page.tsx",
  "src/app/portfolio/restauramanager/page.tsx",
  "src/app/portfolio/guidetours/page.tsx",
] as const;

const SALES_PHRASES = [
  "Everything you need",
  "Production Ready",
  "No Timeouts",
  "100%",
  "GDPR compliant",
  "designed to scale",
  "scale worldwide",
  "infinite possibilities",
  "Connect your favorite AI",
  "Built for every workflow",
  "Works everywhere",
  "What you can build",
  "hire specialists or publish your own",
  "Browse Agents",
] as const;

const AVAILABILITY_LABELS = [/\bAvailable\b/, /\bComing soon\b/] as const;

test("archived pages render no trust row or stats block", () => {
  const files = archivedPageFiles();
  assert.ok(files.length >= 11, "the archived route set must stay covered");
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const component of ["ProjectTrustRow", "ProjectStats"]) {
      assert.doesNotMatch(
        source,
        new RegExp(`\\b${component}\\b`),
        `${file} still references ${component}`,
      );
    }
  }
});

test("archived pages carry no sales phrases or availability labels", () => {
  for (const file of archivedPageFiles()) {
    const source = readFileSync(file, "utf8");
    const lowered = source.toLowerCase();
    for (const phrase of SALES_PHRASES) {
      assert.ok(
        !lowered.includes(phrase.toLowerCase()),
        `${file} still carries the sales phrase "${phrase}"`,
      );
    }
    for (const label of AVAILABILITY_LABELS) {
      assert.doesNotMatch(
        source,
        label,
        `${file} still renders the availability label ${label.source}`,
      );
    }
  }
});

// The archive frame the rich pages already use: "X was a planned …", closed by
// "Archived; kept for existing links." A follower reads the page as an archive.
const METADATA_DESCRIPTION = /description:\s*(['"])([\s\S]*?)\1/;

function metadataDescription(source: string, file: string): string {
  const match = source.match(METADATA_DESCRIPTION);
  assert.ok(match, `${file} declares no metadata description`);
  return match[2];
}

test("archived pages frame their metadata description as an archive", () => {
  for (const file of archivedPageFiles()) {
    const description = metadataDescription(readFileSync(file, "utf8"), file);
    assert.ok(
      description.includes("Archived"),
      `${file} metadata description must say the project is archived`,
    );
    assert.ok(
      description.includes(" was "),
      `${file} metadata description must be written in the past tense`,
    );
    assert.doesNotMatch(
      description,
      /\d/,
      `${file} metadata description must carry no invented numbers`,
    );
  }
});

test("archived pages carry no present-tense hero pitch", () => {
  for (const file of archivedPageFiles()) {
    const source = readFileSync(file, "utf8");
    const hero = source.slice(source.indexOf("<ProjectHero"));
    assert.ok(hero.length > 0, `${file} renders no ProjectHero`);
    const description = hero.match(/description="([^"]+)"/)?.[1];
    assert.ok(description, `${file} gives ProjectHero no description`);
    assert.ok(
      description.includes("was") || description.includes("planned"),
      `${file} hero pitch must be written in the past tense`,
    );
  }
});

test("each rich archive page carries an Archive-labelled section", () => {
  for (const path of RICH_ARCHIVE_PAGES) {
    assert.match(
      readFileSync(root(path), "utf8"),
      /label=["']Archive["']/,
      `${path} must label at least one section Archive`,
    );
  }
});
