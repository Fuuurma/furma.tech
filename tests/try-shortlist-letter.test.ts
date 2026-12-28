import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";
import {
  contactLocationUrl,
  parseContactLocation,
} from "../src/lib/contact-link.ts";
import { TRACKED_EVENTS } from "../src/lib/track-event.ts";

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

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

const libSource = read("src/lib/try-shortlist-letter.ts");
const linkSource = read("src/lib/contact-link.ts");
const homeSource = read("src/components/home/PlasticHome.tsx");

const ADVERTISED = HOME_PROJECTS.map((project) => project.id);
const ARCHIVED = ARCHIVED_PROJECTS.map((project) => project.id);
const interestField = contactFormSchema.shape.interest;
const at = (hash: string) => ({ pathname: "/", search: "", hash });

function collectSources(): [string, string][] {
  const sources: [string, string][] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        sources.push([relative(SRC_DIR, path), readFileSync(path, "utf8")]);
      }
    }
  };
  walk(SRC_DIR);
  return sources;
}

let sources: [string, string][] | undefined;
function srcFiles(): [string, string][] {
  sources ??= collectSources();
  return sources;
}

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

test("the TryShortlistLink door component is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(
        new URL(
          "../src/components/portfolio/TryShortlistLink.tsx",
          import.meta.url,
        ),
      ),
    ),
    false,
  );
});

test("no source file imports or renders TryShortlistLink", () => {
  const hits = srcFiles()
    .filter(([, source]) => /\bTryShortlistLink\b/.test(source))
    .map(([path]) => path);
  assert.deepEqual(hits, []);
});

test("the retired shortlist events left the analytics catalogue and source", () => {
  assert.equal("try_shortlist_letter_started" in TRACKED_EVENTS, false);
  assert.equal("try_shortlist_link_copy" in TRACKED_EVENTS, false);
  const hits = srcFiles()
    .filter(([, source]) =>
      source.includes("try_shortlist_letter_started") ||
      source.includes("try_shortlist_link_copy"),
    )
    .map(([path]) => path);
  assert.deepEqual(hits, []);
});

test("PlasticHome reads, preserves, passes and clears the shortlist parameter", () => {
  assert.match(homeSource, /from "@\/lib\/try-shortlist-letter"/);
  assert.match(homeSource, /composeShortlistLetter/);
  assert.match(homeSource, /shortlistIdsFromContactHash\(window\.location\.hash\)/);
  assert.match(homeSource, /const \[contactShortlist, setContactShortlist\] = useState<string\[\]>\(\[\]\)/);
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
});
