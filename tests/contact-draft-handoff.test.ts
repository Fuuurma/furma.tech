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
const contactFields = between(
  plasticHome,
  "function ContactFields",
  "\n}\n",
);
const contactSlide = between(
  plasticHome,
  "function ContactSlide",
  "function FooterSlide",
);
const copyActions = plasticHome.includes("function ContactCopyActions")
  ? between(plasticHome, "function ContactCopyActions", "function FooterSlide")
  : "";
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
  assert.match(copyActions, /\[copyHandoff\]/);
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
    /\{canRecover && \([\s\S]{0,180}<ContactCopyActions[\s\S]{0,140}key=\{contactDraftBody\(draft\)\}[\s\S]{0,80}draft=\{draft\}/,
    "the copy action sits immediately after the alert and is keyed to the current draft",
  );
  const copyButton = between(copyActions, "<button", "</button>");
  assert.match(copyButton, /type="button"/);
  assert.match(copyButton, /onClick=\{handleCopyLetter\}/);
  assert.match(copyButton, /Copy letter/);

  const handlerStart = copyActions.indexOf("function handleCopyLetter");
  assert.ok(handlerStart >= 0, "handleCopyLetter must exist");
  const handlerEnd = copyActions.indexOf("\n  return (", handlerStart);
  assert.ok(handlerEnd > handlerStart, "handleCopyLetter must precede render");
  const copyHandler = copyActions.slice(handlerStart, handlerEnd);
  assert.match(copyHandler, /copyHandoff\.copy\(draft,/);
  assert.match(copyHandler, /outcome\.kind === "copied"/);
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

test("copy feedback, manual fallback and resets wire to the current letter", () => {
  assert.match(
    plasticHome,
    /import\s*\{[^}]*createContactCopyHandoff[^}]*\}\s*from\s*"@\/lib\/contact-mailto"/,
  );
  assert.match(
    copyActions,
    /useState\(\(\) => createContactCopyHandoff\(\)\)/,
  );
  assert.match(
    copyActions,
    /copyHandoff\.invalidate\(\)[\s\S]{0,80}\[copyHandoff\]/,
    "unmounting the actions invalidates pending copy outcomes",
  );
  assert.equal(
    (contactSlide.match(/copyHandoff\.copy\(/g) ?? []).length,
    1,
    "clipboard writes happen only from the explicit copy activation",
  );
  assert.doesNotMatch(plasticHome, /navigator\.clipboard|writeText/);

  assert.match(
    contactSlide,
    /key=\{contactDraftBody\(draft\)\}/,
    "any edit or topic change remounts the copy actions with fresh feedback",
  );
  assert.match(
    submitBlock,
    /^[\s\S]*?setCanRecover\(false\)[\s\S]*?if \(clientValidation\.errors\)/,
    "a retry hides the recovery actions and their feedback before validation",
  );
  assert.match(writeAnotherBlock, /setCanRecover\(false\)/);

  const copied = between(
    copyActions,
    '{copyState.kind === "copied" && (',
    '{copyState.kind === "manual" && (',
  );
  assert.match(copied, /role="status"/);
  assert.match(copied, /aria-live="polite"/);
  assert.match(copied, /Letter copied\./);
  assert.doesNotMatch(copied, /sent/i);

  const manual = between(
    copyActions,
    '{copyState.kind === "manual" && (',
    "/>",
  );
  assert.match(manual, /<label[\s\S]*?htmlFor="contact-copy-manual"/);
  assert.match(manual, /<textarea[\s\S]*?id="contact-copy-manual"/);
  assert.match(manual, /readOnly/);
  assert.match(manual, /value=\{copyState\.text\}/);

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

test("contactDraftBody is the one plain-text body shared by mailto and copy", () => {
  const contactDraftBody = contactMailto.contactDraftBody;
  assert.equal(typeof contactDraftBody, "function");
  const drafts = [
    {
      name: "Ada Lovelace",
      email: "ada@example.com",
      message: "First line?\nSecond & final — déjà 🚀",
    },
    {
      name: "Grace Hopper",
      email: "grace@example.com",
      message: "Tell me about the compiler.",
      interestName: "QArt",
    },
    {
      name: "A",
      email: "a@b.co",
      message: "Hi",
      interestName: "",
    },
  ];
  for (const draft of drafts) {
    const href = contactMailto.contactDraftMailto(draft);
    assert.ok(href.startsWith("mailto:hello@furma.tech?"));
    const params = new URL(href).searchParams;
    assert.equal(params.get("body"), contactDraftBody(draft));
  }
});

test("edits after a failed attempt hand off the latest letter, project and general reset", async () => {
  const {
    contactDraftBody,
    contactDraftMailto,
    contactLetterDraft,
    updateContactLetter,
    createContactCopyHandoff,
  } = contactMailto as unknown as {
    contactDraftBody: (draft: contactMailto.ContactDraft) => string;
    contactDraftMailto: (draft: contactMailto.ContactDraft) => string;
    contactLetterDraft: (
      letter: contactMailto.ContactLetter,
      project?: { name: string } | null,
    ) => contactMailto.ContactDraft;
    updateContactLetter: (
      letter: contactMailto.ContactLetter,
      field: "name" | "email" | "message",
      value: string,
    ) => contactMailto.ContactLetter;
    createContactCopyHandoff: (
      read: () => { writeText(text: string): Promise<void> } | undefined,
    ) => {
      copy(
        draft: contactMailto.ContactDraft,
        onOutcome: (outcome: { kind: string; text?: string }) => void,
      ): Promise<void>;
      invalidate(): void;
    };
  };
  assert.equal(typeof contactDraftBody, "function");
  assert.equal(typeof contactDraftMailto, "function");
  assert.equal(typeof contactLetterDraft, "function");
  assert.equal(typeof updateContactLetter, "function");
  assert.equal(typeof createContactCopyHandoff, "function");

  const pond = HOME_PROJECTS.find((project) => project.id === "pond");
  const qart = HOME_PROJECTS.find((project) => project.id === "qart");
  assert.ok(pond && qart);

  let letter: contactMailto.ContactLetter = {
    name: "Ada Lovelace",
    email: "ada@example.com",
    message: "First line with private-token-123\nCONFIDENTIAL old paragraph",
  };
  const failedDraft = contactLetterDraft(letter, pond);
  const failedBody = contactDraftBody(failedDraft);
  assert.match(failedBody, /Product: Pond/);
  assert.match(failedBody, /private-token-123/);

  letter = updateContactLetter(letter, "name", "Grace Hopper");
  letter = updateContactLetter(letter, "email", "grace@example.com");
  letter = updateContactLetter(
    letter,
    "message",
    "Première ligne — éàü\nDeuxième ligne & 🚀\nFIN",
  );

  const switchedDraft = contactLetterDraft(letter, qart);
  const switchedBody = contactDraftBody(switchedDraft);
  assert.equal(
    switchedBody,
    "Name: Grace Hopper\nEmail: grace@example.com\nProduct: QArt\n\nPremière ligne — éàü\nDeuxième ligne & 🚀\nFIN",
  );
  const mailto = contactDraftMailto(switchedDraft);
  const params = new URL(mailto).searchParams;
  assert.equal(params.get("subject"), "Furma.tech — QArt");
  assert.equal(params.get("body"), switchedBody);
  for (const removed of [
    "Ada Lovelace",
    "ada@example.com",
    "private-token-123",
    "CONFIDENTIAL",
    "Pond",
  ]) {
    assert.equal(switchedBody.includes(removed), false, `${removed} must be gone`);
    assert.equal(
      (params.get("body") ?? "").includes(removed),
      false,
      `${removed} must not survive mailto encoding`,
    );
  }

  let copied = "";
  const copyOutcomes: unknown[] = [];
  const handoff = createContactCopyHandoff(() => ({
    writeText: async (text) => {
      copied = text;
    },
  }));
  await handoff.copy(switchedDraft, (outcome) => copyOutcomes.push(outcome));
  assert.equal(copied, switchedBody);
  assert.deepEqual(copyOutcomes, [{ kind: "copied", text: switchedBody }]);
  for (const removed of ["Ada Lovelace", "ada@example.com", "private-token-123", "Pond"]) {
    assert.equal(copied.includes(removed), false, `${removed} must not be copied`);
  }

  const generalDraft = contactLetterDraft(letter, undefined);
  const generalBody = contactDraftBody(generalDraft);
  assert.equal(
    generalBody,
    "Name: Grace Hopper\nEmail: grace@example.com\n\nPremière ligne — éàü\nDeuxième ligne & 🚀\nFIN",
  );
  assert.equal(generalBody.includes("Product:"), false);
  assert.equal(generalBody.includes("QArt"), false);
  assert.equal(generalBody.includes("Pond"), false);
  assert.equal(generalBody.includes("Ada Lovelace"), false);
  assert.equal(generalBody.includes("CONFIDENTIAL"), false);

  const cleared = updateContactLetter(letter, "message", "");
  const clearedBody = contactDraftBody(contactLetterDraft(cleared, undefined));
  assert.equal(
    clearedBody,
    "Name: Grace Hopper\nEmail: grace@example.com\n\n",
  );
  assert.equal(clearedBody.includes("Première ligne"), false);
});

test("copy success waits for the clipboard write to resolve", async () => {
  const createContactCopyHandoff = contactMailto.createContactCopyHandoff;
  assert.equal(typeof createContactCopyHandoff, "function");
  const draft = {
    name: "Ada",
    email: "ada@example.com",
    message: "Waiting for the clipboard",
  };
  let settle!: () => void;
  let written = "";
  const outcomes: unknown[] = [];
  const handoff = createContactCopyHandoff(() => ({
    writeText: (text: string) => {
      written = text;
      return new Promise<void>((resolve) => {
        settle = resolve;
      });
    },
  }));
  const pending = handoff.copy(draft, (outcome) => outcomes.push(outcome));
  assert.equal(written, contactMailto.contactDraftBody(draft));
  assert.deepEqual(outcomes, [], "no success is announced before resolution");
  settle();
  await pending;
  assert.deepEqual(outcomes, [
    { kind: "copied", text: contactMailto.contactDraftBody(draft) },
  ]);
});

test("unavailable and rejected clipboard access offer the plain-text letter", async () => {
  const createContactCopyHandoff = contactMailto.createContactCopyHandoff;
  assert.equal(typeof createContactCopyHandoff, "function");
  const draft = {
    name: "Zoë & Co",
    email: "zoe@example.com",
    message: "First line?\nSecond & final — déjà 🚀",
    interestName: "R&D?",
  };
  const body = contactMailto.contactDraftBody(draft);

  const unavailable: unknown[] = [];
  await createContactCopyHandoff(() => undefined).copy(draft, (outcome) =>
    unavailable.push(outcome),
  );
  assert.deepEqual(unavailable, [{ kind: "manual", text: body }]);

  const missingWrite: unknown[] = [];
  await createContactCopyHandoff(() => ({} as never)).copy(draft, (outcome) =>
    missingWrite.push(outcome),
  );
  assert.deepEqual(missingWrite, [{ kind: "manual", text: body }]);

  let attempted = "";
  const rejected: unknown[] = [];
  await createContactCopyHandoff(() => ({
    writeText: (text: string) => {
      attempted = text;
      return Promise.reject(new Error("clipboard denied"));
    },
  })).copy(draft, (outcome) => rejected.push(outcome));
  assert.equal(attempted, body);
  assert.deepEqual(rejected, [{ kind: "manual", text: body }]);

  const thrown: unknown[] = [];
  await createContactCopyHandoff(() => ({
    writeText: () => {
      throw new Error("clipboard blocked");
    },
  })).copy(draft, (outcome) => thrown.push(outcome));
  assert.deepEqual(thrown, [{ kind: "manual", text: body }]);
});

test("late completions for an obsolete letter do not affect a newer one", async () => {
  const createContactCopyHandoff = contactMailto.createContactCopyHandoff;
  assert.equal(typeof createContactCopyHandoff, "function");
  const requests: {
    text: string;
    resolve: () => void;
    reject: (error: Error) => void;
  }[] = [];
  const handoff = createContactCopyHandoff(() => ({
    writeText: (text: string) =>
      new Promise<void>((resolve, reject) => {
        requests.push({ text, resolve, reject });
      }),
  }));
  const firstDraft = {
    name: "Old Name",
    email: "old@example.com",
    message: "Old private text",
    interestName: "Pond",
  };
  const secondDraft = {
    name: "New Name",
    email: "new@example.com",
    message: "New line — Zoë\nSecond",
    interestName: "QArt",
  };
  const events: { attempt: number; outcome: unknown }[] = [];
  const first = handoff.copy(firstDraft, (outcome) =>
    events.push({ attempt: 1, outcome }),
  );
  handoff.invalidate();
  const second = handoff.copy(secondDraft, (outcome) =>
    events.push({ attempt: 2, outcome }),
  );
  assert.equal(requests.length, 2);
  assert.equal(requests[0].text, contactMailto.contactDraftBody(firstDraft));
  assert.equal(requests[1].text, contactMailto.contactDraftBody(secondDraft));

  requests[0].resolve();
  await first;
  await Promise.resolve();
  assert.deepEqual(events, [], "the obsolete resolution must not announce");

  requests[1].reject(new Error("denied"));
  await second;
  assert.deepEqual(events, [
    {
      attempt: 2,
      outcome: {
        kind: "manual",
        text: contactMailto.contactDraftBody(secondDraft),
      },
    },
  ]);

  const third = handoff.copy(firstDraft, (outcome) =>
    events.push({ attempt: 3, outcome }),
  );
  handoff.invalidate();
  requests[2].resolve();
  await third;
  await Promise.resolve();
  assert.equal(events.length, 1, "a retried letter clears the pending copy");
  for (const event of events) {
    assert.equal(
      JSON.stringify(event).includes("Old private text"),
      false,
    );
  }
});

test("PRODUCT-SPEC.md states the current-letter recovery promise within its cap", () => {
  const spec = read("PRODUCT-SPEC.md");
  const contact = between(spec, "- **Contact**", "- **Films**");
  assert.match(contact, /current letter/i);
  assert.match(contact, /email/i);
  assert.match(contact, /cop(?:y|ied)/i);
  assert.match(contact, /never before/i);
  const lines = spec.split("\n").length - (spec.endsWith("\n") ? 1 : 0);
  assert.ok(lines <= 80, `PRODUCT-SPEC.md is ${lines} lines`);
});
