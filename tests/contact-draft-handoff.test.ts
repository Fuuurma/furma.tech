import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  contactDraftBody,
  contactDraftMailto,
  copyDraftLetter,
  CONTACT_EMAIL,
  type ClipboardWriter,
  type ContactDraft,
  type LetterCopyOutcome,
} from "../src/lib/contact-mailto.ts";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const plasticHome = read("src/components/home/PlasticHome.tsx");
const contactMailto = read("src/lib/contact-mailto.ts");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

const contactFields = between(
  plasticHome,
  "function ContactFields",
  "const CONTACT_INTEREST_FIELD",
);
const contactSlide = between(
  plasticHome,
  "function ContactSlide",
  "function FooterSlide",
);
const updateFieldBlock = between(
  contactSlide,
  "function updateField",
  "function handleCopy",
);
const handleCopyBlock = between(
  contactSlide,
  "function handleCopy",
  "async function handleSubmit",
);
const submitBlock = between(
  contactSlide,
  "async function handleSubmit",
  "function writeAnother",
);
const writeAnotherBlock = between(contactSlide, "function writeAnother", "useEffect");
const formAlert = between(contactSlide, 'status === "error" && (', "</p>");

interface LiveLetter {
  name: string;
  email: string;
  message: string;
  interest: string;
}

function edit(letter: LiveLetter, field: keyof Omit<LiveLetter, "interest">, value: string): LiveLetter {
  return { ...letter, [field]: value };
}

function draftFrom(letter: LiveLetter): ContactDraft {
  return {
    name: letter.name,
    email: letter.email,
    message: letter.message,
    interestName: HOME_PROJECTS.find((p) => p.id === letter.interest)?.name,
  };
}

