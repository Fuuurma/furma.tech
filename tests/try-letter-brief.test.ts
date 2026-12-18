import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { registerHooks } from "node:module";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";
import {
  contactLocationUrl,
  parseContactLocation,
} from "../src/lib/contact-link.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const {
  tryLetterBriefInsert,
  tryLetterBriefIdFromHash,
  tryLetterBriefHref,
  insertTryLetterBrief,
  clearTryLetterBrief,
} = await import("../src/lib/try-letter-brief.ts");
const { briefFor } = await import("../src/lib/try-takeaway.ts");
const { PORTFOLIO_EXAMPLES } = await import(
  "../src/lib/portfolio-examples.ts"
);

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const moduleSource = read("src/lib/try-letter-brief.ts");
const linkSource = read("src/lib/contact-link.ts");
const componentSource = read("src/components/portfolio/TryTakeaway.tsx");
const homeSource = read("src/components/home/PlasticHome.tsx");

const interestField = contactFormSchema.shape.interest;
const at = (hash: string) => ({ pathname: "/", search: "", hash });

test("the insert text is the t1 brief for each of the six examples", () => {
  assert.equal(PORTFOLIO_EXAMPLES.length, 6);
  for (const example of PORTFOLIO_EXAMPLES) {
    const insert = tryLetterBriefInsert(example.projectId);
    assert.ok(insert, `${example.projectId} must have an insert`);
    assert.equal(
      insert,
      briefFor(example.projectId),
      `${example.projectId} insert must equal the t1 brief verbatim`,
    );
    assert.ok(insert.includes(example.action));
    assert.ok(insert.includes("Contact: /#contact"));
  }
  for (const project of HOME_PROJECTS) {
    assert.notEqual(
      tryLetterBriefInsert(project.id),
      null,
      `${project.id} is advertised and must have an insert`,
    );
  }
});

test("unknown and archived ids yield no insert, no door and no hash id", () => {
  const invalid = [
    "",
    "unknown-project",
    "draw-a-card",
    "x".repeat(65),
    " Pond",
    "pond ",
    "pond\n<script>",
    ...ARCHIVED_PROJECTS.map((project) => project.id),
  ];
  for (const id of invalid) {
    assert.equal(tryLetterBriefInsert(id), null, `${id} must not insert`);
    assert.equal(tryLetterBriefHref(id), null, `${id} must not open a door`);
    assert.equal(
      tryLetterBriefIdFromHash(
        `#contact?brief=${encodeURIComponent(id)}`,
      ),
      undefined,
      `${id} must not resolve from the contact hash`,
    );
  }
  for (const hash of [
    "",
    "#portfolio?brief=pond",
    "#contact-us?brief=pond",
    "#contact#brief=pond",
    "#contact?brief=",
    "#contact?brief=bogus",
  ]) {
    assert.equal(tryLetterBriefIdFromHash(hash), undefined);
  }
});

test("the door href carries the topic, the tried id and the brief id", () => {
  for (const example of PORTFOLIO_EXAMPLES) {
    const id = example.projectId;
    assert.equal(
      tryLetterBriefHref(id),
      `/#contact?interest=${id}&tried=${id}&brief=${id}`,
    );
    const hash = `#contact?interest=${id}&tried=${id}&brief=${id}`;
    assert.equal(tryLetterBriefIdFromHash(hash), id);
    assert.deepEqual(
      parseContactLocation({ search: "", hash }, interestField),
      { contact: true, interest: id, brief: id },
      `${id} door must parse as a tagged contact letter`,
    );
  }
});

