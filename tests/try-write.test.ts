import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  contactLocationUrl,
  parseContactLocation,
} from "../src/lib/contact-link.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";
import type { PortfolioExample } from "../src/lib/portfolio-examples.ts";
import {
  MAX_TRY_WRITE_SLUG_LENGTH,
  buildTryWrite,
  normalizeTryWriteSlug,
  tryWriteForProjectId,
  tryWriteLineForSlug,
} from "../src/lib/try-write.ts";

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

function catalogueExamples(): PortfolioExample[] {
  const source = read("src/lib/portfolio-examples.ts");
  const actions = new Map(
    [...source.matchAll(/^\s+"?([a-z-]+)"?: "([^"]+)"/gm)].map((match) => [
      match[1],
      match[2],
    ]),
  );
  return HOME_PROJECTS.map((project) => ({
    projectId: project.id as PortfolioExample["projectId"],
    projectName: project.name,
    action: actions.get(project.id) ?? "",
    href: `${project.href}#example`,
    next: {
      projectId: null,
      projectName: null,
      action: null,
      href: "/portfolio#examples",
      label: "Back to the examples index",
    },
  }));
}

const CATALOGUE_EXAMPLES = catalogueExamples();

test("the builder names every advertised example from the catalogue", () => {
  assert.equal(CATALOGUE_EXAMPLES.length, HOME_PROJECTS.length);
  for (const example of CATALOGUE_EXAMPLES) {
    assert.ok(example.action, `${example.projectId} action must parse`);
    assert.deepEqual(buildTryWrite(example), {
      interest: example.projectId,
      tried: example.projectId,
      line: `I tried the ${example.projectName} example: ${example.action}.`,
    });
    assert.deepEqual(tryWriteForProjectId(example.projectId), {
      interest: example.projectId,
      tried: example.projectId,
      line: `I tried the ${example.projectName} example: ${example.action}.`,
    });
  }
  assert.equal(
    tryWriteForProjectId("gambit-deck")?.line,
    "I tried the Gambit Deck example: draw a card.",
  );
});

test("the builder derives its line from the catalogue, not caller copy", () => {
  const example = CATALOGUE_EXAMPLES.find((item) => item.projectId === "pond");
  assert.ok(example);
  const forged: PortfolioExample = {
    ...example,
    projectName: "Forged Name",
    action: "inject a forged action",
  };
  assert.equal(
    buildTryWrite(forged)?.line,
    "I tried the Pond example: move a saved note.",
  );
});

test("archived ids are rejected by every builder entry point", () => {
  for (const project of ARCHIVED_PROJECTS) {
    assert.equal(tryWriteForProjectId(project.id), undefined, project.id);
    assert.equal(tryWriteLineForSlug(project.id), undefined, project.id);
    const forged: PortfolioExample = {
      projectId: project.id as PortfolioExample["projectId"],
      projectName: project.name,
      action: "check a delay",
      href: project.href,
      next: {
        projectId: null,
        projectName: null,
        action: null,
        href: "/portfolio#examples",
        label: "Back to the examples index",
      },
    };
    assert.equal(buildTryWrite(forged), undefined, project.id);
  }
  assert.equal(tryWriteForProjectId("bogus"), undefined);
  assert.equal(tryWriteForProjectId(""), undefined);
});

test("slug validation keeps only known catalogue slugs", () => {
  for (const example of CATALOGUE_EXAMPLES) {
    assert.equal(normalizeTryWriteSlug(example.projectId), example.projectId);
    assert.equal(
      tryWriteLineForSlug(example.projectId),
      `I tried the ${example.projectName} example: ${example.action}.`,
    );
  }
  const hostile: unknown[] = [
    "",
    "bogus",
    "aitlas",
    "POND",
    " pond",
    "pond ",
    "pond\nInjected line",
    "<script>alert(1)</script>",
    "pond%0aInjected",
    "p".repeat(MAX_TRY_WRITE_SLUG_LENGTH + 1),
    `${"pond"}${"x".repeat(MAX_TRY_WRITE_SLUG_LENGTH)}`,
    null,
    undefined,
    42,
    ["pond"],
    { slug: "pond" },
  ];
  for (const value of hostile) {
    assert.equal(normalizeTryWriteSlug(value), undefined, String(value));
    assert.equal(tryWriteLineForSlug(value), undefined, String(value));
  }
});

test("a tried link round-trips through the contact hash for every product", () => {
  for (const example of CATALOGUE_EXAMPLES) {
    const write = buildTryWrite(example);
    assert.ok(write);
    const url = contactLocationUrl(at("", "#contact"), {
      contact: true,
      interest: example.projectId,
      tried: write.tried,
    });
    assert.equal(
      url,
      `/#contact?interest=${example.projectId}&tried=${example.projectId}`,
    );
    assert.deepEqual(parse("", url!.slice(1)), {
      contact: true,
      interest: example.projectId,
      tried: example.projectId,
    });
  }
});

