import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as contactMailto from "../src/lib/contact-mailto.ts";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

const plasticHome = read("src/components/home/PlasticHome.tsx");
const contactMailtoSource = read("src/lib/contact-mailto.ts");
const contactFields = between(plasticHome, "function ContactFields", "\n}\n");
const contactSlide = between(
  plasticHome,
  "function ContactSlide",
  "function FooterSlide",
);
const copyActions = between(
  plasticHome,
  "function ContactCopyActions",
  "function FooterSlide",
);
const fieldChangeBlock = between(
  contactSlide,
  "function handleFieldChange",
  "async function handleSubmit",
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
const formAlert = between(
  contactSlide,
  'status === "error" && (',
  "</p>",
);
const applyLinkBlock = between(
  plasticHome,
  "const applyContactLink",
  "applyContactLink();",
);
const earlyLookSeed = between(
  contactSlide,
  "function seedEarlyLook",
  "const seededLetter",
);
const seededLine = between(
  contactSlide,
  "const seededLetter",
  "if (seededLetter !== letter)",
);

const letterDraft = (
  overrides: Partial<contactMailto.ContactDraft> = {},
): contactMailto.ContactDraft => ({
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "First line?\nSecond & final — déjà 🚀",
  ...overrides,
});

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

function controlledCopies() {
  const writes: {
    text: string;
    resolve: () => void;
    reject: (error: Error) => void;
  }[] = [];
  const outcomes: string[] = [];
  const handoff = contactMailto.createContactCopyHandoff(() => ({
    writeText: (text: string) =>
      new Promise<void>((resolve, reject) => {
        writes.push({ text, resolve, reject });
      }),
  }));
  const record = (outcome: contactMailto.ContactCopyOutcome) =>
    outcomes.push(outcome.kind);
  return { handoff, writes, outcomes, record };
}

test("the form wiring keeps the current letter instead of a submit snapshot", () => {
  assert.doesNotMatch(
    contactFields,
    /onChange=\{\(\) => onFieldChange\("name"\)\}/,
    "editing a field must update the letter, not only clear its error",
  );
  assert.match(contactFields, /value=\{letter\.name\}/);
  assert.match(contactFields, /value=\{letter\.email\}/);
  assert.match(contactFields, /value=\{letter\.message\}/);
  for (const field of ["name", "email", "message"]) {
    assert.match(
      contactFields,
      new RegExp(
        `onChange=\\{\\(e\\) => onFieldChange\\("${field}", e\\.target\\.value\\)\\}`,
      ),
      `${field} edits must carry the typed value, including an empty string`,
    );
  }
  assert.match(
    contactSlide,
    /const \[letter, setLetter\] = useState<ContactLetter>/,
  );
  assert.match(
    contactSlide,
    /setLetter\(\(current\) => updateContactLetter\(current, field, value\)\)/,
  );
  assert.match(
    contactSlide,
    /const draft = contactLetterDraft\(letter, interestProject\);/,
  );
  assert.doesNotMatch(
    contactSlide,
    /setDraft\(/,
    "the recovery draft must not be a snapshot written at submit time",
  );
  assert.doesNotMatch(
    plasticHome,
    /interestName\s*:/,
    "interestName comes from the current validated project, not the prior attempt",
  );
});

test("the recovery alert carries the live email link and a copy button that does not resend", () => {
  assert.match(formAlert, /ref=\{alertRef\}/);
  assert.match(formAlert, /role="alert"/);
  assert.match(formAlert, /tabIndex=\{-1\}/);
  assert.match(formAlert, /contactDraftMailto\(draft\)/);
  assert.match(formAlert, /Send this as an email instead/);
  assert.equal((formAlert.match(/<a\b/g) ?? []).length, 1);
  const emailLink = between(formAlert, "<a", ">");
  assert.doesNotMatch(emailLink, /onClick/);
  assert.doesNotMatch(emailLink, /type="submit"/);

  const afterAlert = contactSlide.slice(
    contactSlide.indexOf(formAlert) + formAlert.length,
  );
  assert.match(
    afterAlert,
    /\{canRecover && \([\s\S]{0,180}<ContactCopyActions[\s\S]{0,140}draft=\{draft\}/,
    "the copy action sits immediately after the alert with the current draft",
  );
  assert.doesNotMatch(
    contactSlide,
    /key=\{contactDraftBody\(draft\)\}/,
    "a keyed remount would replace the stable copy guard",
  );

  const copyButton = between(copyActions, "<button", "</button>");
  assert.match(copyButton, /type="button"/);
  assert.match(copyButton, /onClick=\{onCopy\}/);
  assert.match(copyButton, /Copy letter/);

  const handlerStart = contactSlide.indexOf("function handleCopyLetter");
  assert.ok(handlerStart >= 0, "handleCopyLetter must exist");
  const handlerEnd = contactSlide.indexOf("\n  }\n", handlerStart);
  assert.ok(handlerEnd > handlerStart, "handleCopyLetter must be a complete function");
  const copyHandler = contactSlide.slice(handlerStart, handlerEnd);
  assert.match(copyHandler, /copyHandoff\.copy\(draft,/);
  assert.match(copyHandler, /outcome\.kind/);
  assert.doesNotMatch(
    copyHandler,
    /submitContactForm|handleSubmit|formRef|requestSubmit|setStatus\(/,
    "copying the letter must never retry delivery or claim it was sent",
  );
});

test("recovery appears only after a failed delivery or thrown submission", () => {
  const start = submitBlock.indexOf("setCanRecover(false)");
  const validation = submitBlock.indexOf("if (clientValidation.errors)");
  assert.ok(start >= 0 && validation > start);
  const validationBranch = submitBlock.slice(
    validation,
    submitBlock.indexOf('setStatus("sending")'),
  );
  assert.doesNotMatch(
    validationBranch,
    /setCanRecover\(true\)/,
    "initial local validation errors must not expose the recovery actions",
  );
  assert.equal(
    (submitBlock.match(/setCanRecover\(true\)/g) ?? []).length,
    2,
    "only a failed server result and a thrown submission offer recovery",
  );
  const guard = submitBlock.indexOf("if (!result.success)");
  const sent = submitBlock.indexOf('setStatus("sent")');
  const clearedOnSuccess = submitBlock.indexOf(
    "setCanRecover(false)",
    guard,
  );
  assert.ok(
    guard >= 0 && clearedOnSuccess > guard && clearedOnSuccess < sent,
    "success clears recovery before the sent panel can show",
  );
  assert.match(writeAnotherBlock, /setCanRecover\(false\)/);
  const recoveryMarkup = contactSlide.slice(
    contactSlide.indexOf(formAlert) + formAlert.length,
  );
  assert.match(recoveryMarkup, /\{canRecover && \(/);
  assert.equal(
    (plasticHome.match(/Send this as an email instead/g) ?? []).length,
    1,
    "the recovery link belongs only to the error alert",
  );
});

test("copy feedback, manual fallback and resets wire to one stable guard", () => {
  assert.match(
    plasticHome,
    /import\s*\{[^}]*createContactCopyHandoff[^}]*\}\s*from\s*"@\/lib\/contact-mailto"/,
  );
  assert.match(
    contactSlide,
    /useState\(\(\) => createContactCopyHandoff\(\)\)/,
    "the mounted slide owns the stable copy guard",
  );
  assert.doesNotMatch(
    copyActions,
    /createContactCopyHandoff|useState/,
    "the copy actions must not create a fresh guard when they rerender",
  );
  assert.match(
    contactSlide,
    /function invalidateCopy\(\) \{[\s\S]{0,80}copyHandoff\.invalidate\(\)/,
    "one helper invalidates the guard and its feedback",
  );
  assert.match(fieldChangeBlock, /invalidateCopy\(\)/);
  assert.match(submitBlock, /invalidateCopy\(\)/);
  assert.match(writeAnotherBlock, /invalidateCopy\(\)/);
  assert.match(
    contactSlide,
    /useEffect\(\(\) => \{[\s\S]{0,160}copyHandoff\.invalidate\(\)[\s\S]{0,120}\}, \[copyHandoff, interest\]\)/,
    "a topic change invalidates the pending result",
  );
  assert.match(
    contactSlide,
    /useEffect\([\s\S]{0,30}\(\) => \(\) => copyHandoff\.invalidate\(\),[\s\S]{0,20}\[copyHandoff\][\s\S]{0,10}\)/,
    "unmounting invalidates pending copy outcomes",
  );
  assert.equal(
    (contactSlide.match(/copyHandoff\.copy\(/g) ?? []).length,
    1,
    "clipboard writes happen only from the explicit copy activation",
  );
  assert.doesNotMatch(plasticHome, /navigator\.clipboard|writeText/);

  const polite = between(copyActions, 'role="status"', "</p>");
  assert.match(polite, /aria-live="polite"/);
  assert.match(polite, /copyState\.kind === "copied" && "Letter copied\."/);
  assert.doesNotMatch(polite, /sent/i);
  assert.doesNotMatch(
    formAlert,
    /role="status"/,
    "the polite status must stay outside the assertive error alert",
  );

  assert.match(copyActions, /htmlFor="contact-copy-manual"/);
  assert.match(copyActions, /<textarea[\s\S]{0,80}id="contact-copy-manual"/);
  assert.match(copyActions, /readOnly/);
  assert.match(copyActions, /value=\{contactDraftPlainText\(draft\)\}/);
  assert.match(copyActions, /onFocus=\{\(event\) => event\.currentTarget\.select\(\)\}/);
  assert.match(contactSlide, /`mailto:\$\{CONTACT_EMAIL\}`/);
});

test("the letter and copy state stay in memory", () => {
  for (const source of [contactSlide, contactMailtoSource]) {
    assert.doesNotMatch(
      source,
      /localStorage|sessionStorage|indexedDB|console\.|sendBeacon|fetch\(/,
      "draft data must not enter storage, analytics or logs",
    );
  }
  assert.doesNotMatch(
    contactSlide,
    /URLSearchParams|window\.location|location\.hash|history\.|analytics|gtag|posthog/i,
    "draft data must not enter page URLs or analytics",
  );
});

test("mailto and plain text share one subject and body formatter", () => {
  const drafts: contactMailto.ContactDraft[] = [
    letterDraft(),
    letterDraft({ interestName: "QArt", message: "Tell me about the compiler." }),
    letterDraft({ name: "A", email: "a@b.co", message: "Hi", interestName: "" }),
    letterDraft({
      name: "Zoë & Co",
      message: "",
      interestName: "R&D?",
    }),
  ];
  for (const draft of drafts) {
    const params = new URL(contactMailto.contactDraftMailto(draft)).searchParams;
    const plain = contactMailto.contactDraftPlainText(draft);
    const lines = plain.split("\n");
    assert.equal(lines[0], "To: hello@furma.tech");
    assert.equal(lines[1], `Subject: ${params.get("subject")}`);
    assert.equal(
      lines.slice(2).join("\n"),
      `\n${params.get("body")}`,
      "plain text carries the same decoded body as the mailto link",
    );
    assert.equal(
      params.get("body"),
      contactMailto.contactDraftBody(draft),
    );
  }
});

test("edits after a failed attempt hand off the latest letter, project and general reset", async () => {
  assert.equal(typeof contactMailto.contactDraftBody, "function");
  assert.equal(typeof contactMailto.contactDraftMailto, "function");
  assert.equal(typeof contactMailto.contactDraftPlainText, "function");
  assert.equal(typeof contactMailto.contactLetterDraft, "function");
  assert.equal(typeof contactMailto.updateContactLetter, "function");
  assert.equal(typeof contactMailto.createContactCopyHandoff, "function");

  const burned = HOME_PROJECTS.find((project) => project.id === "burned");
  const qart = HOME_PROJECTS.find((project) => project.id === "qart");
  assert.ok(burned && qart);

  let letter: contactMailto.ContactLetter = {
    name: "Ada Lovelace",
    email: "ada@example.com",
    message: "First line with private-token-123\nCONFIDENTIAL old paragraph",
  };
  const failedDraft = contactMailto.contactLetterDraft(letter, burned);
  const failedBody = contactMailto.contactDraftBody(failedDraft);
  assert.match(failedBody, /Product: Burned/);
  assert.match(failedBody, /private-token-123/);

  letter = contactMailto.updateContactLetter(letter, "name", "Grace Hopper");
  letter = contactMailto.updateContactLetter(letter, "email", "grace@example.com");
  letter = contactMailto.updateContactLetter(
    letter,
    "message",
    "Première ligne — éàü\nDeuxième ligne & 🚀\nFIN",
  );

  const switchedDraft = contactMailto.contactLetterDraft(letter, qart);
  const switchedBody = contactMailto.contactDraftBody(switchedDraft);
  assert.equal(
    switchedBody,
    "Name: Grace Hopper\nEmail: grace@example.com\nProduct: QArt\n\nPremière ligne — éàü\nDeuxième ligne & 🚀\nFIN",
  );
  const params = new URL(contactMailto.contactDraftMailto(switchedDraft)).searchParams;
  assert.equal(params.get("subject"), "Furma.tech — QArt");
  assert.equal(params.get("body"), switchedBody);
  for (const removed of [
    "Ada Lovelace",
    "ada@example.com",
    "private-token-123",
    "CONFIDENTIAL",
    "Burned",
  ]) {
    assert.equal(switchedBody.includes(removed), false, `${removed} must be gone`);
    assert.equal(
      (params.get("body") ?? "").includes(removed),
      false,
      `${removed} must not survive mailto encoding`,
    );
    assert.equal(
      contactMailto.contactDraftPlainText(switchedDraft).includes(removed),
      false,
      `${removed} must not survive the plain-text letter`,
    );
  }

  const written: string[] = [];
  const outcomes: string[] = [];
  const handoff = contactMailto.createContactCopyHandoff(() => ({
    writeText: async (text: string) => {
      written.push(text);
    },
  }));
  assert.equal(handoff.copy(switchedDraft, (outcome) => outcomes.push(outcome.kind)), true);
  await flush();
  assert.deepEqual(written, [contactMailto.contactDraftPlainText(switchedDraft)]);
  assert.deepEqual(outcomes, ["copied"]);

  const generalDraft = contactMailto.contactLetterDraft(letter, undefined);
  const generalBody = contactMailto.contactDraftBody(generalDraft);
  assert.equal(
    generalBody,
    "Name: Grace Hopper\nEmail: grace@example.com\n\nPremière ligne — éàü\nDeuxième ligne & 🚀\nFIN",
  );
  assert.equal(generalBody.includes("Product:"), false);
  assert.equal(generalBody.includes("QArt"), false);
  assert.equal(generalBody.includes("Burned"), false);
  assert.equal(generalBody.includes("Ada Lovelace"), false);
  assert.equal(generalBody.includes("CONFIDENTIAL"), false);

  const cleared = contactMailto.updateContactLetter(letter, "message", "");
  const clearedBody = contactMailto.contactDraftBody(
    contactMailto.contactLetterDraft(cleared, undefined),
  );
  assert.equal(
    clearedBody,
    "Name: Grace Hopper\nEmail: grace@example.com\n\n",
  );
  assert.equal(clearedBody.includes("Première ligne"), false);
});

test("one pending copy owns the write, and a blocked copy is never replayed", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  const first = letterDraft();
  const second = letterDraft({ name: "Grace", message: "Second & newer" });
  assert.equal(handoff.copy(first, record), true);
  assert.equal(writes.length, 1);

  handoff.invalidate();
  assert.equal(
    handoff.copy(second, record),
    false,
    "a rapid second click must not start an overlapping write",
  );
  assert.equal(writes.length, 1);

  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, [], "an obsolete settlement announces nothing");
  assert.equal(writes.length, 1, "settling never replays the blocked copy");

  assert.equal(handoff.copy(second, record), true);
  assert.equal(writes.length, 2);
  assert.equal(writes[1].text, contactMailto.contactDraftPlainText(second));
  assert.deepEqual(outcomes, [], "copied is acknowledged only on fulfillment");
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
});

test("a rejection across a retry releases the guard without stale feedback", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  const first = letterDraft();
  const second = letterDraft({ message: "A new failure" });
  assert.equal(handoff.copy(first, record), true);
  handoff.invalidate();
  writes[0].reject(new Error("denied"));
  await flush();
  assert.deepEqual(outcomes, []);

  assert.equal(
    handoff.copy(second, record),
    true,
    "the settled guard permits a new attempt",
  );
  writes[1].reject(new Error("denied again"));
  await flush();
  assert.deepEqual(outcomes, ["manual"]);

  assert.equal(handoff.copy(second, record), true);
  writes[2].resolve();
  await flush();
  assert.deepEqual(outcomes, ["manual", "copied"]);
});

test("an edit that returns the same text still invalidates the pending result", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  const draft = letterDraft();
  assert.equal(handoff.copy(draft, record), true);
  handoff.invalidate();
  assert.equal(handoff.copy(draft, record), false);
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, []);

  assert.equal(handoff.copy(draft, record), true);
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
});

test("a not-open product door seeds one editable sentence into the empty message", () => {
  assert.match(
    plasticHome,
    /import\s*{[^}]*earlyLookMessage[^}]*}\s*from\s*"@\/lib\/contact-mailto"/,
  );
  assert.match(applyLinkBlock, /setContactEarlyLook\(/);
  assert.match(
    applyLinkBlock,
    /earlyLookMessage\(\s*HOME_PROJECTS\.find\(\(project\) => project\.id === location\.interest\),?\s*\)/,
  );
  assert.match(applyLinkBlock, /key: seededAt/);
  assert.match(
    applyLinkBlock,
    /setContactEarlyLook\(null\)/,
    "a non-contact location clears the early-look seed",
  );
  assert.match(contactSlide, /earlyLook: EarlyLookSeed \| null/);
  assert.match(plasticHome, /earlyLook=\{contactEarlyLook\}/);
  assert.ok(
    applyLinkBlock.indexOf("setContactEarlyLook({") <
      applyLinkBlock.indexOf('trackEvent("contact_letter_seeded"'),
    "the location seed is applied before the seed event fires",
  );
});

test("the early-look seed waits for the draft restore and fills only a still-empty message once", () => {
  assert.match(
    contactSlide,
    /const \[seenEarlyLookKey, setSeenEarlyLookKey\] = useState<string \| null>\(null\)/,
  );
  assert.match(earlyLookSeed, /!draftReady/);
  assert.match(earlyLookSeed, /!earlyLook/);
  assert.match(earlyLookSeed, /seenEarlyLookKey === earlyLook\.key/);
  assert.match(earlyLookSeed, /setSeenEarlyLookKey\(earlyLook\.key\)/);
  assert.match(
    earlyLookSeed,
    /earlyLook\.message !== null && letter\.message === ""/,
    "the seed lands only while the merged message is still empty",
  );
  assert.match(
    seededLine,
    /seedShortlist\(\s*seedVerdict\(seedBrief\(seedEarlyLook\(restoredLetter\)\),?\s*\),?\s*\)/,
    "the seed sees the post-draft letter before the carrier inserts",
  );
});

test("missing, throwing and rejected clipboards fall back and permit another attempt", async () => {
  const draft = letterDraft({ interestName: "R&D?" });

  const unavailable: string[] = [];
  const noClipboard = contactMailto.createContactCopyHandoff(() => undefined);
  assert.equal(noClipboard.copy(draft, (outcome) => unavailable.push(outcome.kind)), false);
  assert.deepEqual(unavailable, ["manual"]);
  assert.equal(noClipboard.copy(draft, (outcome) => unavailable.push(outcome.kind)), false);
  assert.deepEqual(
    unavailable,
    ["manual", "manual"],
    "a fallback does not lock the next attempt",
  );

  let attempts = 0;
  const thrown: string[] = [];
  const throwing = contactMailto.createContactCopyHandoff(() => ({
    writeText: () => {
      attempts += 1;
      throw new Error("blocked");
    },
  }));
  assert.equal(throwing.copy(draft, (outcome) => thrown.push(outcome.kind)), false);
  assert.equal(throwing.copy(draft, (outcome) => thrown.push(outcome.kind)), false);
  assert.equal(attempts, 2, "a synchronous throw releases the guard");
  assert.deepEqual(thrown, ["manual", "manual"]);

  const rejected: string[] = [];
  const rejecting = contactMailto.createContactCopyHandoff(() => ({
    writeText: () => Promise.reject(new Error("denied")),
  }));
  assert.equal(rejecting.copy(draft, (outcome) => rejected.push(outcome.kind)), true);
  await flush();
  assert.deepEqual(rejected, ["manual"]);
  assert.equal(rejecting.copy(draft, (outcome) => rejected.push(outcome.kind)), true);
  await flush();
  assert.deepEqual(rejected, ["manual", "manual"]);
});
