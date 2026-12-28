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
  CONTACT_MESSAGE_LIMIT,
  briefSpanAfterEdit,
  briefSpanInMessage,
  clearBriefFromMessage,
  insertBriefIntoMessage,
  tryLetterBriefIdFromHash,
  tryLetterBriefInsert,
} = await import("../src/lib/try-letter-brief.ts");
const { briefFor, tryLetterBriefHref } = await import(
  "../src/lib/try-takeaway.ts"
);
const { PORTFOLIO_EXAMPLES } = await import(
  "../src/lib/portfolio-examples.ts"
);

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const moduleSource = read("src/lib/try-letter-brief.ts");
const linkSource = read("src/lib/contact-link.ts");
const takeawaySource = read("src/lib/try-takeaway.ts");
const componentSource = read("src/components/portfolio/TryTakeaway.tsx");
const homeSource = read("src/components/home/PlasticHome.tsx");

const interestField = contactFormSchema.shape.interest;
const at = (hash: string) => ({ pathname: "/", search: "", hash });

test("the insert is the exact brief for each of the nine advertised examples", () => {
  assert.equal(PORTFOLIO_EXAMPLES.length, 9);
  assert.equal(CONTACT_MESSAGE_LIMIT, 2000);
  for (const example of PORTFOLIO_EXAMPLES) {
    const insert = tryLetterBriefInsert(example.projectId);
    assert.ok(insert, `${example.projectId} must have an insert`);
    assert.equal(insert, briefFor(example.projectId));
    assert.ok(insert.includes(example.action));
    assert.ok(insert.includes("Contact: /#contact"));
  }
  for (const project of HOME_PROJECTS) {
    assert.notEqual(tryLetterBriefInsert(project.id), null);
  }
});

test("invalid, archived, duplicate and oversized ids never become a brief", () => {
  const invalid = [
    "",
    "unknown-project",
    "pond",
    "draw-a-card",
    "x".repeat(65),
    " Burned",
    "burned ",
    "burned\n<script>",
    ...ARCHIVED_PROJECTS.map((project) => project.id),
  ];
  for (const id of invalid) {
    assert.equal(tryLetterBriefInsert(id), null, `${id} must not insert`);
    assert.equal(tryLetterBriefHref(id), null, `${id} must have no door`);
    assert.equal(
      tryLetterBriefIdFromHash(`#contact?brief=${encodeURIComponent(id)}`),
      undefined,
      `${id} must not resolve from the contact hash`,
    );
  }
  for (const hash of [
    "",
    "#portfolio?brief=burned",
    "#contact-us?brief=burned",
    "#contact#brief=burned",
    "#contact?brief=",
    "#contact?brief=bogus",
    "#contact?brief=burned&brief=qart",
    "#contact?brief=x".repeat(1) + "x".repeat(600),
  ]) {
    assert.equal(tryLetterBriefIdFromHash(hash), undefined, hash);
  }
  assert.equal(
    tryLetterBriefIdFromHash("#contact?interest=qart&tried=burned&brief=burned"),
    "burned",
  );
});

test("the door href carries only the three catalogue ids", () => {
  for (const example of PORTFOLIO_EXAMPLES) {
    const id = example.projectId;
    assert.equal(
      tryLetterBriefHref(id),
      `/#contact?interest=${id}&tried=${id}&brief=${id}`,
    );
    const hash = `#contact?interest=${id}&tried=${id}&brief=${id}`;
    assert.equal(tryLetterBriefIdFromHash(hash), id);
    assert.deepEqual(parseContactLocation({ search: "", hash }, interestField), {
      contact: true,
      interest: id,
      brief: id,
    });
  }
  assert.doesNotMatch(tryLetterBriefHref("burned") ?? "", /message|brief text/i);
});

test("the brief param survives topic switches and clears without losing tried", () => {
  const tagged = at("#contact?interest=burned&tried=burned&brief=burned");
  assert.equal(
    contactLocationUrl(tagged, { contact: true, interest: "qart" }),
    "/#contact?tried=burned&brief=burned&interest=qart",
  );
  assert.equal(
    contactLocationUrl(tagged, { contact: true, interest: "all" }),
    "/#contact?tried=burned&brief=burned",
  );
  assert.equal(
    contactLocationUrl(tagged, {
      contact: true,
      interest: "burned",
      brief: null,
    }),
    "/#contact?tried=burned&interest=burned",
  );
  assert.equal(
    tryLetterBriefIdFromHash("#contact?interest=burned&tried=burned"),
    undefined,
  );
  assert.equal(
    contactLocationUrl(at("#contact"), {
      contact: true,
      interest: "all",
      brief: "gambit-deck",
    }),
    "/#contact?brief=gambit-deck",
  );
  assert.equal(
    contactLocationUrl(tagged, { contact: false, interest: "all" }),
    "/",
  );
  assert.equal(
    contactLocationUrl(at("#contact?brief=burned"), {
      contact: true,
      interest: "all",
      brief: null,
    }),
    "/#contact",
  );
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: `#contact?brief=${"x".repeat(600)}` },
      interestField,
    ),
    { contact: true, interest: "all" },
  );
});