test("hostile tried values are dropped and never rendered back raw", () => {
  const hostileHashes = [
    "#contact?interest=pond&tried=bogus",
    "#contact?interest=pond&tried=aitlas",
    "#contact?interest=pond&tried=",
    `#contact?interest=pond&tried=${"x".repeat(200)}`,
    "#contact?interest=pond&tried=pond%0AInjected%3A%20yes",
    "#contact?interest=pond&tried=%3Cscript%3E",
  ];
  for (const hash of hostileHashes) {
    const parsed = parse("", hash);
    assert.deepEqual(parsed, { contact: true, interest: "pond" }, hash);
    assert.equal("tried" in parsed, false, hash);
    const rebuilt = contactLocationUrl(at("", hash), parsed);
    assert.equal(rebuilt, "/#contact?interest=pond", hash);
    assert.equal(rebuilt?.includes("bogus"), false, hash);
    assert.equal(rebuilt?.includes("Injected"), false, hash);
    assert.equal(rebuilt?.includes("script"), false, hash);
  }
  assert.deepEqual(parse("?tried=bogus", "#contact?interest=pond"), {
    contact: true,
    interest: "pond",
  });
  assert.deepEqual(parse("", "#contact?tried=gambit-deck"), {
    contact: true,
    interest: "all",
    tried: "gambit-deck",
  });
});

test("a valid tried value survives switch-topic and clear-topic flows", () => {
  const tagged = at("", "#contact?interest=pond&tried=pond");
  assert.equal(
    contactLocationUrl(tagged, {
      contact: true,
      interest: "bloxs",
      tried: "pond",
    }),
    "/#contact?interest=bloxs&tried=pond",
  );
  assert.equal(
    contactLocationUrl(tagged, { contact: true, interest: "bloxs" }),
    "/#contact?tried=pond&interest=bloxs",
  );
  assert.equal(
    contactLocationUrl(tagged, {
      contact: true,
      interest: "all",
      tried: "pond",
    }),
    "/#contact?tried=pond",
  );
  assert.deepEqual(parse("", "#contact?tried=pond"), {
    contact: true,
    interest: "all",
    tried: "pond",
  });
  assert.equal(
    contactLocationUrl(tagged, { contact: false, interest: "all" }),
    "/",
  );
  assert.equal(
    contactLocationUrl(at("?utm=home&tried=pond", "#contact?tried=pond"), {
      contact: false,
      interest: "all",
    }),
    "/?utm=home",
  );
});

test("an invalid desired tried value replaces rather than preserves", () => {
  const tagged = at("", "#contact?interest=pond&tried=pond");
  assert.equal(
    contactLocationUrl(tagged, {
      contact: true,
      interest: "pond",
      tried: "bogus",
    }),
    "/#contact?interest=pond",
  );
});

test("the legacy query form still carries a tried slug into the fragment", () => {
  assert.deepEqual(parse("?interest=pond&tried=pond", "#contact"), {
    contact: true,
    interest: "pond",
    tried: "pond",
  });
  assert.equal(
    contactLocationUrl(at("?tried=pond&utm=home", "#contact"), {
      contact: true,
      interest: "pond",
    }),
    "/?utm=home#contact?interest=pond&tried=pond",
  );
});

test("a non-contact fragment never seeds a tried slug", () => {
  for (const hash of ["#portfolio", "#contact-us?tried=pond", ""]) {
    const parsed = parse("?tried=pond", hash);
    assert.deepEqual(parsed, { contact: false, interest: "all" }, hash);
    assert.equal("tried" in parsed, false, hash);
  }
});

test("TryWriteLink renders a real anchor in the contact hash scheme", () => {
  const source = read("src/components/portfolio/TryWriteLink.tsx");
  assert.match(
    source,
    /export \{ TryWriteLink \} from "\.\/PortfolioExamples"/,
  );
  const examples = read("src/components/portfolio/PortfolioExamples.tsx");
  assert.match(examples, /export function TryWriteLink/);
  assert.match(examples, /tryWriteHref\(write\)/);
  assert.match(examples, /<TryWriteLink example=\{example\} \/>/);
  assert.match(
    examples,
    /<a[\s\S]*href=\{tryWriteHref\(write\)\}[\s\S]*Write about \{write\.projectName\}/,
  );
  assert.doesNotMatch(
    examples,
    /<TryWriteLink[^>]*onClick|type="submit"|<button|sendBeacon/,
  );
});

test("the letter seeds the tried line once as editable message text", () => {
  const home = read("src/components/home/PlasticHome.tsx");
  assert.match(home, /tryWriteForTried\(tried \?\? ""\)/);
  assert.match(
    home,
    /triedLineMessage\(current\.message, tryWrite\.line\)/,
  );
  assert.match(
    home,
    /const seededTriedRef = useRef<Set<string>>\(new Set\(\)\)/,
  );
  assert.match(home, /seededTriedRef\.current\.has\(tryWrite\.tried\)/);
  assert.match(home, /seededTriedRef\.current\.add\(tryWrite\.tried\)/);
  assert.match(home, /tryWrite=\{contactTryWrite\}/);
  assert.match(home, /setContactTryWrite\(write\)/);
  assert.match(home, /contactTryWrite\?\.tried/);
  assert.match(home, /value=\{letter\.message\}/);
  assert.match(
    home,
    /onChange=\{\(e\) => onFieldChange\("message", e\.target\.value\)\}/,
  );
});

test("nothing in the try-write path auto-sends or persists the try", () => {
  for (const path of [
    "src/lib/try-write.ts",
    "src/lib/contact-link.ts",
    "src/components/portfolio/TryWriteLink.tsx",
  ]) {
    const source = read(path);
    assert.doesNotMatch(
      source,
      /submitContactForm|sendBeacon|localStorage|sessionStorage|indexedDB|analytics|gtag/,
      path,
    );
  }
});
