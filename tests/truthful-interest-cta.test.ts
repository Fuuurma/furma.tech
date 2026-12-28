import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const CASES = [
  {
    slug: "burned",
    interest: "burned",
    description:
      "Burned is in development. Write if you want to try it early.",
    label: "Write about Burned",
  },
  {
    slug: "benxer",
    interest: "benxer",
    description:
      "Benxer is in development. Write if you want to know when it opens.",
    label: "Write about Benxer",
  },
  {
    slug: "triail",
    interest: "triail",
    description:
      "Triail is in development. Write if you have questions an AI keeps getting wrong.",
    label: "Write about Triail",
  },
  {
    slug: "qart",
    interest: "qart",
    description:
      "QArt is in development. Write if you want to ask where the scannability work stands.",
    label: "Write about QArt",
  },
  {
    slug: "bloxs",
    interest: "bloxs",
    description:
      "Bloxs is a prototype. Write if you want to ask about the catalogue or its provenance work.",
    label: "Write about Bloxs",
  },
  {
    slug: "linkup",
    interest: "linkup",
    description:
      "LinkUp is in development. Write if you want to ask how the rooms work.",
    label: "Write about LinkUp",
  },
  {
    slug: "putarenfe",
    interest: "putarenfe",
    description:
      "The Puta Renfe dashboard is in development. Write if you want to ask where the measurement work stands.",
    label: "Write about Puta Renfe",
  },
];

const BANNED = [
  /Get updates/,
  /be told when it opens/,
  /see the catalogue when it opens/,
];

const read = (slug: string) =>
  readFileSync(
    new URL(`../src/app/portfolio/${slug}/page.tsx`, import.meta.url),
    "utf8",
  );

for (const { slug, interest, description, label } of CASES) {
  test(`${slug} CTA keeps its interest link and asks for a letter`, () => {
    const source = read(slug);
    assert.match(
      source,
      new RegExp(`primaryHref="/#contact\\?interest=${interest}"`),
      `${slug} must keep primaryHref="/#contact?interest=${interest}"`,
    );
    assert.ok(
      source.includes(`description="${description}"`),
      `${slug} must carry the truthful one-off letter description`,
    );
    assert.ok(
      source.includes(`primaryLabel="${label}"`),
      `${slug} must label the CTA "${label}"`,
    );
    for (const banned of BANNED) {
      assert.doesNotMatch(
        source,
        banned,
        `${slug} still promises ${banned}`,
      );
    }
  });
}