test("the brief param survives topic switches and clears through contactLocationUrl", () => {
  const tagged = at("#contact?interest=pond&tried=pond&brief=pond");
  const switched = contactLocationUrl(tagged, {
    contact: true,
    interest: "qart",
  });
  assert.equal(switched, "/#contact?tried=pond&brief=pond&interest=qart");
  assert.equal(
    tryLetterBriefIdFromHash("#contact?tried=pond&brief=pond&interest=qart"),
    "pond",
  );

  const topicCleared = contactLocationUrl(tagged, {
    contact: true,
    interest: "all",
  });
  assert.equal(topicCleared, "/#contact?tried=pond&brief=pond");

  const briefCleared = contactLocationUrl(tagged, {
    contact: true,
    interest: "pond",
    brief: null,
  });
  assert.equal(briefCleared, "/#contact?tried=pond&interest=pond");
  assert.equal(tryLetterBriefIdFromHash("#contact?interest=pond&tried=pond"), undefined);

  const briefSet = contactLocationUrl(at("#contact"), {
    contact: true,
    interest: "all",
    brief: "gambit-deck",
  });
  assert.equal(briefSet, "/#contact?brief=gambit-deck");

  const left = contactLocationUrl(tagged, {
    contact: false,
    interest: "all",
  });
  assert.equal(left, "/");

  assert.equal(
    contactLocationUrl(at("#contact?brief=pond"), {
      contact: true,
      interest: "all",
      brief: "",
    }),
    "/#contact",
  );
});

test("parseContactLocation surfaces a bounded brief param and omits it otherwise", () => {
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: "#contact?interest=pond&brief=pond" },
      interestField,
    ),
    { contact: true, interest: "pond", brief: "pond" },
  );
  assert.deepEqual(
    parseContactLocation({ search: "", hash: "#contact?brief=pond" }, interestField),
    { contact: true, interest: "all", brief: "pond" },
  );
  assert.deepEqual(
    parseContactLocation({ search: "", hash: "#contact" }, interestField),
    { contact: true, interest: "all" },
  );
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: `#contact?brief=${"x".repeat(600)}` },
      interestField,
    ),
    { contact: true, interest: "all" },
  );
  assert.deepEqual(
    parseContactLocation({ search: "", hash: "#portfolio?brief=pond" }, interestField),
    { contact: false, interest: "all" },
  );
});

test("insert adds the brief as its own trailing paragraph, exactly once", () => {
  const brief = briefFor("pond");
  assert.ok(brief);
  assert.equal(insertTryLetterBrief("", brief), brief);
  assert.equal(
    insertTryLetterBrief("My own words.", brief),
    `My own words.\n\n${brief}`,
  );
  assert.equal(insertTryLetterBrief(brief, brief), brief);
  assert.equal(
    insertTryLetterBrief(`Typed first.\n\n${brief}`, brief),
    `Typed first.\n\n${brief}`,
  );
  const once = insertTryLetterBrief("Typed first.", brief);
  assert.equal(insertTryLetterBrief(once, brief), once);
  const edited = once.replace("move a saved note", "move my saved note");
  assert.equal(insertTryLetterBrief(edited, brief), edited);
  assert.equal(insertTryLetterBrief("Typed.", ""), "Typed.");
  assert.equal(insertTryLetterBrief("A\n", brief), `A\n\n${brief}`);
  assert.equal(insertTryLetterBrief("A\n\n", brief), `A\n\n${brief}`);
});

test("clear removes exactly the brief paragraph and keeps the draft byte-exact", () => {
  const brief = briefFor("pond");
  assert.ok(brief);
  const typed = "First paragraph.\n\nSecond  paragraph with  spaces.";

  assert.equal(
    clearTryLetterBrief(`${typed}\n\n${brief}\n\nTail.`, brief),
    `${typed}\n\nTail.`,
  );
  assert.equal(clearTryLetterBrief(`${typed}\n\n${brief}`, brief), typed);
  assert.equal(clearTryLetterBrief(`${brief}\n\n${typed}`, brief), typed);
  assert.equal(clearTryLetterBrief(brief, brief), "");
  assert.equal(clearTryLetterBrief(typed, brief), typed);
  assert.equal(clearTryLetterBrief(typed, ""), typed);
  assert.equal(clearTryLetterBrief("", brief), "");

  const weird = `A\n\n\nB\n \nC\n\n${brief}`;
  assert.equal(clearTryLetterBrief(weird, brief), `A\n\n\nB\n \nC`);

  const editedBrief = brief.replace("move a saved note", "move my note");
  assert.equal(
    clearTryLetterBrief(`${typed}\n\n${editedBrief}`, brief),
    typed,
  );

  const reheaded = `Pond — my own heading\n${brief.split("\n").slice(1).join("\n")}`;
  assert.equal(
    clearTryLetterBrief(`${typed}\n\n${reheaded}`, brief),
    `${typed}\n\n${reheaded}`,
  );
});

