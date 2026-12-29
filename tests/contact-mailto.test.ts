import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  contactDraftMailto,
  earlyLookMessage,
} from "../src/lib/contact-mailto.ts";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

function mailtoParams(href: string): URLSearchParams {
  assert.ok(href.startsWith("mailto:hello@furma.tech?"), href);
  return new URL(href).searchParams;
}

test("contactDraftMailto targets hello@furma.tech with a generic subject when no interest is set", () => {
  const href = contactDraftMailto({
    name: "Ada Lovelace",
    email: "ada@example.com",
    message: "Hello — I would like to talk about a collaboration.",
  });
  const params = mailtoParams(href);
  assert.equal(params.get("subject"), "Furma.tech — message");
  assert.equal(
    params.get("body"),
    "Name: Ada Lovelace\nEmail: ada@example.com\n\nHello — I would like to talk about a collaboration.",
  );
});

test("contactDraftMailto uses the interest name in the subject and a Product body line", () => {
  const href = contactDraftMailto({
    name: "Grace Hopper",
    email: "grace@example.com",
    message: "Tell me about the compiler.",
    interestName: "QArt",
  });
  const params = mailtoParams(href);
  assert.equal(params.get("subject"), "Furma.tech — QArt");
  assert.equal(
    params.get("body"),
    "Name: Grace Hopper\nEmail: grace@example.com\nProduct: QArt\n\nTell me about the compiler.",
  );
});

test("contactDraftMailto percent-encodes spaces, Unicode, ampersands, question marks and newlines", () => {
  const href = contactDraftMailto({
    name: "Zoë & Co",
    email: "zoe@example.com",
    message: "First line?\nSecond & final — déjà 🚀",
    interestName: "R&D?",
  });
  const query = href.slice(href.indexOf("?") + 1);
  assert.equal(query.includes("?"), false, "no raw question mark survives in the query");
  assert.equal(query.split("&").length, 2, "only the subject/body separator ampersand remains");
  assert.ok(query.includes("%20"), "spaces are encoded");
  assert.ok(query.includes("%0A"), "newlines are encoded");
  assert.ok(query.includes("%26"), "ampersands are encoded");
  assert.ok(query.includes("%3F"), "question marks are encoded");
  assert.ok(query.includes("%C3%AB"), "non-ASCII letters are UTF-8 encoded");
  assert.ok(query.includes("%E2%80%94"), "the em dash is UTF-8 encoded");
  assert.ok(query.includes("%F0%9F%9A%80"), "astral characters are UTF-8 encoded");
  const params = mailtoParams(href);
  assert.equal(params.get("subject"), "Furma.tech — R&D?");
  assert.equal(
    params.get("body"),
    "Name: Zoë & Co\nEmail: zoe@example.com\nProduct: R&D?\n\nFirst line?\nSecond & final — déjà 🚀",
  );
});

test("contactDraftMailto treats an empty interest name as no interest", () => {
  const params = mailtoParams(
    contactDraftMailto({
      name: "A",
      email: "a@b.co",
      message: "Hi",
      interestName: "",
    }),
  );
  assert.equal(params.get("subject"), "Furma.tech — message");
  assert.equal(params.get("body"), "Name: A\nEmail: a@b.co\n\nHi");
});

test("earlyLookMessage drafts one editable sentence for a project that is not open", () => {
  assert.equal(
    earlyLookMessage({ name: "Burned" }),
    "Let me know when Burned opens.",
  );
  assert.equal(
    earlyLookMessage({ name: "LinkUp", live: undefined }),
    "Let me know when LinkUp opens.",
  );
});

test("earlyLookMessage stays silent for a live project or no project", () => {
  assert.equal(
    earlyLookMessage({ name: "QArt", live: "https://qart.example.dev" }),
    null,
  );
  assert.equal(earlyLookMessage(null), null);
  assert.equal(earlyLookMessage(undefined), null);
});

test("earlyLookMessage covers exactly the advertised products with no live door", () => {
  const seeded = HOME_PROJECTS.filter(
    (project) => earlyLookMessage(project) !== null,
  ).map((project) => project.id);
  assert.deepEqual(seeded, ["burned", "benxer", "triail", "bloxs", "linkup"]);
  for (const project of HOME_PROJECTS) {
    const expected = project.live
      ? null
      : `Let me know when ${project.name} opens.`;
    assert.equal(earlyLookMessage(project), expected, project.id);
  }
});

test("PlasticHome imports contactDraftMailto and offers it on the error path", () => {
  const source = readFileSync(
    new URL("../src/components/home/PlasticHome.tsx", import.meta.url),
    "utf8",
  );
  assert.match(
    source,
    /import\s*{[^}]*contactDraftMailto[^}]*}\s*from\s*"@\/lib\/contact-mailto"/,
  );
  assert.match(source, /contactDraftMailto\(draft\)/);
  assert.ok(source.includes("Send this as an email instead"));
});
