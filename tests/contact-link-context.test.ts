import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  contactLocationUrl,
  parseContactLocation,
} from "../src/lib/contact-link.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const field = contactFormSchema.shape.interest;
const parse = (search: string, hash: string) =>
  parseContactLocation({ search, hash }, field);
const at = (search: string, hash: string) => ({
  pathname: "/",
  search,
  hash,
});

test("a plain contact anchor opens the general letter", () => {
  assert.deepEqual(parse("", "#contact"), {
    contact: true,
    interest: "all",
  });
  assert.deepEqual(parse("?utm=home", "#contact?ref=nav"), {
    contact: true,
    interest: "all",
  });
  assert.deepEqual(parse("?interest=", "#contact"), {
    contact: true,
    interest: "all",
  });
});

test("a tagged contact link carries its project topic", () => {
  for (const id of [
    "tic-tac-toe",
    "gambit-deck",
    "burned",
    "benxer",
    "triail",
    "qart",
    "bloxs",
    "linkup",
    "putarenfe",
  ]) {
    assert.deepEqual(parse("", `#contact?interest=${id}`), {
      contact: true,
      interest: id,
    });
  }
});

test("the legacy query form still tags the letter", () => {
  assert.deepEqual(parse("?interest=burned", "#contact"), {
    contact: true,
    interest: "burned",
  });
  assert.deepEqual(parse("?utm=home&interest=qart", "#contact"), {
    contact: true,
    interest: "qart",
  });
});

test("an explicit fragment topic beats a stale query topic", () => {
  assert.deepEqual(parse("?interest=qart", "#contact?interest=burned"), {
    contact: true,
    interest: "burned",
  });
  assert.deepEqual(parse("?interest=burned", "#contact?interest=bogus"), {
    contact: true,
    interest: "all",
  });
});

test("an invalid topic is the general letter", () => {
  assert.deepEqual(parse("", "#contact?interest=bogus"), {
    contact: true,
    interest: "all",
  });
  assert.deepEqual(parse("?interest=bogus", "#contact"), {
    contact: true,
    interest: "all",
  });
  assert.deepEqual(parse("?interest=aitlas", "#contact"), {
    contact: true,
    interest: "all",
  });
});

test("a non-contact fragment never opens or seeds the letter", () => {
  for (const hash of [
    "#contact-us?interest=burned",
    "#contact-us",
    "#portfolio",
    "#contactx?interest=burned",
    "",
  ]) {
    assert.deepEqual(parse("?interest=burned", hash), {
      contact: false,
      interest: "all",
    });
  }
  assert.deepEqual(parse("?interest=burned", "#other"), {
    contact: false,
    interest: "all",
  });
});

test("the canonical tagged address keeps the topic in the fragment", () => {
  assert.equal(
    contactLocationUrl(at("", "#contact"), {
      contact: true,
      interest: "burned",
    }),
    "/#contact?interest=burned",
  );
  assert.equal(
    contactLocationUrl(at("", "#contact?interest=burned"), {
      contact: true,
      interest: "burned",
    }),
    null,
  );
  assert.equal(
    contactLocationUrl(at("?utm=home", "#contact"), {
      contact: true,
      interest: "qart",
    }),
    "/?utm=home#contact?interest=qart",
  );
});

test("the contact address drops the legacy query copy of the topic", () => {
  assert.equal(
    contactLocationUrl(at("?interest=burned&utm=home", "#contact"), {
      contact: true,
      interest: "burned",
    }),
    "/?utm=home#contact?interest=burned",
  );
  assert.equal(
    contactLocationUrl(at("?interest=burned", "#contact"), {
      contact: true,
      interest: "all",
    }),
    "/#contact",
  );
});

test("leaving the letter strips only the contact address", () => {
  assert.equal(
    contactLocationUrl(at("?utm=home&interest=burned", "#contact?interest=burned"), {
      contact: false,
      interest: "all",
    }),
    "/?utm=home",
  );
  assert.equal(
    contactLocationUrl(at("", "#contact"), {
      contact: false,
      interest: "all",
    }),
    "/",
  );
});

test("unrelated hashes and stray query topics are left alone", () => {
  assert.equal(
    contactLocationUrl(at("?interest=burned", "#contact-us?interest=burned"), {
      contact: false,
      interest: "all",
    }),
    null,
  );
  assert.equal(
    contactLocationUrl(at("?interest=burned", "#portfolio"), {
      contact: false,
      interest: "all",
    }),
    null,
  );
  assert.equal(
    contactLocationUrl(at("?interest=burned", ""), {
      contact: false,
      interest: "all",
    }),
    null,
  );
});

test("a tagged visit decays to a general letter and keeps unrelated params", () => {
  const tagged = at("?utm=home", "#contact?interest=burned");
  assert.deepEqual(
    parseContactLocation(
      { search: tagged.search, hash: tagged.hash },
      field,
    ),
    { contact: true, interest: "burned" },
  );

  const heroUrl = contactLocationUrl(tagged, {
    contact: false,
    interest: "all",
  });
  assert.equal(heroUrl, "/?utm=home");

  const hero = { pathname: "/", search: "?utm=home", hash: "" };
  const contactUrl = contactLocationUrl(hero, {
    contact: true,
    interest: "all",
  });
  assert.equal(contactUrl, "/?utm=home#contact");

  assert.deepEqual(
    parseContactLocation({ search: hero.search, hash: "#contact" }, field),
    { contact: true, interest: "all" },
  );
});

test("the same-tab topic switch rewrites only the fragment topic", () => {
  const first = at("", "#contact?interest=burned");
  const second = contactLocationUrl(first, {
    contact: true,
    interest: "bloxs",
  });
  assert.equal(second, "/#contact?interest=bloxs");
  assert.deepEqual(parse("", "#contact?interest=bloxs"), {
    contact: true,
    interest: "bloxs",
  });
});

test("the home tour keeps one parent-owned contact location", () => {
  const home = read("src/components/home/PlasticHome.tsx");
  assert.match(home, /from "@\/lib\/contact-link"/);
  assert.doesNotMatch(
    home,
    /migrateFragmentInterest|interestFromFragment|readInterestParam|coerceInterest\(/,
  );
  assert.doesNotMatch(home, /startsWith\("#contact"\)/);
  assert.equal(
    home.match(/addEventListener\("hashchange"/g)?.length,
    1,
    "exactly one hashchange reader may exist",
  );
  assert.match(home, /<ContactSlide[^>]*interest=\{contactInterest\}/);
  assert.match(home, /setContactInterest\("all"\)/);
});
