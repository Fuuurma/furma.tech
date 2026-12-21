import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ITEM = readFileSync(
  join(ROOT, "src/components/portfolio/PortfolioListItem.tsx"),
  "utf8",
);
const HOME_PROJECTS_SRC = readFileSync(
  join(ROOT, "src/lib/home-projects.ts"),
  "utf8",
);

test("doors are rendered as siblings after the row Link, never nested inside it", () => {
  const linkOpen = ITEM.indexOf("<Link");
  const linkClose = ITEM.indexOf("</Link>");
  const liClose = ITEM.indexOf("</li>");
  assert.ok(linkOpen !== -1, "PortfolioListItem must render a <Link>");
  assert.ok(linkClose !== -1, "PortfolioListItem must close </Link>");
  assert.ok(liClose !== -1, "PortfolioListItem must close </li>");
  assert.ok(linkClose > linkOpen && liClose > linkClose);

  const insideLink = ITEM.slice(linkOpen, linkClose);
  const afterLink = ITEM.slice(linkClose + "</Link>".length, liClose);

  assert.doesNotMatch(
    insideLink,
    /<a\b|Try the example|Open live beta/,
    "door links must not be nested inside the row <Link>",
  );
  assert.match(
    afterLink,
    /<a\b[^>]*href=\{example\.href\}/,
    "example door link must sit after </Link> inside <li>",
  );
  assert.match(
    afterLink,
    /<a\b[^>]*href=\{project\.live\}/,
    "live beta door link must sit after </Link> inside <li>",
  );
});

test("example door binds to portfolioExampleFor(project.id) with accessible label", () => {
  assert.match(
    ITEM,
    /import\s+\{\s*portfolioExampleFor\s*\}\s+from\s+"@\/lib\/portfolio-examples"/,
    "must import portfolioExampleFor",
  );
  assert.match(
    ITEM,
    /const\s+example\s*=\s*portfolioExampleFor\(project\.id\)/,
    "must look up example using portfolioExampleFor(project.id)",
  );
  assert.match(
    ITEM,
    /\{example\s*\?\s*\(/,
    "example door must be conditionally rendered",
  );
  assert.match(
    ITEM,
    /aria-label=\{`Try the \$\{project\.name\} example`\}/,
    "example door must carry the descriptive aria-label",
  );
  assert.match(
    ITEM,
    /Try the example[\s\S]*?→/,
    "example door must be labeled Try the example →",
  );
});

test("live beta door renders only when project.live is set with noopener noreferrer", () => {
  assert.match(
    ITEM,
    /\{project\.live\s*\?\s*\(/,
    "live beta door must be conditionally rendered only when project.live is defined",
  );
  const liveMatch = ITEM.match(/<a\b[^>]*href=\{project\.live\}[^>]*>/);
  assert.ok(liveMatch, "must render <a href={project.live}>");
  const liveTag = liveMatch[0];
  assert.match(liveTag, /target="_blank"/, "live beta link must open in a new tab");
  assert.match(
    liveTag,
    /rel="noopener noreferrer"/,
    "live beta link must declare rel=\"noopener noreferrer\"",
  );
  assert.match(
    liveTag,
    /aria-label=\{`Open \$\{project\.name\} live beta \(opens in a new tab\)`\}/,
    "live beta door must carry the descriptive aria-label",
  );
  assert.match(
    ITEM,
    /Open live beta[\s\S]*?↗/,
    "live beta door must be labeled Open live beta ↗",
  );

  const liveUrls = [...HOME_PROJECTS_SRC.matchAll(/live:\s*"https:\/\/[^"]+"/g)];
  assert.ok(
    liveUrls.length >= 1,
    "at least one home project should have a live URL",
  );
});

test("door controls enforce 44px touch targets, monochrome tokens, focus-visible, and reduced motion", () => {
  const linkClose = ITEM.indexOf("</Link>");
  const liClose = ITEM.indexOf("</li>");
  const afterLink = ITEM.slice(linkClose + "</Link>".length, liClose);

  const anchors = afterLink.match(/<a\b[\s\S]*?<\/a>/g) ?? [];
  assert.equal(anchors.length, 2, "must render exactly two door anchor definitions");

  for (const anchor of anchors) {
    assert.match(anchor, /min-h-\[44px\]/, "door must meet 44px touch target height");
    assert.match(anchor, /font-mono/, "door must use font-mono");
    assert.match(anchor, /text-meta/, "door must use text-meta");
    assert.match(anchor, /focus-visible:/, "door must have visible focus-visible styles");
    assert.match(anchor, /text-foreground\/70/, "door must use text-foreground/70");
    assert.match(anchor, /!reduceMotion/, "door transition must honor reduceMotion");
  }

  assert.match(afterLink, /border-foreground\/10/, "strip must use border-foreground/10");
});
