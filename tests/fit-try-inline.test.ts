import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function normalized(relative: string): string {
  return read(relative).replace(/\s+/g, " ");
}

const INLINE_PATH = "../src/components/portfolio/FitTryInline.tsx";
const INLINE_FILE = fileURLToPath(new URL(INLINE_PATH, import.meta.url));

test("the inline try maps every fit id to its case-page example wrapper", () => {
  assert.ok(
    existsSync(INLINE_FILE),
    "src/components/portfolio/FitTryInline.tsx must exist",
  );
  const source = read(INLINE_PATH);
  const mappings = [
    ["tic-tac-toe", "VanishingTurn"],
    ["gambit-deck", "GambitTurn"],
    ["pond", "PondPreview"],
    ["qart", "QArtScanCheck"],
    ["bloxs", "BloxsProvenance"],
    ["putarenfe", "RenfeMeasurement"],
  ] as const;

  for (const [projectId, component] of mappings) {
    assert.match(
      source,
      new RegExp(
        `import\\s*\\{\\s*${component}\\s*\\}\\s*from\\s*["']@/components/portfolio/${component}["']`,
      ),
      `${component} must be imported from its existing wrapper`,
    );
    assert.match(
      source,
      new RegExp(`["']${projectId}["']\\s*:\\s*${component}\\b`),
      `${projectId} must map to ${component}`,
    );
  }
  assert.match(source, /PortfolioExampleId/);
  assert.doesNotMatch(source, /PondOwnNote/);
});

test("the inline try explains the example and measures each product open", () => {
  assert.ok(existsSync(INLINE_FILE));
  const source = read(INLINE_PATH);
  assert.match(source, /^["']use client["'];/m);
  assert.match(
    source,
    /import\s*\{\s*useEffect\s*\}\s*from\s*["']react["']/,
  );
  assert.match(
    source,
    /import\s*\{\s*trackEvent\s*\}\s*from\s*["']@\/lib\/track-event["']/,
  );
  assert.ok(source.includes("aria-label={`Try ${projectName} here`}"));
  assert.match(source, /Try it here/);
  assert.match(source, /same example as the case page/);
  assert.match(source, /persists nothing/);
  assert.match(
    source,
    /trackEvent\(\s*["']fit_try_inline_open["']\s*,\s*\{\s*product:\s*projectId\s*,?\s*\}\s*\)/,
  );
  assert.match(source, /\[\s*projectId\s*\]/);
});

test("the recommendation panel mounts the inline try below the unchanged doors", () => {
  const source = read("../src/components/portfolio/FitCheck.tsx");
  assert.match(
    source,
    /import\s*\{\s*FitTryInline\s*\}\s*from\s*["']@\/components\/portfolio\/FitTryInline["']/,
  );
  assert.match(
    source,
    /<FitTryInline\s+projectId=\{recommendation\.projectId\}/,
  );
  assert.match(source, /projectName=\{recommendation\.projectName\}/);

  const articleAt = source.indexOf('<article className="border-t border-foreground/10 pt-5">');
  const navCloseAt = source.indexOf("</nav>", articleAt);
  const mountAt = source.indexOf("<FitTryInline", articleAt);
  const articleCloseAt = source.indexOf("</article>", navCloseAt);
  assert.ok(articleAt >= 0, "the recommendation article must exist");
  assert.ok(navCloseAt > articleAt, "the proof-door nav must exist");
  assert.ok(mountAt > navCloseAt, "the inline try must sit below the door nav");
  assert.ok(
    mountAt < articleCloseAt,
    "the inline try must stay inside the recommendation article",
  );

  const doors = [
    ["href={recommendation.exampleHref}", "Open the example"],
    ["href={recommendation.caseHref}", "Read the case"],
    ["href={recommendation.liveHref}", "Open the live beta"],
    ["href={recommendation.contactHref}", "Write about {recommendation.projectName}"],
  ] as const;
  let previousHrefAt = -1;
  for (const [href, label] of doors) {
    const hrefAt = source.indexOf(href);
    assert.ok(hrefAt > previousHrefAt, `${href} must remain in door order`);
    assert.ok(source.includes(label), `${label} must remain unchanged`);
    previousHrefAt = hrefAt;
  }
});

test("the product spec records the in-page recommended try", () => {
  const text = normalized("../PRODUCT-SPEC.md");
  assert.ok(
    text.includes(
      "recommendation also mounts that product's example inline on `/portfolio`",
    ),
  );
  assert.match(text, /without leaving the page/);
});
