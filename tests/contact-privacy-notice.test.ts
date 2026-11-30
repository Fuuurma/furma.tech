import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contactFormSchema } from "../src/lib/schemas.ts";
import { submitToProvider } from "../src/lib/contact-provider.ts";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const plasticHome = read("src/components/home/PlasticHome.tsx");
const privacyPage = read("src/app/privacy/page.tsx");
const serverActions = read("src/lib/server-actions.ts");
const contactProvider = read("src/lib/contact-provider.ts");
const v2Contact = read("src/components/v2/V2Contact.tsx");

const VALID_CONTACT = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello — I would like to talk about a collaboration.",
};

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

test("the schema and the action carry no company or newsletter fields", () => {
  assert.equal("company" in contactFormSchema.shape, false);
  assert.equal("newsletter" in contactFormSchema.shape, false);
  const parsed = contactFormSchema.safeParse({
    ...VALID_CONTACT,
    company: "Acme",
    newsletter: true,
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal("company" in parsed.data, false);
    assert.equal("newsletter" in parsed.data, false);
  }
  assert.doesNotMatch(serverActions, /\bcompany\b|\bnewsletter\b/);
  assert.doesNotMatch(contactProvider, /\bcompany\b|\bnewsletter\b/);
});

test("the provider body sends no company or newsletter keys", async () => {
  const original = globalThis.fetch;
  let sentBody: unknown;
  globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
    sentBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ acknowledged: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  try {
    const submission = {
      channel: "contact",
      name: "Ada Lovelace",
      email: "ada@example.com",
      subject: "general",
      interest: "all",
      message: "Hello — I would like to talk about a collaboration.",
      company: "Acme",
      newsletter: true,
    } as Parameters<typeof submitToProvider>[0];
    const result = await submitToProvider(submission, {
      configured: true,
      url: "https://hook.test/inbox",
    });
    assert.equal(result.ok, true);
  } finally {
    globalThis.fetch = original;
  }
  assert.ok(sentBody && typeof sentBody === "object");
  const record = sentBody as Record<string, unknown>;
  assert.deepEqual(Object.keys(record).sort(), [
    "channel",
    "email",
    "interest",
    "message",
    "name",
    "subject",
    "submittedAt",
  ]);
  assert.equal(record.subject, "general");
  assert.equal(typeof record.submittedAt, "string");
});

test("the privacy notice names the fixed subject and the submission time", () => {
  const tldr = between(privacyPage, "TL;DR", "</p>");
  assert.match(tldr, /fixed subject label/);
  assert.match(tldr, /time you sent/);
  assert.match(tldr, /&quot;all&quot;/);

  const section3 = between(
    privacyPage,
    "What your letter sends",
    "Where your letter goes",
  );
  assert.match(section3, /six things/);
  assert.match(section3, /Product interest/);
  assert.match(section3, /&quot;all&quot;/);
  assert.match(section3, /Subject/);
  assert.match(section3, /&quot;general&quot;/);
  assert.match(section3, /fixed/i);
  assert.match(section3, /Submission time/);
  assert.match(section3, /no\s+company\s+field/);
  assert.match(section3, /no\s+newsletter\s+box/);
  assert.doesNotMatch(privacyPage, /five things/);
});

test("the contact hint links to the privacy notice from the form", () => {
  const hint = between(
    plasticHome,
    'id="contact-message-hint"',
    "</p>",
  );
  assert.match(hint, /<Link\b/);
  assert.match(hint, /href="\/privacy"/);
  assert.match(hint, /plastic-facts__link/);
  assert.match(hint, /privacy notice/);
});

test("the three questions stay the only visible input fields", () => {
  const fields = between(
    plasticHome,
    "function ContactFields",
    "const CONTACT_INTEREST_FIELD",
  );
  const inputTags = [...fields.matchAll(/<input\b[^>]*>/g)].map((m) => m[0]);
  const textareaTags = [...fields.matchAll(/<textarea\b[^>]*>/g)].map(
    (m) => m[0],
  );
  assert.equal(inputTags.length, 2);
  assert.equal(textareaTags.length, 1);
  for (const tag of [...inputTags, ...textareaTags]) {
    assert.doesNotMatch(tag, /type="hidden"/);
    assert.doesNotMatch(tag, /type="checkbox"|type="radio"|type="select"/);
  }
  assert.match(fields, /name="name"/);
  assert.match(fields, /name="email"/);
  assert.match(fields, /name="message"/);

  const allInputTags = [...plasticHome.matchAll(/<input\b[^>]*>/g)].map(
    (m) => m[0],
  );
  const hiddenNames = allInputTags
    .filter((tag) => /type="hidden"/.test(tag))
    .map((tag) => tag.match(/name="([^"]+)"/)?.[1])
    .sort();
  assert.deepEqual(hiddenNames, ["interest", "subject"]);
  assert.match(
    plasticHome,
    /<input type="hidden" name="subject" value="general" \/>/,
  );
});

test("v1 and v2 submissions still share the one server action", () => {
  for (const source of [plasticHome, v2Contact]) {
    assert.match(
      source,
      /import\s*{\s*submitContactForm\s*}\s*from\s*"@\/lib\/server-actions"/,
    );
  }
});
