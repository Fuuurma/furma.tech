import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseContactLocation } from "../src/lib/contact-link.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

const BASE = new URL("http://localhost:3080");

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const LIVE_PROJECTS = HOME_PROJECTS.filter((project) => project.live);

for (const project of LIVE_PROJECTS) {
  test(`${project.id} case study keeps Play and writes about ${project.id}`, () => {
    const source = read(`src/app${project.href}/page.tsx`);
    const cta = source.match(/<ProjectCTA\b[\s\S]*?\/>/);
    assert.ok(cta, `${project.href} must render a closing ProjectCTA`);

    assert.match(
      source,
      new RegExp(`liveUrlFor\\("${project.id}"\\)`),
      `${project.href} must resolve its live door from the catalogue`,
    );
    assert.match(
      cta[0],
      /primaryHref=\{LIVE\}/,
      `${project.id} must keep primaryHref={LIVE}`,
    );
    assert.match(
      cta[0],
      /primaryLabel="Play[^"]*"/,
      `${project.id} must keep its Play label`,
    );

    const label = cta[0].match(/secondaryLabel="([^"]+)"/);
    assert.ok(label, `${project.id} must name its secondary action`);
    assert.equal(
      label[1],
      `Write about ${project.name}`,
      `${project.id} secondary action must be "Write about ${project.name}"`,
    );

    const href = cta[0].match(/secondaryHref="([^"]+)"/);
    assert.ok(href, `${project.id} must carry a secondary href`);
    const url = new URL(href[1], BASE);
    assert.equal(
      url.origin,
      BASE.origin,
      `${project.id} letter link must stay on the studio origin`,
    );
    assert.equal(
      url.pathname,
      "/",
      `${project.id} letter link must open the home contact section`,
    );
    assert.equal(
      url.search,
      "",
      `${project.id} topic must travel inside the fragment, not the query`,
    );
    assert.equal(
      url.hash,
      `#contact?interest=${project.id}`,
      `${project.id} letter link must carry its canonical contact fragment`,
    );
    assert.deepEqual(
      parseContactLocation(
        { search: url.search, hash: url.hash },
        contactFormSchema.shape.interest,
      ),
      { contact: true, interest: project.id },
      `${project.id} letter link must parse back to its own topic`,
    );
  });
}
