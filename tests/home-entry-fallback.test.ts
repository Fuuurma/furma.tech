import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const FALLBACK_PATH = "src/components/home/HomeEntryFallback.tsx";
const fallbackExists = existsSync(new URL(`../${FALLBACK_PATH}`, import.meta.url));
const fallback = fallbackExists ? read(FALLBACK_PATH) : "";
const page = read("src/app/page.tsx");
const home = read("src/components/home/PlasticHome.tsx");

const openingTag = (markup: string) =>
  markup.slice(0, markup.indexOf(">") + 1);
const innerMarkup = (markup: string) =>
  markup.slice(markup.indexOf(">") + 1, markup.lastIndexOf("<"));
const visibleText = (markup: string) =>
  innerMarkup(markup)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const classOf = (markup: string) =>
  openingTag(markup).match(/className="([^"]*)"/)?.[1] ?? "";
const anchorFor = (source: string, href: string) => {
  const escaped = href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(
    new RegExp(`<a[^>]*href="${escaped}"[^>]*>[\\s\\S]*?</a>`),
  );
  assert.ok(match, `<a href="${href}"> must exist`);
  return match[0];
};
const buttonFor = (source: string, handler: string) => {
  const match = source.match(
    new RegExp(`<button[^>]*onClick=\\{${handler}\\}[^>]*>[\\s\\S]*?</button>`),
  );
  assert.ok(match, `<button onClick={${handler}}> must exist`);
  return match[0];
};

test("the home entry point renders the server fallback beside the tour", () => {
  assert.ok(
    fallbackExists,
    `${FALLBACK_PATH} must exist so the first screen works without the tour bundle`,
  );
  assert.match(
    page,
    /import HomeEntryFallback from "@\/components\/home\/HomeEntryFallback"/,
    "page.tsx must import the entry fallback",
  );
  assert.match(
    page,
    /<HomeEntryFallback\s*\/>/,
    "page.tsx must render the entry fallback",
  );
  assert.match(page, /<PlasticHome\s*\/>/, "page.tsx must keep the tour");
});

test("the entry is server markup with real anchors, not handlers", () => {
  assert.doesNotMatch(
    fallback,
    /^["']use client["']/m,
    "the fallback must stay a server component so its HTML ships without JS",
  );
  assert.match(
    fallback,
    /<a[^>]*href="\/portfolio"/,
    "See projects must be a real anchor to /portfolio",
  );
  assert.match(
    fallback,
    /<a[^>]*href="mailto:hello@furma\.tech"/,
    "the studio address must be a real mailto anchor",
  );
  assert.match(fallback, /See projects/, "the projects action keeps its label");
  assert.equal(
    visibleText(anchorFor(fallback, "mailto:hello@furma.tech")),
    "Contact",
    "the no-JS contact link must show the same label as the hydrated control",
  );
  assert.doesNotMatch(
    fallback.replace(/<[^>]*>/g, " "),
    /hello@furma\.tech/,
    "the fallback must not show the email address as the action label",
  );
  assert.match(fallback, /Furma&apos;s own products/, "the entry says whose products these are");
  assert.match(fallback, /furma\.tech/, "the entry carries the studio name");
  assert.doesNotMatch(
    fallback,
    /onClick|onSubmit|useState|useEffect|useRef/,
    "the fallback must work without hydration, so it cannot lean on handlers",
  );
});

test("the entry actions keep the same label and footprint before and after hydration", () => {
  const fallbackProjects = anchorFor(fallback, "/portfolio");
  const heroProjects = buttonFor(home, "onEnterWork");
  const fallbackContact = anchorFor(fallback, "mailto:hello@furma.tech");
  const heroContact = buttonFor(home, "onContact");

  assert.equal(
    visibleText(fallbackProjects),
    visibleText(heroProjects),
    "See projects must read the same in the fallback and the tour",
  );
  assert.equal(
    classOf(fallbackProjects),
    classOf(heroProjects),
    "See projects must keep the same footprint classes across hydration",
  );
  assert.equal(
    visibleText(fallbackContact),
    visibleText(heroContact),
    "Contact must read the same in the fallback and the tour",
  );
  assert.equal(
    classOf(fallbackContact),
    classOf(heroContact),
    "Contact must keep the same footprint classes across hydration",
  );
});

test("the fallback actions hand focus to the same tour action on mount", () => {
  assert.match(
    openingTag(anchorFor(fallback, "/portfolio")),
    /\bdata-entry-action="projects"/,
  );
  assert.match(
    openingTag(anchorFor(fallback, "mailto:hello@furma.tech")),
    /\bdata-entry-action="contact"/,
  );
  assert.match(
    openingTag(buttonFor(home, "onEnterWork")),
    /\bdata-entry-action="projects"/,
  );
  assert.match(
    openingTag(buttonFor(home, "onContact")),
    /\bdata-entry-action="contact"/,
  );
  const at = home.indexOf('getElementById("home-entry-fallback")');
  assert.notEqual(at, -1, "the target-state lookup must exist");
  const handoff = home.slice(Math.max(0, at - 400), at + 1400);
  assert.match(
    handoff,
    /dataset\.entryAction/,
    "the handoff must read the focused fallback action",
  );
  assert.match(
    handoff,
    /\[data-entry-action=/,
    "the handoff must find the matching tour action",
  );
  assert.match(
    handoff,
    /\.focus\(/,
    "the handoff must focus the matching tour action",
  );
});

test("the fallback claims no contact fragment id", () => {
  for (const pattern of [
    /id="contact"/,
    /id='contact'/,
    /id=\{["'`]contact["'`]\}/,
    /id=\{["'`]contact[?"']/,
  ]) {
    assert.doesNotMatch(
      fallback,
      pattern,
      "the tour's contact section keeps the one #contact id",
    );
  }
  assert.match(
    home,
    /section\.type === "contact"[\s\S]{0,120}?"contact"/,
    "the tour must keep owning the contact fragment id",
  );
});

test("the mounted tour owns a single hydration handoff", () => {
  assert.match(
    home,
    /getElementById\("home-entry-fallback"\)/,
    "the tour must find the server fallback by its stable id",
  );
  assert.match(
    home,
    /fallback\.hidden = true/,
    "the handoff must hide the fallback",
  );
  assert.match(
    home,
    /^\s+inert\s*$/m,
    "the tour ships inert so pre-hydration tab order stops at the fallback",
  );
  assert.match(
    home,
    /aria-hidden="true"/,
    "the tour ships hidden from assistive tech until the handoff flips",
  );
  assert.match(
    home,
    /removeAttribute\("inert"\)/,
    "the handoff must lift the tour's inert gate on mount",
  );
  assert.match(
    home,
    /removeAttribute\("aria-hidden"\)/,
    "the handoff must restore the tour to the accessibility tree",
  );
});

test("the handoff leaves the React-owned fallback in the document", () => {
  assert.doesNotMatch(home, /fallback\.remove\(\)/);
});

test("a reader focused on the fallback keeps a reachable place", () => {
  const at = home.indexOf('getElementById("home-entry-fallback")');
  assert.notEqual(at, -1, "the handoff lookup must exist");
  const handoff = home.slice(Math.max(0, at - 400), at + 1400);
  assert.match(
    handoff,
    /activeElement/,
    "the handoff must notice focus inside the fallback",
  );
  assert.match(
    handoff,
    /\.focus\(/,
    "the handoff must move focus into the tour instead of stranding it",
  );
});