test("a brief inserts once as its own paragraph and never truncates", () => {
  const brief = briefFor("burned");
  assert.ok(brief);
  assert.deepEqual(insertBriefIntoMessage("", brief), {
    message: brief,
    span: { start: 0, end: brief.length, text: brief },
    overflow: false,
  });
  assert.equal(
    insertBriefIntoMessage("My own words.", brief).message,
    `My own words.\n\n${brief}`,
  );
  assert.equal(insertBriefIntoMessage(brief, brief).message, brief);
  assert.equal(
    insertBriefIntoMessage("A\n", brief).message,
    `A\n\n${brief}`,
  );
  const once = insertBriefIntoMessage("Typed first.", brief);
  assert.equal(insertBriefIntoMessage(once.message, brief).message, once.message);
  assert.equal(insertBriefIntoMessage("Typed.", "").message, "Typed.");

  const noRoom = "x".repeat(1990);
  const overflow = insertBriefIntoMessage(noRoom, brief);
  assert.equal(overflow.message, noRoom);
  assert.equal(overflow.span, null);
  assert.equal(overflow.overflow, true);
  assert.ok(brief.length + noRoom.length > CONTACT_MESSAGE_LIMIT);
});

test("clearing removes only the tracked paragraph and its added separator", () => {
  const brief = briefFor("burned");
  assert.ok(brief);
  const typed = "First paragraph.\n\nSecond  paragraph with  spaces.";
  const clear = (message: string) => {
    const span = briefSpanInMessage(message, brief);
    assert.ok(span, "the brief must be locatable before clearing");
    return clearBriefFromMessage(message, span);
  };

  assert.equal(clear(`${typed}\n\n${brief}\n\nTail.`), `${typed}\n\nTail.`);
  assert.equal(clear(`${typed}\n\n${brief}`), typed);
  assert.equal(clear(`${brief}\n\n${typed}`), typed);
  assert.equal(clear(brief), "");
  assert.equal(
    clearBriefFromMessage(typed, briefSpanInMessage(typed, brief)),
    typed,
  );
  const weird = `A\n\n\nB\n \nC\n\n${brief}`;
  assert.equal(clear(weird), `A\n\n\nB\n \nC`);

  const two = `Note.\n\n${brief}\n\nMiddle.\n\n${brief}`;
  assert.equal(
    briefSpanInMessage(two, brief),
    null,
    "two identical briefs are ambiguous and must be preserved",
  );
  const firstIndex = two.indexOf(brief);
  const firstSpan = {
    start: firstIndex,
    end: firstIndex + brief.length,
    text: brief,
  };
  assert.equal(
    clearBriefFromMessage(two, firstSpan),
    `Note.\n\nMiddle.\n\n${brief}`,
  );
});

