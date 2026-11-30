import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const CASES = [
  {
    path: "src/app/portfolio/pond/page.tsx",
    id: "pond",
    description:
      "Pond is in development. Write if you want to ask where the capture-and-plan loop stands.",
    label: "Write about Pond",
  },
  {
    path: "src/app/portfolio/qart/page.tsx",
    id: "qart",
    description:
      "QArt is in development. Write if you want to ask where the scannability work stands.",
    label: "Write about QArt",
  },
  {
    path: "src/app/portfolio/bloxs/page.tsx",
    id: "bloxs",
    description:
      "Bloxs is a prototype. Write if you want to ask about the catalogue or its provenance work.",
    label: "Write about Bloxs",
  },
  {
    path: "src/app/portfolio/putarenfe/page.tsx",
    id: "putarenfe",
    description:
      "The Renfe dashboard is in development. Write if you want to ask where the measurement work stands.",
    label: "Write about Renfe",
  },
] as const;

const BANNED_PROMISES = [
  "Get updates",
  "be told when it opens",
  "see the catalogue when it opens",
];

for (const { path, id, description, label } of CASES) {
  test(`${path} invites a one-off letter, not an update list`, () => {
    const source = read(path);
    assert.match(
      source,
      new RegExp(`primaryHref="/#contact\\?interest=${id}"`),
      `${path} must keep primaryHref="/#contact?interest=${id}"`,
    );
    assert.ok(
      source.includes(`primaryLabel="${label}"`),
      `${path} must carry primaryLabel="${label}"`,
    );
    assert.ok(
      source.includes(`description="${description}"`),
      `${path} must carry the truthful CTA description`,
    );
    for (const phrase of BANNED_PROMISES) {
      assert.ok(
        !source.includes(phrase),
        `${path} still promises "${phrase}" the contact form does not keep`,
      );
    }
  });
}