test("clear drops every brief block the visitor pasted, never other paragraphs", () => {
  const brief = briefFor("gambit-deck");
  assert.ok(brief);
  const message = `Note.\n\n${brief}\n\nMiddle.\n\n${brief}`;
  assert.equal(clearTryLetterBrief(message, brief), "Note.\n\nMiddle.");
});

interface TryTakeawayComponents {
  TryTakeaway: (props: {
    projectId: string;
    projectName: string;
  }) => React.ReactNode;
}

let componentModule: Promise<TryTakeawayComponents> | undefined;

function loadTryTakeawayComponent(): Promise<TryTakeawayComponents> {
  componentModule ??= (async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const name = `.try-letter-brief-component-${suffix}.mjs`;
    const file = fileURLToPath(new URL(`./${name}`, import.meta.url));
    const source = read("src/components/portfolio/TryTakeaway.tsx")
      .replace(
        /from\s+"@\/lib\/try-takeaway"/,
        'from "../src/lib/try-takeaway.ts"',
      )
      .replace(
        /from\s+"@\/lib\/try-letter-brief"/,
        'from "../src/lib/try-letter-brief.ts"',
      );
    const transpiled = transpileModule(source, {
      compilerOptions: {
        jsx: JsxEmit.ReactJSX,
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName: "TryTakeaway.tsx",
    }).outputText;
    writeFileSync(file, transpiled);
    try {
      return (await import(pathToFileURL(file).href)) as TryTakeawayComponents;
    } finally {
      rmSync(file, { force: true });
    }
  })();
  return componentModule;
}

function plainText(fragment: string): string {
  return fragment.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

test("the rendered takeaway carries the letter door beside the copy control", async () => {
  const { TryTakeaway } = await loadTryTakeawayComponent();
  const markup = renderToStaticMarkup(
    createElement(TryTakeaway, { projectId: "pond", projectName: "Pond" }),
  );
  assert.equal(markup.match(/<button\b/g)?.length, 1);
  const anchors = [
    ...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ];
  assert.equal(anchors.length, 1);
  assert.equal(
    anchors[0][1].replace(/&amp;/g, "&"),
    "/#contact?interest=pond&tried=pond&brief=pond",
  );
  assert.match(plainText(anchors[0][2]), /Add to my letter/);
  assert.match(markup, /Copy brief/);
  assert.doesNotMatch(markup, /<form|type="submit"|fetch\(/);
});

test("an archived or unknown id still renders no control and no door", async () => {
  const { TryTakeaway } = await loadTryTakeawayComponent();
  for (const projectId of ["aitlas", "unknown-project"]) {
    const markup = renderToStaticMarkup(
      createElement(TryTakeaway, { projectId, projectName: projectId }),
    );
    assert.equal(markup, "");
  }
});

test("the module and the letter contract stay wired without storage or requests", () => {
  assert.match(moduleSource, /from "\.\/try-takeaway"/);
  assert.match(moduleSource, /briefFor\(projectId\)/);
  assert.match(moduleSource, /"brief"/);
  assert.match(moduleSource, /insertTryLetterBrief/);
  assert.match(moduleSource, /clearTryLetterBrief/);
  assert.doesNotMatch(
    moduleSource,
    /localStorage|sessionStorage|indexedDB|fetch\(|navigator\.|document\.|window\.|sendBeacon/,
    "the brief helpers must stay pure: no storage, DOM or network",
  );

  assert.match(componentSource, /tryLetterBriefHref/);
  assert.match(componentSource, /Add to my letter/);
  assert.match(componentSource, /<a href=\{letterHref\}/);
  assert.match(componentSource, /min-h-\[44px\]/);

  assert.match(linkSource, /brief\?: string \| null/);
  assert.match(linkSource, /params\.set\("brief"/);
  assert.match(linkSource, /params\.delete\("brief"/);
  assert.match(linkSource, /params\.get\("brief"\)/);

  const messageField = homeSource.match(
    /<textarea\s+id="contact-message"[\s\S]*?\/>/,
  );
  assert.ok(messageField, "the editable message field must exist");
  assert.match(messageField[0], /value=\{letter\.message\}/);
  assert.match(
    messageField[0],
    /onChange=\{\(e\) => onFieldChange\("message", e\.target\.value\)\}/,
  );
  assert.doesNotMatch(messageField[0], /readOnly|aria-readonly/);
});
