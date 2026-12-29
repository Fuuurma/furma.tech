import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as contactMailto from "../src/lib/contact-mailto.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const v2Contact = read("src/components/v2/V2Contact.tsx");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

const mailtoImport = v2Contact.match(
  /import\s*\{[^}]*\}\s*from\s*"@\/lib\/contact-mailto"/,
)?.[0];

const errorRecovery = between(v2Contact, "{state.error ? (", "</form>");
const invalidateHelper = between(
  v2Contact,
  "function invalidateCopy",
  "function handleFieldChange",
);
const fieldChange = between(
  v2Contact,
  "function handleFieldChange",
  "function handleCopyLetter",
);
const copyHandler = between(
  v2Contact,
  "function handleCopyLetter",
  "return (",
);

test("V2Contact reuses the shared mailto and clipboard helpers", () => {
  assert.ok(
    mailtoImport,
    "V2Contact must import from @/lib/contact-mailto",
  );
  for (const name of [
    "contactDraftMailto",
    "contactDraftPlainText",
    "contactLetterDraft",
    "createContactCopyHandoff",
    "updateContactLetter",
  ]) {
    assert.match(
      mailtoImport,
      new RegExp(`\\b${name}\\b`),
      `${name} must come from the shared module, not a local reimplementation`,
    );
  }
  assert.match(v2Contact, /useState\(\(\) => createContactCopyHandoff\(\)\)/);
  assert.match(v2Contact, /copyHandoff\.copy\(draft,/);
  assert.doesNotMatch(
    v2Contact,
    /navigator\.clipboard|writeText|mailto:\$\{/,
    "mailto encoding and clipboard writes belong to contact-mailto.ts",
  );
});

test("the letter stays controlled so recovery always carries the latest edits", () => {
  assert.match(v2Contact, /useState<ContactLetter>/);
  assert.match(v2Contact, /const draft = contactLetterDraft\(letter\)/);
  for (const field of ["name", "email", "message"]) {
    assert.match(
      v2Contact,
      new RegExp(`value=\\{letter\\.${field}\\}`),
      `${field} must be a controlled value, not an uncontrolled input`,
    );
    assert.match(
      v2Contact,
      new RegExp(
        `onChange=\\{\\(e\\) => handleFieldChange\\("${field}", e\\.target\\.value\\)\\}`,
      ),
      `${field} edits must carry the typed value into the letter`,
    );
  }
  assert.match(
    v2Contact,
    /setLetter\(\(current\) => updateContactLetter\(current, field, value\)\)/,
  );
  assert.doesNotMatch(
    v2Contact,
    /setDraft\(/,
    "the recovery draft must not be a snapshot written at submit time",
  );
});

test("a failed submit offers an email link and a copy button beside the alert", () => {
  const alertAt = errorRecovery.indexOf('role="alert"');
  const groupAt = errorRecovery.indexOf('role="group"');
  assert.ok(alertAt >= 0, "the error keeps its assertive alert");
  assert.ok(groupAt > alertAt, "the recovery region sits beside the alert");
  assert.match(errorRecovery, /aria-label=/);

  const emailLink = between(errorRecovery, "<a", ">");
  assert.match(emailLink, /href=\{contactDraftMailto\(draft\)\}/);
  assert.match(errorRecovery, /Open in email app/);
  assert.doesNotMatch(
    emailLink,
    /onClick|type="submit"/,
    "the email link navigates; it never resubmits the form",
  );

  const copyButton = between(errorRecovery, "<button", "</button>");
  assert.match(copyButton, /type="button"/);
  assert.match(copyButton, /onClick=\{handleCopyLetter\}/);
  assert.match(copyButton, /Copy letter/);

  assert.match(copyHandler, /setCopyState\(\{ kind: "idle" }\)/);
  assert.match(copyHandler, /copyHandoff\.copy\(draft,/);
  assert.match(copyHandler, /outcome\.kind/);
  assert.doesNotMatch(
    copyHandler,
    /submitContactForm|action\(|requestSubmit|setState\(/,
    "copying the letter must never retry delivery or claim it was sent",
  );
});

test("copy feedback acknowledges only a settled copied outcome", () => {
  assert.match(errorRecovery, /role="status"/);
  assert.match(errorRecovery, /aria-live="polite"/);
  assert.match(errorRecovery, /copyState\.kind === "copied"/);
  assert.match(errorRecovery, /Letter copied\./);
  assert.match(errorRecovery, /copyState\.kind === "manual"/);
  assert.doesNotMatch(
    errorRecovery,
    /kind === "idle" && "[^"]*copied/i,
    "idle feedback must not announce a copy that never settled",
  );
});

test("a manual clipboard outcome reveals the plain-text letter", () => {
  const manual = between(
    errorRecovery,
    'copyState.kind === "manual" ? (',
    ") : null}",
  );
  assert.match(manual, /<textarea/);
  assert.match(manual, /readOnly/);
  assert.match(manual, /value=\{contactDraftPlainText\(draft\)\}/);
  assert.match(
    manual,
    /onFocus=\{\(event\) => event\.currentTarget\.select\(\)\}/,
  );
  assert.match(errorRecovery, /htmlFor="v2-contact-copy-manual"/);
  assert.match(errorRecovery, /id="v2-contact-copy-manual"/);
});

test("draft edits invalidate pending copy feedback like the v1 contract", () => {
  assert.match(invalidateHelper, /copyHandoff\.invalidate\(\)/);
  assert.match(invalidateHelper, /setCopyState\(\{ kind: "idle" }\)/);
  assert.match(fieldChange, /invalidateCopy\(\)/);
  assert.match(
    v2Contact,
    /useEffect\(\(\) => \(\) => copyHandoff\.invalidate\(\), \[copyHandoff\]\)/,
    "unmounting invalidates pending copy outcomes",
  );
  assert.equal(
    (v2Contact.match(/copyHandoff\.copy\(/g) ?? []).length,
    1,
    "clipboard writes happen only from the explicit copy activation",
  );
});

test("form semantics stay intact for the server action", () => {
  assert.match(v2Contact, /<form action=\{action\}/);
  for (const [id, name] of [
    ["v2-name", "name"],
    ["v2-email", "email"],
    ["v2-message", "message"],
  ]) {
    assert.match(v2Contact, new RegExp(`id="${id}"`));
    assert.match(v2Contact, new RegExp(`name="${name}"`));
  }
  assert.match(errorRecovery, /v2-field-error|v2-link-line|v2-label/);
});

test("the recovery draft follows edits made after a failed submit", () => {
  let letter: contactMailto.ContactLetter = {
    name: "Ada Lovelace",
    email: "ada@example.com",
    message: "first draft — private-token-123",
  };
  const failedDraft = contactMailto.contactLetterDraft(letter);
  assert.match(
    decodeURIComponent(contactMailto.contactDraftMailto(failedDraft)),
    /private-token-123/,
  );

  letter = contactMailto.updateContactLetter(letter, "name", "Grace Hopper");
  letter = contactMailto.updateContactLetter(
    letter,
    "message",
    "edited & final 🚀",
  );
  const latestDraft = contactMailto.contactLetterDraft(letter);
  const latestPlain = contactMailto.contactDraftPlainText(latestDraft);
  assert.match(latestPlain, /Grace Hopper/);
  assert.match(latestPlain, /edited & final 🚀/);
  assert.doesNotMatch(latestPlain, /private-token-123|Ada Lovelace/);

  const params = new URL(
    contactMailto.contactDraftMailto(latestDraft),
  ).searchParams;
  assert.equal(params.get("body"), contactMailto.contactDraftBody(latestDraft));
});

test("a second submit in the same tick is ignored while one is in flight", () => {
  const component = between(
    v2Contact,
    "export function V2Contact()",
    "function handleCopyLetter() {",
  );
  assert.match(
    component,
    /const submittingRef = useRef\(false\)/,
    "V2Contact must track in-flight submission with a ref",
  );

  const submitHandler = between(
    v2Contact,
    "function handleSubmit(e: React.FormEvent<HTMLFormElement>) {",
    "function handleCopyLetter() {",
  );
  const guard = submitHandler.indexOf("if (submittingRef.current)");
  const prevent = submitHandler.indexOf("e.preventDefault()");
  const arm = submitHandler.indexOf("submittingRef.current = true");
  assert.ok(guard >= 0, "handleSubmit must check the in-flight ref");
  assert.ok(
    prevent > guard,
    "duplicate submit must be prevented before dispatch",
  );
  assert.ok(arm > prevent, "ref must be armed before the action runs");

  assert.match(v2Contact, /onSubmit=\{handleSubmit\}/);

  const reset = v2Contact.indexOf("submittingRef.current = false");
  assert.ok(reset >= 0, "submittingRef must reset when the submission settles");
  const resetEffect = between(
    v2Contact,
    "submittingRef.current = false",
    "function invalidateCopy()",
  );
  assert.match(
    resetEffect,
    /\}, \[state\]\)/,
    "submittingRef reset must run when the submission settles",
  );
});

function pitchText(source: string): string {
  return source
    .replace(/\{[^}]*\}/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

test("the pitch invites questions about the products, not commissioned work", () => {
  const pitch = between(
    v2Contact,
    "{/* Left — pitch */}",
    "{/* Right — form */}",
  );
  const text = pitchText(pitch);
  const heading = pitchText(between(v2Contact, "<h2", "</h2>"));

  const forHireCopy = [
    /commission/i,
    /for[-\s]?hire/i,
    /let(&apos;|')?s\s+build/i,
    /workshop\s+door/i,
    /product\s+demos/i,
    /partnerships/i,
    /second\s+opinion/i,
    /you(&apos;|')?re\s+shipping/i,
    /what\s+are\s+we\s+building/i,
    /tell\s+us\s+about\s+the\s+problem/i,
  ];
  for (const banned of forHireCopy) {
    assert.doesNotMatch(
      v2Contact,
      banned,
      `V2Contact still carries for-hire copy: ${banned}`,
    );
  }

  assert.match(text, /§04 — Say hello/);
  assert.match(heading, /Say hello\s*\./);
  assert.match(
    text,
    /Ask about a product, report a bug, or say what you think\. One person reads every message\./,
  );
  assert.match(v2Contact, /mailto:hello@furma\.tech/);
  assert.match(v2Contact, />\s*Message \*\s*</);
  assert.match(v2Contact, /placeholder="Write your message…"/);
});
