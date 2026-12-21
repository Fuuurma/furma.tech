import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { registerHooks } from "node:module";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import { rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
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
  composeShortlistLetter,
  shortlistIdsFromContactHash,
  shortlistLetterHref,
} = await import("../src/lib/try-shortlist-letter.ts");
const { portfolioExampleFor } = await import(
  "../src/lib/portfolio-examples.ts"
);

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const libSource = read("src/lib/try-shortlist-letter.ts");
const linkSource = read("src/lib/contact-link.ts");
const doorSource = read("src/components/portfolio/TryShortlistLink.tsx");
const homeSource = read("src/components/home/PlasticHome.tsx");
const specSource = read("PRODUCT-SPEC.md");

const ADVERTISED = HOME_PROJECTS.map((project) => project.id);
const ARCHIVED = ARCHIVED_PROJECTS.map((project) => project.id);
const interestField = contactFormSchema.shape.interest;
const at = (hash: string) => ({ pathname: "/", search: "", hash });

test("the shortlist-letter lib stays pure and catalogue-driven", () => {
  assert.match(libSource, /from "\.\/try-shortlist"/);
  assert.match(libSource, /normalizeShortlist/);
  assert.match(libSource, /portfolioExampleFor/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|fetch\(|sendBeacon|console\.|new Blob|createObjectURL/,
  );
});

test("composeShortlistLetter writes the header and one catalogue-ordered line per product", () => {
  for (const project of HOME_PROJECTS) {
    const example = portfolioExampleFor(project.id);
    assert.ok(example);
    assert.equal(
      composeShortlistLetter([project.id]),
      `Products I picked from the Furma.tech portfolio:\n- ${project.name} (${project.status}): ${example.action} — ${example.href}`,
    );
  }
  const all = composeShortlistLetter([...ADVERTISED].reverse());
  assert.ok(all);
  const lines = all.split("\n");
  assert.equal(lines[0], "Products I picked from the Furma.tech portfolio:");
  assert.equal(lines.length, HOME_PROJECTS.length + 1);
  HOME_PROJECTS.forEach((project, index) => {
    const example = portfolioExampleFor(project.id);
    assert.ok(example);
    assert.equal(
      lines[index + 1],
      `- ${project.name} (${project.status}): ${example.action} — ${example.href}`,
    );
  });
  assert.equal(
    composeShortlistLetter(["putarenfe", "pond", "bogus", "pond", ...ARCHIVED]),
    "Products I picked from the Furma.tech portfolio:\n" +
      "- Pond (In Development): move a saved note — /portfolio/pond#example\n" +
      "- Renfe (In Development): check a delay — /portfolio/putarenfe#example",
  );
});

test("composeShortlistLetter returns null for an empty normalized list", () => {
  assert.equal(composeShortlistLetter([]), null);
  assert.equal(composeShortlistLetter(["bogus", "not-a-product"]), null);
  assert.equal(composeShortlistLetter(ARCHIVED), null);
  assert.equal(composeShortlistLetter([42, null, undefined, {}] as unknown[]), null);
  assert.equal(composeShortlistLetter(null as unknown as string[]), null);
});

test("shortlistLetterHref targets one catalogue interest or the general letter", () => {
  assert.equal(
    shortlistLetterHref(["pond"]),
    "/#contact?interest=pond&shortlist=pond",
  );
  assert.equal(
    shortlistLetterHref(["pond", "tic-tac-toe"]),
    "/#contact?interest=all&shortlist=tic-tac-toe,pond",
  );
  assert.equal(
    shortlistLetterHref([...ADVERTISED].reverse()),
    `/#contact?interest=all&shortlist=${ADVERTISED.join(",")}`,
  );
  assert.equal(shortlistLetterHref([]), null);
  assert.equal(shortlistLetterHref(["bogus", "aitlas"]), null);
  assert.equal(
    shortlistLetterHref(["pond", "pond", "bogus"]),
    "/#contact?interest=pond&shortlist=pond",
  );
});

test("shortlistLetterHref round-trips through shortlistIdsFromContactHash and contact-link", () => {
  const subsets: string[][] = [
    ["pond"],
    ["pond", "tic-tac-toe"],
    [...ADVERTISED].reverse(),
  ];
  for (const ids of subsets) {
    const href = shortlistLetterHref(ids);
    assert.ok(href);
    assert.ok(href.startsWith("/#contact?"));
    const hash = href.slice(1);
    const normalized = HOME_PROJECTS.map((p) => p.id).filter((id) =>
      ids.includes(id),
    );
    assert.deepEqual(shortlistIdsFromContactHash(hash), normalized);
    const parsed = parseContactLocation({ search: "", hash }, interestField);
    assert.equal(parsed.contact, true);
    assert.equal(parsed.interest, normalized.length === 1 ? normalized[0] : "all");
    assert.equal(parsed.shortlist, normalized.join(","));
  }
});

test("shortlistIdsFromContactHash rejects adversarial and non-contact hashes", () => {
  const cases = [
    "",
    "#",
    "#portfolio",
    "#shortlist=pond",
    "#contact-us?shortlist=pond",
    "#contactx?shortlist=pond",
    "#contact#shortlist=pond",
    "#contact?shortlist",
    "#contact?shortlist=",
    "#contact?SHORTLIST=pond",
    "#contact?shortlist=,,",
    "#contact?shortlist=bogus-id",
    "#contact?shortlist=aitlas,restauramanager",
    "#contact?shortlist=pond&shortlist=qart",
    "#contact?shortlist=pond%ZZ",
    "#contact?shortlist=pond%",
    "#contact?shortlist=%E0%A4%A",
    "#contact?shortlist=pond,bogus%GG",
    `#contact?shortlist=${"a".repeat(513)}`,
  ];
  for (const hash of cases) {
    assert.deepEqual(
      shortlistIdsFromContactHash(hash),
      [],
      `expected [] for ${JSON.stringify(hash)}`,
    );
  }
  assert.deepEqual(shortlistIdsFromContactHash(null as unknown as string), []);
  assert.deepEqual(shortlistIdsFromContactHash(undefined as unknown as string), []);
});

test("shortlistIdsFromContactHash enforces the 512-char boundary and tolerates encoded commas", () => {
  const atLimit = `#contact?shortlist=pond,${"a".repeat(507)}`;
  assert.equal(
    atLimit.length - "#contact?shortlist=".length,
    512,
  );
  assert.deepEqual(shortlistIdsFromContactHash(atLimit), ["pond"]);
  const overLimit = `#contact?shortlist=pond,${"a".repeat(508)}`;
  assert.equal(overLimit.length - "#contact?shortlist=".length, 513);
  assert.deepEqual(shortlistIdsFromContactHash(overLimit), []);
  assert.deepEqual(
    shortlistIdsFromContactHash("#contact?shortlist=tic-tac-toe%2Cpond"),
    ["tic-tac-toe", "pond"],
  );
  assert.deepEqual(
    shortlistIdsFromContactHash("#contact?interest=all&shortlist=pond,,tic-tac-toe,"),
    ["tic-tac-toe", "pond"],
  );
  assert.deepEqual(
    shortlistIdsFromContactHash("#contact?shortlist=pond,aitlas,bogus"),
    ["pond"],
  );
  assert.deepEqual(shortlistIdsFromContactHash("#contact"), []);
  assert.deepEqual(
    shortlistIdsFromContactHash("#contact?shortlist=pond&brief=pond&tried=pond"),
    ["pond"],
  );
});

test("contact-link parses a bounded non-empty shortlist without changing old shapes", () => {
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: "#contact?interest=pond&shortlist=pond" },
      interestField,
    ),
    { contact: true, interest: "pond", shortlist: "pond" },
  );
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: "#contact?shortlist=tic-tac-toe,pond" },
      interestField,
    ),
    { contact: true, interest: "all", shortlist: "tic-tac-toe,pond" },
  );
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: "#contact?shortlist=" },
      interestField,
    ),
    { contact: true, interest: "all" },
  );
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: `#contact?shortlist=${"x".repeat(513)}` },
      interestField,
    ),
    { contact: true, interest: "all" },
  );
  assert.deepEqual(
    parseContactLocation({ search: "", hash: "#contact" }, interestField),
    { contact: true, interest: "all" },
  );
  assert.deepEqual(
    parseContactLocation({ search: "", hash: "#contact?interest=pond" }, interestField),
    { contact: true, interest: "pond" },
  );
});

