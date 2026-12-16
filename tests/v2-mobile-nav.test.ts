import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../src/components/v2/V2Nav.tsx", import.meta.url),
  "utf8",
);

function tagEnd(from: number): number {
  let depth = 0;
  for (let i = from; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (ch === ">" && depth === 0) return i + 1;
  }
  throw new Error("no JSX tag closes");
}

function openTag(needle: string): { tag: string; end: number } | null {
  const at = source.indexOf(needle);
  if (at === -1) return null;
  const start = source.lastIndexOf("<", at);
  const end = tagEnd(start);
  return { tag: source.slice(start, end), end };
}

function occurrences(needle: string): number {
  return source.split(needle).length - 1;
}

const disclosure = openTag('aria-controls="v2-mobile-nav"');
const panel = openTag('id="v2-mobile-nav"');

test("below lg the header offers a disclosure button that reports its state", () => {
  assert.ok(
    disclosure,
    "no element declares aria-controls=\"v2-mobile-nav\"; phones have no section nav",
  );
  assert.match(disclosure.tag, /^<button/, "the disclosure must be a real button");
  assert.match(disclosure.tag, /type="button"/, "a button outside a form names its type");
  assert.match(
    disclosure.tag,
    /aria-expanded=\{menuOpen\}/,
    "aria-expanded must follow the open state",
  );
  assert.match(
    disclosure.tag,
    /aria-controls="v2-mobile-nav"/,
    "the disclosure must point at the panel it opens",
  );
  assert.match(
    disclosure.tag,
    /\blg:hidden\b/,
    "the disclosure is the sub-lg affordance and must hide at lg",
  );
});

test("the disclosure names Menu when closed and Close when open", () => {
  assert.ok(disclosure, "the disclosure button exists");
  const body = source.slice(
    disclosure.end,
    source.indexOf("</button>", disclosure.end),
  );
  assert.match(
    body,
    /\{menuOpen \? "Close" : "Menu"\}/,
    "the visible label must be Close while open and Menu while closed",
  );
  assert.doesNotMatch(
    disclosure.tag,
    /aria-label=/,
    "an aria-label would speak over the visible Menu/Close label",
  );
});

test("the panel renders NAV_LINKS rather than a second copy of the sections", () => {
  assert.ok(panel, "the panel must carry id=\"v2-mobile-nav\"");
  const inner = source.slice(panel.end, source.indexOf("</nav>", panel.end));
  assert.match(inner, /\{NAV_LINKS\.map\(/, "the panel must map over NAV_LINKS");
  assert.match(inner, /href=\{link\.href\}/, "each row links to its section");
  assert.match(inner, /\{link\.label\}/, "each row shows the shared label");
  for (const [href, label] of [
    ["#workshop", "Workshop"],
    ["#index", "Index"],
    ["#contact", "Contact"],
  ]) {
    assert.equal(
      occurrences(`"${href}"`),
      1,
      `${href} must live only in NAV_LINKS`,
    );
    assert.equal(
      occurrences(`"${label}"`),
      1,
      `${label} must live only in NAV_LINKS`,
    );
  }
});

test("choosing a section closes the panel", () => {
  assert.ok(panel, "the panel exists");
  const inner = source.slice(panel.end, source.indexOf("</nav>", panel.end));
  assert.match(
    inner,
    /onClick=\{closeMobileMenu\}/,
    "a panel link must close the panel as it jumps",
  );
  assert.match(
    source,
    /const closeMobileMenu = \(\) => setMenuOpen\(false\);/,
    "closeMobileMenu must clear the open state",
  );
});

test("Escape closes the panel and hands focus back to the button", () => {
  assert.ok(disclosure, "the disclosure button exists");
  assert.match(
    disclosure.tag,
    /ref=\{menuButtonRef\}/,
    "the button must hold the ref that Escape returns focus to",
  );
  assert.match(source, /if \(!menuOpen\) return;/, "the listener runs only while open");
  assert.match(source, /event\.key !== "Escape"/, "the handler must key on Escape");
  assert.match(
    source,
    /setMenuOpen\(false\);\s*menuButtonRef\.current\?\.focus\(\);/,
    "Escape must close the panel and refocus the button",
  );
  assert.match(
    source,
    /window\.addEventListener\("keydown", handleKeyDown\)/,
    "the listener must ride the window so focus anywhere closes it",
  );
  assert.match(
    source,
    /return \(\) => window\.removeEventListener\("keydown", handleKeyDown\);/,
    "the listener must come off on close and unmount",
  );
});

test("a closed panel is out of the keyboard order, not merely see-through", () => {
  assert.ok(panel, "the panel exists");
  assert.match(
    panel.tag,
    /hidden=\{!menuOpen\}/,
    "the hidden attribute removes the closed panel from the page",
  );
  assert.doesNotMatch(
    panel.tag,
    /opacity-0|pointer-events-none|invisible|max-h-0/,
    "a painted-over panel still takes focus; use hidden",
  );
});

test("the panel appears instantly and the chrome keeps its motion", () => {
  assert.ok(panel, "the panel exists");
  const inner = source.slice(panel.end, source.indexOf("</nav>", panel.end));
  for (const pattern of [/motion\./, /animate-/, /transition/, /duration-/]) {
    assert.doesNotMatch(
      `${panel.tag}${inner}`,
      pattern,
      "the panel must show and hide with no animation",
    );
  }
  assert.match(source, /<motion\.header/, "the header keeps its entrance");
  assert.match(source, /href="\/"/, "the v1 pill stays");
  assert.match(source, /v1 →/, "the v1 pill keeps its label");
  assert.match(source, /href="#top"/, "the brand anchor stays");
});

test("the desktop nav stays inline at lg and hidden below it", () => {
  assert.match(
    source,
    /<nav aria-label="v2 sections" className="hidden items-center gap-7 lg:flex">/,
    "the inline nav must keep its hidden/lg:flex classes",
  );
});