test("edits before, after and inside move or retire the tracked span", () => {
  const brief = briefFor("burned");
  assert.ok(brief);
  const prior = `Before.\n\n${brief}\n\nAfter.`;
  const span = briefSpanInMessage(prior, brief);
  assert.ok(span);

  const beforeEdit = `Much longer before.\n\n${brief}\n\nAfter.`;
  const shifted = briefSpanAfterEdit(prior, beforeEdit, span);
  assert.ok(shifted);
  assert.equal(beforeEdit.slice(shifted.start, shifted.end), brief);

  const afterEdit = `Before.\n\n${brief}\n\nMuch longer after.`;
  assert.deepEqual(briefSpanAfterEdit(prior, afterEdit, span), span);

  const insideEdit = prior.replace("see what stays private", "inspect my private payload");
  assert.equal(briefSpanAfterEdit(prior, insideEdit, span), null);
  assert.equal(briefSpanInMessage(insideEdit, brief), null);

  const identicalUserText = `Before.\n\n${brief}\n\n${brief}`;
  assert.equal(briefSpanInMessage(identicalUserText, brief), null);
  assert.equal(
    clearBriefFromMessage(
      identicalUserText,
      briefSpanInMessage(identicalUserText, brief),
    ),
    identicalUserText,
  );

  const ambiguous = { start: span.start, end: span.end, text: "other words" };
  assert.equal(clearBriefFromMessage(prior, ambiguous), prior);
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
    const source = read("src/components/portfolio/TryTakeaway.tsx").replace(
      /from\s+"@\/lib\/try-takeaway"/,
      'from "../src/lib/try-takeaway.ts"',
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

test("each valid row renders a real Add to my letter door beside Copy brief", async () => {
  const { TryTakeaway } = await loadTryTakeawayComponent();
  for (const example of PORTFOLIO_EXAMPLES) {
    const markup = renderToStaticMarkup(
      createElement(TryTakeaway, {
        projectId: example.projectId,
        projectName: example.projectName,
      }),
    );
    assert.equal(markup.match(/<button\b/g)?.length, 1);
    const anchors = [
      ...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
    ];
    assert.equal(anchors.length, 1);
    assert.equal(
      anchors[0]?.[1].replace(/&amp;/g, "&"),
      `/#contact?interest=${example.projectId}&tried=${example.projectId}&brief=${example.projectId}`,
    );
    assert.match(plainText(anchors[0]?.[2] ?? ""), /Add to my letter/);
    assert.match(anchors[0]?.[0] ?? "", /min-h-\[44px\]/);
    assert.match(markup, /Copy brief/);
    assert.doesNotMatch(markup, /<textarea|type="submit"|fetch\(/);
  }
  for (const projectId of ["aitlas", "unknown-project"]) {
    const markup = renderToStaticMarkup(
      createElement(TryTakeaway, { projectId, projectName: projectId }),
    );
    assert.equal(markup, "", `${projectId} must have no copy or letter door`);
  }
});

test("the letter wires insert, clear, editable text and clear copy without storage", () => {
  assert.match(takeawaySource, /export function tryLetterBriefHref/);
  assert.match(moduleSource, /from "\.\/try-takeaway"/);
  assert.match(moduleSource, /briefFor\(projectId\)/);
  assert.match(moduleSource, /params\.getAll\("brief"\)/);
  assert.doesNotMatch(
    moduleSource,
    /localStorage|sessionStorage|indexedDB|fetch\(|navigator\.|document\.|window\.|sendBeacon/,
    "the brief helpers must stay pure",
  );
  assert.match(componentSource, /tryLetterBriefHref/);
  assert.match(componentSource, /Add to my letter/);
  assert.match(componentSource, /<a href=\{letterHref\}/);

  assert.match(linkSource, /brief\?: string \| null/);
  assert.match(linkSource, /params\.set\("brief"/);
  assert.match(linkSource, /params\.delete\("brief"/);
  assert.match(linkSource, /params\.get\("brief"\)/);

  assert.match(homeSource, /from "@\/lib\/try-letter-brief"/);
  assert.match(homeSource, /tryLetterBriefIdFromHash\(window\.location\.hash\)/);
  assert.match(homeSource, /const \[contactBriefId, setContactBriefId\]/);
  assert.match(homeSource, /briefId=\{contactBriefId\}/);
  assert.match(homeSource, /onBriefCleared=\{handleContactBriefCleared\}/);
  assert.match(homeSource, /brief: onContact \? contactBriefId \?\? null : null/);
  assert.match(homeSource, /brief: null,/);
  assert.match(homeSource, /seenBriefId !== briefId\) \{/);
  assert.match(homeSource, /insertBriefIntoMessage\(letter\.message, insert\)/);
  assert.match(homeSource, /briefSpanInMessage\(letter\.message, activeInsert\)/);
  assert.match(homeSource, /onClick=\{handleClearBrief\}/);
  assert.match(homeSource, /Clear brief/);
  assert.match(homeSource, /The brief goes with the letter you send/);
  assert.match(homeSource, /2000-character/);
  assert.match(homeSource, /onBriefCleared\(\)/);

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
  assert.doesNotMatch(
    homeSource,
    /sendBeacon|localStorage|sessionStorage|indexedDB|fetch\(/,
  );
  assert.deepEqual(
    [...homeSource.matchAll(/trackEvent\("([^"]+)"/g)]
      .map((match) => match[1] ?? "")
      .sort(),
    [
      "contact_form_submit",
      "contact_letter_seeded",
      "home_entry_action",
      "home_entry_action",
    ],
    "the letter may report only its two contact events and the entry actions",
  );
  assert.match(homeSource, /contactDraftMailto\(draft\)/);
  assert.match(homeSource, /<ContactCopyActions/);
});
