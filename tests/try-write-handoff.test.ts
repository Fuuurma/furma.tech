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
import { contactLocationUrl } from "../src/lib/contact-link.ts";
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const EXPECTED = [
  {
    id: "tic-tac-toe",
    name: "Tic-Tac-Toe",
    action: "make the fourth move",
    nextHref: "/portfolio/gambit-deck#example",
  },
  {
    id: "gambit-deck",
    name: "Gambit Deck",
    action: "play a card",
    nextHref: "/portfolio/burned#example",
  },
  {
    id: "burned",
    name: "Burned",
    action: "burn a word",
    nextHref: "/portfolio/benxer#example",
  },
  {
    id: "benxer",
    name: "Benxer",
    action: "choose what matters",
    nextHref: "/portfolio/triail#example",
  },
  {
    id: "triail",
    name: "Triail",
    action: "pick the right answer",
    nextHref: "/portfolio/qart#example",
  },
  {
    id: "qart",
    name: "QArt",
    action: "scan a painting",
    nextHref: "/portfolio/bloxs#example",
  },
  {
    id: "bloxs",
    name: "Bloxs",
    action: "approve a change",
    nextHref: "/portfolio/linkup#example",
  },
  {
    id: "linkup",
    name: "LinkUp",
    action: "meet a stranger",
    nextHref: "/portfolio/putarenfe#example",
  },
  {
    id: "putarenfe",
    name: "Puta Renfe",
    action: "send a train",
    nextHref: "/portfolio#examples",
  },
] as const;

interface ExampleNext {
  readonly projectId: string | null;
  readonly projectName: string | null;
  readonly action: string | null;
  readonly href: string;
  readonly label: string;
}

interface Example {
  readonly projectId: string;
  readonly projectName: string;
  readonly action: string;
  readonly href: string;
  readonly next: ExampleNext;
}

interface TryWrite {
  readonly interest: string;
  readonly tried: string;
  readonly projectName: string;
  readonly line: string;
}

interface ExamplesLib {
  PORTFOLIO_EXAMPLES: readonly Example[];
  PORTFOLIO_EXAMPLES_INDEX_HREF: string;
  portfolioExampleFor: (projectId: string) => Example | undefined;
}

interface ExamplesView {
  PortfolioExamplesNav: () => React.ReactNode;
  PortfolioExampleContinuation: (props: {
    exampleId: string;
  }) => React.ReactNode;
  TryWriteLink: (props: { exampleId: string }) => React.ReactNode;
  buildTryWrite: (example: { projectId: string }) => TryWrite | undefined;
  tryWriteForTried: (tried: string) => TryWrite | undefined;
  tryWriteHref: (write: TryWrite) => string;
  triedFromContactHash: (hash: string) => string | undefined;
  contactLocationWithTried: (
    location: { pathname: string; search: string; hash: string },
    tried: string | undefined,
  ) => { pathname: string; search: string; hash: string };
  triedLineMessage: (message: string, line: string) => string;
}

function transpileSource(source: string, fileName: string): string {
  return transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
}

let moduleCounter = 0;
let loaded:
  | Promise<{ lib: ExamplesLib; view: ExamplesView }>
  | undefined;

async function loadModules(): Promise<{ lib: ExamplesLib; view: ExamplesView }> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const libName = `.try-write-handoff-lib-${suffix}.mjs`;
  const stubName = `.try-write-handoff-stub-${suffix}.mjs`;
  const tryLinkStubName = `.try-write-handoff-try-link-stub-${suffix}.mjs`;
  const viewName = `.try-write-handoff-view-${suffix}.mjs`;
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const stubFile = fileURLToPath(new URL(`./${stubName}`, import.meta.url));
  const tryLinkStubFile = fileURLToPath(
    new URL(`./${tryLinkStubName}`, import.meta.url),
  );
  const viewFile = fileURLToPath(new URL(`./${viewName}`, import.meta.url));
  const libSource = read("src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  writeFileSync(
    libFile,
    transpileSource(libSource, "portfolio-examples.ts"),
  );
  writeFileSync(
    stubFile,
    "export function TryTakeaway() { return null; }\n",
  );
  writeFileSync(
    tryLinkStubFile,
    "export function TryLink() { return null; }\n",
  );
  const viewSource = read(
    "src/components/portfolio/PortfolioExamples.tsx",
  )
    .replace(
      /from\s+"@\/lib\/portfolio-examples"/,
      `from "./${libName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryLink"/,
      `from "./${tryLinkStubName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryTakeaway"/,
      `from "./${stubName}"`,
    );
  writeFileSync(
    viewFile,
    transpileSource(viewSource, "PortfolioExamples.tsx"),
  );
  try {
    const lib = (await import(pathToFileURL(libFile).href)) as ExamplesLib;
    const view = (await import(pathToFileURL(viewFile).href)) as ExamplesView;
    return { lib, view };
  } finally {
    rmSync(libFile, { force: true });
    rmSync(stubFile, { force: true });
    rmSync(tryLinkStubFile, { force: true });
    rmSync(viewFile, { force: true });
  }
}