test("contactLocationUrl sets, deletes and leaves shortlist untouched per contract", () => {
  assert.equal(
    contactLocationUrl(at("#contact"), {
      contact: true,
      interest: "all",
      shortlist: "tic-tac-toe,pond",
    }),
    "/#contact?shortlist=tic-tac-toe%2Cpond",
  );
  assert.equal(
    contactLocationUrl(at("#contact?interest=pond"), {
      contact: true,
      interest: "pond",
      shortlist: "pond",
    }),
    "/#contact?interest=pond&shortlist=pond",
  );
  assert.equal(
    contactLocationUrl(at("#contact?interest=pond&shortlist=pond"), {
      contact: true,
      interest: "pond",
      shortlist: null,
    }),
    "/#contact?interest=pond",
  );
  assert.equal(
    contactLocationUrl(at("#contact?interest=pond&shortlist=pond"), {
      contact: true,
      interest: "qart",
    }),
    "/#contact?shortlist=pond&interest=qart",
  );
  assert.equal(
    contactLocationUrl(at("#contact?interest=pond&shortlist=pond"), {
      contact: false,
      interest: "all",
    }),
    "/",
  );
  assert.equal(
    contactLocationUrl(at("#contact"), {
      contact: true,
      interest: "all",
      brief: "gambit-deck",
    }),
    "/#contact?brief=gambit-deck",
  );
  const tagged = at("#contact?interest=pond&tried=pond&brief=pond&shortlist=pond");
  assert.equal(
    contactLocationUrl(tagged, { contact: true, interest: "qart" }),
    "/#contact?tried=pond&brief=pond&shortlist=pond&interest=qart",
  );
  assert.equal(
    contactLocationUrl(tagged, {
      contact: true,
      interest: "pond",
      brief: null,
    }),
    "/#contact?tried=pond&shortlist=pond&interest=pond",
  );
  assert.match(linkSource, /shortlist\?: string \| null/);
  assert.match(linkSource, /params\.set\("shortlist"/);
  assert.match(linkSource, /params\.delete\("shortlist"/);
  assert.doesNotMatch(linkSource, /^import (?!type)/m);
});

test("the portfolio shortlist link adds a real letter door and event", async () => {
  assert.match(doorSource, /import \{ shortlistLetterHref \} from "@\/lib\/try-shortlist-letter"/);
  assert.match(doorSource, /from "@\/lib\/home-projects"/);
  assert.match(doorSource, /shortlistLetterHref\(selected\)/);
  assert.match(doorSource, /const DOOR_CLASS = \[/);
  assert.match(doorSource, /min-h-\[44px\]/);
  assert.match(doorSource, /<a\s+href=\{letterHref\}/);
  assert.match(doorSource, /Write about /);
  assert.match(doorSource, /Write about these \$\{selected\.length\} products/);
  assert.match(
    doorSource,
    /trackEvent\("try_shortlist_letter_started",\s*\{\s*count: selected\.length,\s*ids: selected\s*\}\)/,
  );
  const emptyReturn = doorSource.indexOf("if (selected.length === 0) return null;");
  const anchorAt = doorSource.search(/<a\s/);
  assert.ok(emptyReturn > 0 && anchorAt > emptyReturn);

  const suffix = `${process.pid}-${Date.now()}`;
  const generated: string[] = [];
  const emit = (sourcePath: string, outName: string): string => {
    const source = read(sourcePath).replace(
      /from\s+"@\/lib\/([a-z0-9-]+)"/g,
      (_match, name: string) => `from "../src/lib/${name}.ts"`,
    );
    const out = transpileModule(source, {
      compilerOptions: {
        jsx: JsxEmit.ReactJSX,
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName: sourcePath,
    }).outputText;
    const file = fileURLToPath(new URL(`./.${outName}-${suffix}.mjs`, import.meta.url));
    writeFileSync(file, out);
    generated.push(file);
    return pathToFileURL(file).href;
  };
  try {
    const mod = await import(emit("src/components/portfolio/TryShortlistLink.tsx", "shortlist-door"));
    const markup = renderToStaticMarkup(createElement(mod.TryShortlistLink));
    assert.equal(markup, "");
  } finally {
    for (const file of generated) rmSync(file, { force: true });
  }
});

test("PlasticHome reads, preserves, passes and clears the shortlist parameter", () => {
  assert.match(homeSource, /from "@\/lib\/try-shortlist-letter"/);
  assert.match(homeSource, /composeShortlistLetter/);
  assert.match(homeSource, /shortlistIdsFromContactHash\(window\.location\.hash\)/);
  assert.match(homeSource, /const \[contactShortlist, setContactShortlist\] = useState<string\[]>\(\[\]\)/);
  assert.match(homeSource, /setContactShortlist\(shortlistIdsFromContactHash\(window\.location\.hash\)\)/);
  assert.match(homeSource, /setContactShortlist\(\[\]\)/);
  assert.match(homeSource, /<ContactSlide[\s\S]*?shortlist=\{contactShortlist\}/);
  assert.match(homeSource, /<ContactSlide[\s\S]*?onShortlistCleared=\{handleContactShortlistCleared\}/);
  assert.match(homeSource, /const handleContactShortlistCleared = useCallback/);
  assert.match(homeSource, /shortlist: onContact \? shortlistParamFor\(contactShortlist\) : null/);
  assert.match(homeSource, /shortlist: null,/);
  assert.match(homeSource, /shortlist: shortlistParamFor\(contactShortlist\),/);

  const applyStart = homeSource.indexOf("const applyContactLink");
  const applyEnd = homeSource.indexOf("applyContactLink();", applyStart);
  assert.ok(applyStart >= 0 && applyEnd > applyStart);
  const apply = homeSource.slice(applyStart, applyEnd);
  assert.match(apply, /setContactShortlist\(\[\]\)/);
  assert.match(apply, /shortlistIdsFromContactHash\(window\.location\.hash\)/);

  const syncStart = homeSource.indexOf("const syncContactLocation");
  const syncEnd = homeSource.indexOf("const navigateToContact", syncStart);
  assert.ok(syncStart >= 0 && syncEnd > syncStart);
  const sync = homeSource.slice(syncStart, syncEnd);
  assert.match(sync, /setContactShortlist\(\[\]\)/);
  assert.match(sync, /shortlistParamFor\(contactShortlist\)/);

  const clearStart = homeSource.indexOf("const handleContactShortlistCleared");
  const clearEnd = homeSource.indexOf("useEffect", clearStart);
  const clear = homeSource.slice(clearStart, clearEnd);
  assert.match(clear, /setContactShortlist\(\[\]\)/);
  assert.match(clear, /contactLocationUrl\(/);
  assert.match(clear, /shortlist: null/);
});

test("ContactSlide seeds once, reports overflow, notes and clears the tracked shortlist paragraph", () => {
  assert.match(homeSource, /const incomingShortlist = composeShortlistLetter\(shortlist\)/);
  assert.match(homeSource, /const \[seenShortlist, setSeenShortlist\] = useState\(""\)/);
  assert.match(homeSource, /if \(seenShortlist !== shortlistKey\)/);
  assert.match(homeSource, /insertBriefIntoMessage\(letter\.message, incomingShortlist\)/);
  assert.match(homeSource, /if \(result\.message !== letter\.message\)/);
  assert.match(homeSource, /briefSpanInMessage\(letter\.message, activeShortlistInsert\)/);
  assert.match(homeSource, /onClick=\{handleClearShortlist\}/);
  assert.match(homeSource, /Clear shortlist/);
  assert.match(homeSource, /The shortlist goes with the letter you send/);
  assert.match(homeSource, /adds no\s+storage beyond your draft/);
  assert.match(homeSource, /There isn&apos;t room for the shortlist in a 2000-character/);
  assert.match(homeSource, /clearBriefFromMessage\(current\.message, span\)/);
  assert.match(homeSource, /onShortlistCleared\(\)/);
  assert.match(homeSource, /setFocusRequest\(\{ kind: "message" \}\)/);
  assert.match(homeSource, /copyHandoff\.invalidate\(\)/);
  assert.match(specSource, /A ticked shortlist/);
  assert.match(specSource, /editable letter/);
});