function mailtoBody(draft: ContactDraft): string {
  const href = contactDraftMailto(draft);
  assert.ok(href.startsWith(`mailto:${CONTACT_EMAIL}?`), href);
  return new URL(href).searchParams.get("body") ?? "";
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function flush(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

test("the base form snapshots the attempted letter; the shipped form derives it from live values", () => {
  assert.doesNotMatch(
    submitBlock,
    /setDraft\(/,
    "the attempted letter must not be frozen into state at submit time",
  );
  assert.match(contactSlide, /const draft: ContactDraft = \{/);
  assert.match(contactSlide, /name: values\.name/);
  assert.match(contactSlide, /email: values\.email/);
  assert.match(contactSlide, /message: values\.message/);
  assert.match(contactSlide, /interestName: interestProject\?\.name/);
  assert.match(contactSlide, /HOME_PROJECTS\.find\(\(p\) => p\.id === interest\)/);
  for (const field of ["name", "email", "message"]) {
    assert.match(contactFields, new RegExp(`value=\\{values\\.${field}\\}`));
    assert.match(
      contactFields,
      new RegExp(`onFieldChange\\("${field}", e\\.target\\.value\\)`),
    );
  }
  assert.match(updateFieldBlock, /setValues\(\(prev\) => \(\{ \.\.\.prev, \[field\]: value \}\)\)/);
  assert.match(updateFieldBlock, /clearFieldError\(field\)/);
});

test("contactDraftBody is the single body behind both the mailto link and plain-text copy", () => {
  assert.match(contactMailto, /export function contactDraftBody\(draft: ContactDraft\): string/);
  const draft: ContactDraft = {
    name: "Zoë & Co",
    email: "zoe@example.com",
    message: "First line?\nSecond & final — déjà 🚀",
    interestName: "R&D?",
  };
  const expected =
    "Name: Zoë & Co\nEmail: zoe@example.com\nProduct: R&D?\n\nFirst line?\nSecond & final — déjà 🚀";
  assert.equal(contactDraftBody(draft), expected);
  assert.equal(mailtoBody(draft), expected);
  assert.equal(
    new URL(contactDraftMailto(draft)).searchParams.get("subject"),
    "Furma.tech — R&D?",
  );
});

test("a failed letter edited after delivery hands off the latest fields, not the attempt", () => {
  let letter: LiveLetter = {
    name: "Ada",
    email: "ada@old.example",
    message: "Confidential draft line.\nPlease build X.",
    interest: "pond",
  };
  const attempted = draftFrom(letter);
  assert.match(contactDraftBody(attempted), /Confidential draft line/);
  assert.match(contactDraftBody(attempted), /ada@old\.example/);

  letter = edit(letter, "name", "Ada Lovelace");
  letter = edit(letter, "email", "ada@new.example");
  letter = edit(letter, "message", "Please build X.");
  const afterEdits = draftFrom(letter);
  assert.equal(
    contactDraftBody(afterEdits),
    "Name: Ada Lovelace\nEmail: ada@new.example\nProduct: Pond\n\nPlease build X.",
  );
  assert.equal(mailtoBody(afterEdits), contactDraftBody(afterEdits));
  assert.doesNotMatch(contactDraftBody(afterEdits), /Confidential|ada@old\.example/);

  letter = edit(letter, "message", "Please build X — déjà vu?\nSecond line 🚀");
  const unicode = draftFrom(letter);
  const expected =
    "Name: Ada Lovelace\nEmail: ada@new.example\nProduct: Pond\n\nPlease build X — déjà vu?\nSecond line 🚀";
  assert.equal(contactDraftBody(unicode), expected);
  assert.equal(mailtoBody(unicode), expected);

  letter = { ...letter, interest: "qart" };
  const switched = draftFrom(letter);
  assert.equal(
    contactDraftBody(switched),
    "Name: Ada Lovelace\nEmail: ada@new.example\nProduct: QArt\n\nPlease build X — déjà vu?\nSecond line 🚀",
  );
  assert.doesNotMatch(contactDraftBody(switched), /Product: Pond/);
  assert.equal(mailtoBody(switched), contactDraftBody(switched));

  letter = { ...letter, interest: "all" };
  const general = draftFrom(letter);
  assert.equal(
    contactDraftBody(general),
    "Name: Ada Lovelace\nEmail: ada@new.example\n\nPlease build X — déjà vu?\nSecond line 🚀",
  );
  assert.doesNotMatch(contactDraftBody(general), /Product:/);
  assert.equal(mailtoBody(general), contactDraftBody(general));
});

test("clearing a field and switching every topic keeps one current draft", () => {
  let letter: LiveLetter = {
    name: "Ada Lovelace",
    email: "ada@new.example",
    message: "A letter",
    interest: "qart",
  };
  letter = edit(letter, "name", "");
  assert.equal(
    contactDraftBody(draftFrom(letter)),
    "Name: \nEmail: ada@new.example\nProduct: QArt\n\nA letter",
  );
  letter = edit(letter, "email", "");
  assert.equal(
    contactDraftBody(draftFrom(letter)),
    "Name: \nEmail: \nProduct: QArt\n\nA letter",
  );
  letter = edit(letter, "message", "");
  assert.equal(
    contactDraftBody(draftFrom(letter)),
    "Name: \nEmail: \nProduct: QArt\n\n",
  );
  for (const project of HOME_PROJECTS) {
    const draft = draftFrom({ ...letter, interest: project.id });
    assert.equal(draft.interestName, project.name);
    assert.ok(contactDraftBody(draft).includes(`Product: ${project.name}`));
    assert.equal(
      new URL(contactDraftMailto(draft)).searchParams.get("subject"),
      `Furma.tech — ${project.name}`,
    );
  }
  const general = draftFrom({ ...letter, interest: "all" });
  assert.equal(general.interestName, undefined);
  assert.equal(
    new URL(contactDraftMailto(general)).searchParams.get("subject"),
    "Furma.tech — message",
  );
});

test("an unavailable clipboard offers the labelled, selectable read-only letter", () => {
  const outcomes: Array<LetterCopyOutcome | null> = [];
  const draft = draftFrom({
    name: "Ada",
    email: "ada@new.example",
    message: "Latest letter",
    interest: "all",
  });
  copyDraftLetter(draft, undefined, () => true, (outcome) => outcomes.push(outcome));
  assert.deepEqual(outcomes, ["manual"]);
  assert.match(plasticHome, /Select and copy this letter/);
  assert.match(plasticHome, /htmlFor="contact-copy-text"/);
  assert.match(plasticHome, /id="contact-copy-text"/);
  assert.match(plasticHome, /readOnly/);
  assert.match(plasticHome, /value=\{contactDraftBody\(draft\)\}/);
  assert.match(plasticHome, /onFocus=\{\(e\) => e\.currentTarget\.select\(\)\}/);
});

test("rejected clipboard access falls back without copying or retrying delivery", () => {
  const draft = draftFrom({
    name: "Ada",
    email: "ada@new.example",
    message: "Latest letter",
    interest: "all",
  });
  const outcomes: Array<LetterCopyOutcome | null> = [];
  const rejecting = fakeClipboard(async () => {
    throw new Error("permission denied");
  });
  copyDraftLetter(draft, rejecting, () => true, (outcome) => outcomes.push(outcome));
  const throwing = fakeClipboard(() => {
    throw new Error("unavailable");
  });
  copyDraftLetter(draft, throwing, () => true, (outcome) => outcomes.push(outcome));
  return flush().then(() => {
    assert.deepEqual(outcomes, ["manual", "manual"]);
    assert.doesNotMatch(handleCopyBlock, /submitContactForm|handleSubmit/);
    assert.match(plasticHome, /onClick=\{handleCopy\}/);
  });
});

function fakeClipboard(write: (text: string) => Promise<void>): ClipboardWriter {
  return { writeText: write };
}

test("copy success is announced politely only after the write resolves, never as sent", async () => {
  const pending = deferred<void>();
  let written = "";
  const clipboard = fakeClipboard((text) => {
    written = text;
    return pending.promise;
  });
  const draft = draftFrom({
    name: "Zoë",
    email: "zoe@new.example",
    message: "First line?\nSecond — déjà 🚀",
    interest: "pond",
  });
  const expected =
    "Name: Zoë\nEmail: zoe@new.example\nProduct: Pond\n\nFirst line?\nSecond — déjà 🚀";
  const outcomes: Array<LetterCopyOutcome | null> = [];
  copyDraftLetter(draft, clipboard, () => true, (outcome) => outcomes.push(outcome));
  assert.equal(written, expected);
  assert.deepEqual(outcomes, [], "no feedback before the clipboard promise settles");
  pending.resolve();
  await pending.promise;
  await flush();
  assert.deepEqual(outcomes, ["copied"]);

  const announcement = between(contactSlide, 'role="status"', "</p>");
  assert.match(announcement, /aria-live="polite"/);
  assert.match(announcement, /Letter copied to your clipboard\./);
  assert.doesNotMatch(announcement, /sent/i);
  const statusBlock = between(
    plasticHome,
    'copyStatus === "copied"',
    'copyStatus === "manual"',
  );
  assert.match(statusBlock, /role="status"/);
  assert.match(statusBlock, /Letter copied to your clipboard\./);
  assert.doesNotMatch(handleCopyBlock, /outcome: "copied"/);
});

test("a late clipboard result after an edit or retry cannot change a newer letter", async () => {
  for (const interruption of ["edit", "retry"]) {
    const pending = deferred<void>();
    const clipboard = fakeClipboard(() => pending.promise);
    const outcomes: Array<LetterCopyOutcome | null> = [];
    let current = true;
    copyDraftLetter(
      draftFrom({
        name: "Ada",
        email: "ada@new.example",
        message: "Obsolete letter",
        interest: "all",
      }),
      clipboard,
      () => current,
      (outcome) => outcomes.push(outcome),
    );
    current = false;
    pending.resolve();
    await pending.promise;
    await flush();
    assert.deepEqual(
      outcomes,
      [null],
      `${interruption} invalidates the pending letter before it settles`,
    );
  }
  assert.match(updateFieldBlock, /copyGeneration\.current \+= 1/);
  assert.match(updateFieldBlock, /setCopyFeedback\(null\)/);
  assert.match(submitBlock, /copyGeneration\.current \+= 1/);
  assert.match(submitBlock, /setCopyFeedback\(null\)/);
  assert.match(
    contactSlide,
    /generation === copyGeneration\.current && capturedInterest === interest/,
  );
  assert.match(
    contactSlide,
    /copyFeedback\?\.interest === interest \? copyFeedback\.outcome : null/,
  );
  assert.match(contactSlide, /lastCopyInterest !== interest/);
  assert.match(contactSlide, /setLastCopyInterest\(interest\)/);
  assert.match(between(contactSlide, "lastCopyInterest !== interest", "const [focusRequest"), /setCopyFeedback\(null\)/);
  assert.doesNotMatch(contactSlide, /useEffect\(\(\) => \{[\s\S]{0,120}copyGeneration/);
});

test("recovery lives in the focused alert after a failed delivery, with the copy button next", () => {
  assert.match(formAlert, /ref=\{alertRef\}/);
  assert.match(formAlert, /role="alert"/);
  assert.match(formAlert, /tabIndex=\{-1\}/);
  assert.match(formAlert, /deliveryFailed && \(/);
  assert.match(formAlert, /contactDraftMailto\(draft\)/);
  assert.match(formAlert, /Send this as an email instead/);
  assert.ok(formAlert.indexOf("<a") >= 0, "the email link is inside the alert");

  const alertStart = contactSlide.indexOf('status === "error" && (');
  const alertEnd = contactSlide.indexOf("</p>", alertStart) + "</p>".length;
  const copyButton = contactSlide.indexOf("<button", alertEnd);
  const gap = contactSlide.slice(alertEnd, copyButton);
  assert.match(gap, /deliveryFailed/);
  assert.doesNotMatch(gap, /Send message|<p/);
  const openTag = contactSlide.slice(copyButton, contactSlide.indexOf(">", copyButton) + 1);
  assert.match(openTag, /type="button"/);
  assert.match(openTag, /onClick=\{handleCopy\}/);
  assert.match(contactSlide, /Copy letter/);
  assert.match(
    contactSlide,
    /type="button"\s+onClick=\{handleCopy\}/,
    "the copy control is a real button, not a submit",
  );

  assert.equal(
    (submitBlock.match(/setDeliveryFailed\(true\)/g) ?? []).length,
    2,
    "a failed provider result and a thrown submission each expose recovery",
  );
  const clientBranch = between(
    submitBlock,
    "if (clientValidation.errors)",
    'setStatus("sending")',
  );
  assert.doesNotMatch(clientBranch, /setDeliveryFailed\(true\)/);
  assert.match(clientBranch, /setFocusRequest\(focusRequestForFieldErrors\(errors\)\)/);
  assert.doesNotMatch(handleCopyBlock, /setDeliveryFailed/);
});

test("success, reset and retry clear recovery and keep draft data in memory", () => {
  const successBranch = between(submitBlock, "if (!result.success)", "} catch {");
  const catchBranch = submitBlock.slice(submitBlock.indexOf("} catch {"));
  assert.match(successBranch, /setStatus\("sent"\)/);
  assert.match(successBranch, /setDeliveryFailed\(false\)/);
  assert.match(successBranch, /setValues\(EMPTY_CONTACT_VALUES\)/);
  assert.doesNotMatch(catchBranch, /setStatus\("sent"\)/);
  assert.match(catchBranch, /setDeliveryFailed\(true\)/);
  assert.match(submitBlock, /setDeliveryFailed\(false\)/);
  assert.match(writeAnotherBlock, /setDeliveryFailed\(false\)/);
  assert.match(writeAnotherBlock, /setCopyFeedback\(null\)/);
  assert.match(writeAnotherBlock, /setValues\(EMPTY_CONTACT_VALUES\)/);
  assert.doesNotMatch(submitBlock, /localStorage|sessionStorage|console\.(log|info)/);
  assert.doesNotMatch(contactMailto, /localStorage|sessionStorage|console\.(log|info)/);
  assert.equal(CONTACT_EMAIL, "hello@furma.tech");
  assert.match(plasticHome, /mailto:\$\{CONTACT_EMAIL\}/);
});