function modules(): Promise<{ lib: ExamplesLib; view: ExamplesView }> {
  loaded ??= loadModules();
  return loaded;
}

function anchorsIn(markup: string) {
  return [
    ...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ];
}

function plainText(fragment: string): string {
  return fragment.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

test("the continuation mounts the write link for every advertised example", async () => {
  const { lib, view } = await modules();
  assert.deepEqual(
    lib.PORTFOLIO_EXAMPLES.map((example) => example.projectId),
    EXPECTED.map((entry) => entry.id),
  );
  assert.deepEqual(
    lib.PORTFOLIO_EXAMPLES.map((example) => example.projectId),
    HOME_PROJECTS.map((project) => project.id),
  );
  for (const expected of EXPECTED) {
    const example = lib.portfolioExampleFor(expected.id);
    assert.ok(example, `${expected.id} must be a catalogue example`);
    const write = view.buildTryWrite(example);
    assert.ok(write, `${expected.id} must resolve a write-up`);
    assert.deepEqual(
      {
        interest: write.interest,
        tried: write.tried,
        projectName: write.projectName,
        line: write.line,
      },
      {
        interest: expected.id,
        tried: expected.id,
        projectName: expected.name,
        line: `I tried the ${expected.name} example: ${expected.action}.`,
      },
    );
    assert.equal(
      view.tryWriteHref(write),
      `/#contact?interest=${expected.id}&tried=${expected.id}`,
    );
    assert.equal(view.tryWriteForTried(expected.id)?.line, write.line);

    const markup = renderToStaticMarkup(
      createElement(view.PortfolioExampleContinuation, {
        exampleId: expected.id,
      }),
    );
    const anchors = anchorsIn(markup);
    assert.equal(
      anchors.length,
      1,
      `${expected.id} must render the next link`,
    );
    const next = anchors[0];
    assert.ok(next);
    assert.equal(next[1], expected.nextHref);

    const writeMarkup = renderToStaticMarkup(
      createElement(view.TryWriteLink, {
        exampleId: expected.id,
      }),
    );
    const writeAnchors = anchorsIn(writeMarkup);
    assert.equal(writeAnchors.length, 1);
    const writeAnchor = writeAnchors[0];
    assert.ok(writeAnchor);
    assert.equal(
      writeAnchor[1].replace(/&amp;/g, "&"),
      `/#contact?interest=${expected.id}&tried=${expected.id}`,
    );
    const writeText = plainText(writeAnchor[2]);
    assert.ok(writeText.includes(`Write about ${expected.name}`));
    assert.ok(!writeText.includes(expected.id));
    assert.doesNotMatch(writeMarkup, /<button|<form|type="submit"/);
  }
});

test("the write door uses canonical catalogue copy and rejects invalid tried values", async () => {
  const { view } = await modules();
  const hostile = view.buildTryWrite({
    projectId: "gambit-deck",
    projectName: "<script>alert(1)</script>",
    action: "send the visitor elsewhere",
  } as { projectId: string });
  assert.ok(hostile);
  assert.equal(hostile.projectName, "Gambit Deck");
  assert.equal(hostile.line, "I tried the Gambit Deck example: play a card.");
  assert.doesNotMatch(hostile.line, /script|elsewhere/);

  const invalid = [
    "",
    "unknown-try",
    "pond",
    "draw-a-card",
    "x".repeat(65),
    "x".repeat(121),
    "draw-a-card\n<script>alert(1)</script>",
    "../../etc/passwd",
    "all",
    "Burned",
    " burned",
    ...ARCHIVED_PROJECTS.map((project) => project.id),
  ];
  for (const tried of invalid) {
    assert.equal(
      view.tryWriteForTried(tried),
      undefined,
      `${tried} must not resolve a write-up`,
    );
    assert.equal(
      view.triedFromContactHash(
        `#contact?interest=burned&tried=${encodeURIComponent(tried)}`,
      ),
      undefined,
      `${tried} must remain absent from contact state`,
    );
  }
  for (const hash of [
    "",
    "#portfolio?tried=burned",
    "#contact-us?tried=burned",
    "#contact#tried=burned",
  ]) {
    assert.equal(view.triedFromContactHash(hash), undefined);
  }
  assert.equal(view.triedFromContactHash("#contact?tried=burned"), "burned");
  assert.equal(
    view.triedFromContactHash("#contact?interest=qart&tried=burned"),
    "burned",
  );
});

test("the tried value survives switching and clearing the topic through contactLocationUrl", async () => {
  const { view } = await modules();
  const initial = {
    pathname: "/",
    search: "?utm=home",
    hash: "#contact?interest=gambit-deck&tried=gambit-deck",
  };
  assert.equal(view.triedFromContactHash(initial.hash), "gambit-deck");
  const kept = view.contactLocationWithTried(initial, "gambit-deck");
  assert.equal(kept.hash, initial.hash);

  const switched = contactLocationUrl(kept, {
    contact: true,
    interest: "qart",
  });
  assert.equal(
    switched,
    "/?utm=home#contact?tried=gambit-deck&interest=qart",
  );
  const switchedLocation = {
    pathname: "/",
    search: "?utm=home",
    hash: "#contact?interest=qart&tried=gambit-deck",
  };
  assert.equal(
    view.triedFromContactHash(switchedLocation.hash),
    "gambit-deck",
  );

  const cleared = contactLocationUrl(
    view.contactLocationWithTried(switchedLocation, "gambit-deck"),
    { contact: true, interest: "all" },
  );
  assert.equal(cleared, "/?utm=home#contact?tried=gambit-deck");
  const clearedLocation = {
    pathname: "/",
    search: "?utm=home",
    hash: "#contact?tried=gambit-deck",
  };
  assert.equal(
    view.triedFromContactHash(clearedLocation.hash),
    "gambit-deck",
  );

  const left = contactLocationUrl(
    view.contactLocationWithTried(clearedLocation, "gambit-deck"),
    { contact: false, interest: "all" },
  );
  assert.equal(left, "/?utm=home");

  const plain = {
    pathname: "/",
    search: "",
    hash: "#contact?interest=burned&tried=burned",
  };
  assert.equal(
    view.contactLocationWithTried(plain, undefined).hash,
    "#contact?interest=burned",
  );
  assert.equal(
    view.contactLocationWithTried(
      { pathname: "/", search: "", hash: "#contact?interest=burned" },
      "unknown-try",
    ).hash,
    "#contact?interest=burned",
  );
});

test("the canonical tried line is prepended once without overwriting typed text", async () => {
  const { view } = await modules();
  const line = "I tried the Burned example: burn a word.";
  const typed = "I already wrote this paragraph.";
  assert.equal(view.triedLineMessage("", line), line);
  assert.equal(view.triedLineMessage(typed, line), `${line}\n\n${typed}`);
  assert.equal(view.triedLineMessage(line, line), line);
  assert.equal(
    view.triedLineMessage(`${line}\n\n${typed}`, line),
    `${line}\n\n${typed}`,
  );

  const home = read("src/components/home/PlasticHome.tsx");
  assert.match(
    home,
    /useState<\s*TryWrite \| undefined\s*>\(\)/,
  );
  assert.match(
    home,
    /const seededTriedRef = useRef<Set<string>>\(new Set\(\)\)/,
  );
  assert.match(
    home,
    /if \(!tryWrite \|\| seededTriedRef\.current\.has\(tryWrite\.tried\)\) return;/,
  );
  assert.match(home, /seededTriedRef\.current\.add\(tryWrite\.tried\);/);
  assert.equal(home.match(/triedLineMessage\(current\.message/g)?.length, 1);
  const seedStart = home.indexOf("seededTriedRef.current.has");
  const seedEnd = home.indexOf("}, [copyHandoff, tryWrite]);", seedStart);
  assert.ok(seedStart >= 0 && seedEnd > seedStart);
  const seed = home.slice(seedStart, seedEnd);
  assert.match(seed, /triedLineMessage\(current\.message, tryWrite\.line\)/);
  assert.doesNotMatch(seed, /name|email/);

  const messageField = home.match(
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

test("PlasticHome resolves, preserves and clears the tried write-up", async () => {
  const { view } = await modules();
  const home = read("src/components/home/PlasticHome.tsx");
  assert.match(
    home,
    /from "@\/components\/portfolio\/PortfolioExamples"/,
  );
  assert.match(home, /tryWriteForTried/);
  assert.match(home, /triedFromContactHash/);
  assert.match(home, /contactLocationWithTried/);
  assert.match(
    home,
    /location\.tried \?\? triedFromContactHash\(window\.location\.hash\)/,
  );
  assert.match(home, /const write = tryWriteForTried\(tried \?\? ""\)/);
  assert.match(home, /setContactTryWrite\(write\)/);
  assert.match(
    home,
    /<ContactSlide[\s\S]*?tryWrite=\{contactTryWrite\}/,
  );
  assert.doesNotMatch(home, /<ContactSlide[^>]*tried=/);

  const applyStart = home.indexOf("const applyContactLink");
  const applyEnd = home.indexOf("applyContactLink();", applyStart);
  assert.ok(applyStart >= 0 && applyEnd > applyStart);
  const apply = home.slice(applyStart, applyEnd);
  assert.match(apply, /setContactTryWrite\(undefined\)/);
  assert.match(apply, /setContactTryWrite\(write\)/);

  const syncStart = home.indexOf("const syncContactLocation");
  const syncEnd = home.indexOf("const navigateToContact", syncStart);
  assert.ok(syncStart >= 0 && syncEnd > syncStart);
  const sync = home.slice(syncStart, syncEnd);
  assert.match(sync, /contactLocationUrl\(/);
  assert.match(sync, /contactLocationWithTried\(/);
  assert.match(sync, /contactTryWrite\?\.tried/);
  assert.match(sync, /if \(next === null\)/);
  assert.match(sync, /wanted !== actual/);
  assert.match(sync, /setContactTryWrite\(undefined\)/);

  const navigateStart = syncEnd;
  const navigateEnd = home.indexOf(
    "const handleContactInterestChange",
    navigateStart,
  );
  assert.ok(navigateStart >= 0 && navigateEnd > navigateStart);
  const navigate = home.slice(navigateStart, navigateEnd);
  assert.match(navigate, /setContactTryWrite\(undefined\)/);

  assert.equal(
    view.contactLocationWithTried(
      {
        pathname: "/",
        search: "",
        hash: "#contact?interest=gambit-deck&tried=gambit-deck",
      },
      "gambit-deck",
    ).hash,
    "#contact?interest=gambit-deck&tried=gambit-deck",
  );
});

test("the handoff adds no delivery, persistence, analytics or autocomplete", () => {
  const home = read("src/components/home/PlasticHome.tsx");
  const examples = read(
    "src/components/portfolio/PortfolioExamples.tsx",
  );
  for (const source of [home, examples]) {
    assert.doesNotMatch(
      source,
      /sendBeacon|localStorage|sessionStorage|indexedDB/,
    );
  }
  assert.deepEqual(
    [...home.matchAll(/trackEvent\("([^"]+)"/g)]
      .map((match) => match[1] ?? "")
      .sort(),
    [
      "contact_form_submit",
      "contact_letter_seeded",
      "home_entry_action",
      "home_entry_action",
      "home_product_open",
    ],
    "the letter may report only its two contact events, the entry actions and the product opens",
  );
  assert.doesNotMatch(examples, /trackEvent/);
  assert.doesNotMatch(home, /fetch\(|requestSubmit|\.submit\(/);
  assert.doesNotMatch(
    examples,
    /fetch\(|requestSubmit|type="submit"|mailto:/,
  );
  assert.match(home, /contactDraftMailto\(draft\)/);
  assert.match(home, /<ContactCopyActions/);
  assert.match(home, /setReceipt\(readMessageId\(result\.data\)\)/);
  assert.match(home, /within 48 hours/);
  assert.match(home, /autoComplete="name"/);
  assert.match(home, /autoComplete="email"/);
});
