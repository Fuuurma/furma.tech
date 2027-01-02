import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  contactDraftBody,
  contactDraftPlainText,
  contactLetterDraft,
} from "../src/lib/contact-mailto.ts";
import {
  contactLocationUrl,
  parseContactLocation,
} from "../src/lib/contact-link.ts";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const plasticHome = read("src/components/home/PlasticHome.tsx");
const interestField = contactFormSchema.shape.interest;

async function loadContactTopic() {
  const source = read("src/components/home/ContactTopic.tsx")
    .replace(
      /from\s+"@\/lib\/home-projects"/,
      'from "../src/lib/home-projects.ts"',
    )
    .replace(
      /from\s+"@\/lib\/contact-link"/,
      'from "../src/lib/contact-link.ts"',
    )
    .replace(/from\s+"@\/lib\/utils"/, 'from "../src/lib/utils.ts"');
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "ContactTopic.tsx",
  }).outputText;
  const generated = fileURLToPath(
    new URL(`./.contact-topic-${process.pid}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      ContactTopic: (props: {
        interest: string;
        locked: boolean;
        interestField: typeof interestField;
        onInterestChange: (interest: string) => void;
      }) => React.ReactNode;
      chooseContactTopic: (input: {
        value: string;
        locked: boolean;
        interestField: typeof interestField;
        onInterestChange: (interest: string) => void;
      }) => boolean;
      contactTopicChoices: (interest: string) => {
        value: string;
        label: string;
        current: boolean;
      }[];
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

test("the existing letter exposes the topic action before the chooser module is loaded", () => {
  assert.match(plasticHome, /<ContactTopic\b/);
  assert.match(plasticHome, /onInterestChange=\{onInterestChange\}/);
  assert.match(
    plasticHome,
    /<input type="hidden" name="interest" value=\{interest\} \/>/,
  );
});

test("every topic is visible at once as one native choice, with the current one checked", async () => {
  const topic = await loadContactTopic();
  const html = renderToStaticMarkup(
    createElement(topic.ContactTopic, {
      interest: "burned",
      locked: false,
      interestField,
      onInterestChange: () => {},
    }),
  );

  assert.match(html, /<legend[^>]*>What is it about\?<\/legend>/);
  for (const project of HOME_PROJECTS) assert.ok(html.includes(project.name));
  assert.equal((html.match(/type="radio"/g) ?? []).length, HOME_PROJECTS.length + 1);
  const checked = (html.match(/<input[^>]*checked=""[^>]*>/g) ?? []);
  assert.equal(checked.length, 1);
  assert.match(checked[0], /value="burned"/);
  assert.doesNotMatch(html, /aria-expanded/);
});

test("the catalogue choices are general plus every advertised project exactly once", async () => {
  const topic = await loadContactTopic();
  const choices = topic.contactTopicChoices("qart");

  assert.deepEqual(
    choices.map((choice) => choice.value),
    ["all", ...HOME_PROJECTS.map((project) => project.id)],
  );
  assert.deepEqual(
    choices.map((choice) => choice.label),
    ["anything", ...HOME_PROJECTS.map((project) => project.name)],
  );
  assert.equal(new Set(choices.map((choice) => choice.value)).size, choices.length);
  for (const archived of ARCHIVED_PROJECTS) {
    assert.equal(
      choices.some((choice) => choice.value === archived.id),
      false,
      `${archived.id} is archived and must not be offered`,
    );
  }
  assert.deepEqual(
    choices.find((choice) => choice.value === "qart")?.current,
    true,
  );
  assert.equal(choices.filter((choice) => choice.current).length, 1);
});

test("chooser selection validates general-to-product, product switch and clear through callback spies", async () => {
  const topic = await loadContactTopic();
  const chosen: string[] = [];
  const input = {
    locked: false,
    interestField,
    onInterestChange: (interest: string) => chosen.push(interest),
  };

  assert.equal(topic.chooseContactTopic({ ...input, value: "burned" }), true);
  assert.equal(topic.chooseContactTopic({ ...input, value: "qart" }), true);
  assert.equal(topic.chooseContactTopic({ ...input, value: "all" }), true);
  assert.deepEqual(chosen, ["burned", "qart", "all"]);
});

test("locked and invalid choices neither call the parent nor collapse as a choice", async () => {
  const topic = await loadContactTopic();
  const chosen: string[] = [];
  const input = {
    interestField,
    onInterestChange: (interest: string) => chosen.push(interest),
  };

  assert.equal(
    topic.chooseContactTopic({ ...input, locked: true, value: "burned" }),
    false,
  );
  assert.equal(
    topic.chooseContactTopic({ ...input, locked: false, value: "aitlas" }),
    false,
  );
  assert.equal(
    topic.chooseContactTopic({ ...input, locked: false, value: "bogus" }),
    false,
  );
  assert.deepEqual(chosen, []);
});

test("selected values survive the real URL, schema and letter helpers without stale product copy", async () => {
  const topic = await loadContactTopic();
  const chosen: string[] = [];
  assert.equal(
    topic.chooseContactTopic({
      value: "qart",
      locked: false,
      interestField,
      onInterestChange: (interest) => chosen.push(interest),
    }),
    true,
  );
  const selected = chosen[0];
  const parsed = interestField.safeParse(selected);
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  const taggedUrl = contactLocationUrl(
    { pathname: "/", search: "?utm=home", hash: "#contact" },
    { contact: true, interest: parsed.data },
  );
  assert.equal(taggedUrl, "/?utm=home#contact?interest=qart");
  assert.deepEqual(
    parseContactLocation(
      { search: "?utm=home", hash: "#contact?interest=qart" },
      interestField,
    ),
    { contact: true, interest: "qart" },
  );

  const letter = {
    name: "Ada Lovelace",
    email: "ada@example.com",
    message: "A note the visitor already wrote.",
  };
  const project = HOME_PROJECTS.find((item) => item.id === parsed.data);
  const productDraft = contactLetterDraft(letter, project);
  assert.match(contactDraftBody(productDraft), /Product: QArt/);
  assert.match(contactDraftPlainText(productDraft), /Ada Lovelace/);
  assert.match(contactDraftPlainText(productDraft), /ada@example\.com/);
  assert.match(contactDraftPlainText(productDraft), /already wrote/);

  chosen.length = 0;
  assert.equal(
    topic.chooseContactTopic({
      value: "all",
      locked: false,
      interestField,
      onInterestChange: (interest) => chosen.push(interest),
    }),
    true,
  );
  assert.equal(chosen[0], "all");
  const clearedUrl = contactLocationUrl(
    { pathname: "/", search: "?utm=home", hash: "#contact?interest=qart" },
    { contact: true, interest: "all" },
  );
  assert.equal(clearedUrl, "/?utm=home#contact");
  const clearedDraft = contactLetterDraft(letter, undefined);
  assert.doesNotMatch(contactDraftPlainText(clearedDraft), /QArt/);
  assert.match(contactDraftPlainText(clearedDraft), /already wrote/);
});

test("the choices lock with the form while it sends", async () => {
  const topic = await loadContactTopic();
  const html = renderToStaticMarkup(
    createElement(topic.ContactTopic, {
      interest: "all",
      locked: true,
      interestField,
      onInterestChange: () => {},
    }),
  );
  assert.match(html, /<fieldset[^>]*disabled=""/);
});

test("parent wiring keeps one hidden interest and the live recovery draft", () => {
  assert.match(plasticHome, /<ContactSlide[^>]*interest=\{contactInterest\}/);
  assert.match(plasticHome, /<ContactSlide[^>]*onInterestChange=\{handleContactInterestChange\}/);
  assert.match(plasticHome, /CONTACT_INTEREST_FIELD\.safeParse/);
  assert.match(plasticHome, /setContactInterest\(parsed\.data\)/);
  assert.match(plasticHome, /<input type="hidden" name="interest" value=\{interest\} \/>/);
  assert.match(plasticHome, /const draft = contactLetterDraft\(letter, interestProject\);/);
  assert.match(
    plasticHome,
    /useEffect\(\(\) => \{[\s\S]{0,160}copyHandoff\.invalidate\(\)[\s\S]{0,120}\}, \[copyHandoff, interest\]\)/,
  );
});
