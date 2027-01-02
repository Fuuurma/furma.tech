import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const plasticHome = read("src/components/home/PlasticHome.tsx");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

const focusPlumbing = between(
  plasticHome,
  "const CONTACT_FIELD_ORDER",
  "function ContactSlide",
);
const contactSlide = between(
  plasticHome,
  "function ContactSlide",
  "function FooterSlide",
);
const submitBlock = between(
  contactSlide,
  "async function handleSubmit",
  "function writeAnother",
);
const writeAnotherBlock = between(
  contactSlide,
  "function writeAnother",
  "useEffect",
);
const focusHandoff = between(contactSlide, "useEffect", "\n  return (");
const formAlert = between(
  contactSlide,
  'status === "error" && (',
  "</p>",
);

test("submit outcomes queue an explicit focus request, never a mid-render focus", () => {
  assert.doesNotMatch(submitBlock, /\.focus\(/);
  assert.doesNotMatch(submitBlock, /focusFirstInvalid/);
  assert.doesNotMatch(submitBlock, /statusRef/);
  assert.ok(
    (submitBlock.match(/setFocusRequest\(/g) ?? []).length >= 4,
    "local errors, the server result, a thrown submission and success each queue a request",
  );
});

test("local and server field errors share the first-invalid-field mapping", () => {
  assert.equal(
    (submitBlock.match(/focusRequestForFieldErrors\(/g) ?? []).length,
    2,
    "client validation and the server result must map errors the same way",
  );
  assert.match(focusPlumbing, /CONTACT_FIELD_ORDER\.find/);
  assert.match(focusPlumbing, /\{ kind: "field", field \}/);
  assert.match(focusPlumbing, /\{ kind: "alert" \}/);
});

test("one post-render handoff consumes each request once behind the active-panel guard", () => {
  assert.match(focusHandoff, /\}, \[focusRequest, isActive\]\)/);
  const handled = focusHandoff.indexOf(
    "handledFocusRequest.current = focusRequest",
  );
  const guard = focusHandoff.indexOf("!isActive");
  const firstFocus = focusHandoff.indexOf(".focus(");
  assert.ok(handled >= 0, "each request must be marked handled");
  assert.ok(guard >= 0, "the handoff must check the active panel");
  assert.ok(firstFocus >= 0, "the handoff must move focus");
  assert.ok(
    handled < guard && guard < firstFocus,
    "mark handled, check the active panel, then focus",
  );
});

test("every focus call in the slide lives inside the post-render handoff", () => {
  const all = contactSlide.match(/\.focus\(/g) ?? [];
  const inHandoff = focusHandoff.match(/\.focus\(/g) ?? [];
  assert.ok(all.length > 0, "the slide must move focus somewhere");
  assert.equal(
    all.length,
    inHandoff.length,
    "focus calls belong to the handoff effect only",
  );
});

test("field errors focus the first invalid field only once enabled and described", () => {
  assert.match(focusHandoff, /#contact-\$\{focusRequest\.field\}/);
  assert.match(focusHandoff, /#contact-\$\{focusRequest\.field\}-error/);
  assert.match(focusHandoff, /hasAttribute\("disabled"\)/);
  assert.match(focusHandoff, /alertRef\.current\?\.focus\(\)/);
});

test("delivery failures and thrown submissions focus the form alert", () => {
  assert.match(formAlert, /ref=\{alertRef\}/);
  assert.match(formAlert, /role="alert"/);
  assert.match(formAlert, /tabIndex=\{-1\}/);
  assert.match(submitBlock, /kind: "alert"/);
});

test("the sent panel keeps its post-acknowledgment focus", () => {
  assert.match(submitBlock, /kind: "sent"/);
  assert.match(
    focusHandoff,
    /kind === "sent"[\s\S]*?statusRef\.current\?\.focus\(\)/,
  );
});

test("Write another returns focus to the message through the handoff", () => {
  assert.match(writeAnotherBlock, /setFocusRequest\(\{ kind: "restart" \}\)/);
  assert.doesNotMatch(writeAnotherBlock, /\.focus\(/);
  assert.match(focusHandoff, /kind === "restart"[\s\S]*?#contact-message/);
  assert.match(plasticHome, /id="contact-message"/);
});

test("the email fallback stays inside the alert as the next tab stop", () => {
  assert.match(formAlert, /contactDraftMailto\(draft\)/);
  assert.match(formAlert, /Send this as an email instead/);
});
