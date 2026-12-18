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

const interestField = contactFormSchema.shape.interest;
const at = (search: string, hash: string) => ({
  pathname: "/",
  search,
  hash,
});

const EXPECTED = [
  {
    id: "tic-tac-toe",
    name: "Tic-Tac-Toe",
    action: "choose the fourth move",
    nextHref: "/portfolio/gambit-deck#example",
  },
  {
    id: "gambit-deck",
    name: "Gambit Deck",
    action: "draw a card",
    nextHref: "/portfolio/pond#example",
  },
  {
    id: "pond",
    name: "Pond",
    action: "move a saved note",
    nextHref: "/portfolio/qart#example",
  },
  {
    id: "qart",
    name: "QArt",
    action: "check a print size",
    nextHref: "/portfolio/bloxs#example",
  },
  {
    id: "bloxs",
    name: "Bloxs",
    action: "inspect a provenance record",
    nextHref: "/portfolio/putarenfe#example",
  },
  {
    id: "putarenfe",
    name: "Renfe",
    action: "check a delay",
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

interface TryWriteModules {
  examples: {
    PORTFOLIO_EXAMPLES: readonly Example[];
    portfolioExampleFor: (projectId: string) => Example | undefined;
  };
  writes: {
    buildTryWrite: (example: Example) => TryWrite | undefined;
    tryWriteHref: (write: TryWrite) => string;
    tryWriteForTried: (tried: string) => TryWrite | undefined;
  };
  link: {
    TryWriteLink: (props: { example: Example }) => React.ReactNode;
  };
  continuations: {
    PortfolioExampleContinuation: (props: {
      exampleId: string;
    }) => React.ReactNode;
  };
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

let loaded: Promise<TryWriteModules> | undefined;

async function loadTryWriteModules(): Promise<TryWriteModules> {
  const suffix = String(process.pid);
  const examplesName = `.try-write-handoff-examples-${suffix}.mjs`;
  const writesName = `.try-write-handoff-writes-${suffix}.mjs`;
  const linkName = `.try-write-handoff-link-${suffix}.mjs`;
  const continuationName = `.try-write-handoff-continuation-${suffix}.mjs`;
  const examplesFile = fileURLToPath(new URL(`./${examplesName}`, import.meta.url));
  const writesFile = fileURLToPath(new URL(`./${writesName}`, import.meta.url));
  const linkFile = fileURLToPath(new URL(`./${linkName}`, import.meta.url));
  const continuationFile = fileURLToPath(
    new URL(`./${continuationName}`, import.meta.url),
  );
  const examplesSource = read("src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const writesSource = read("src/lib/try-write.ts").replace(
    /from\s+"\.\/portfolio-examples"/,
    `from "./${examplesName}"`,
  );
  const linkSource = read("src/components/portfolio/TryWriteLink.tsx").replace(
    /from\s+"@\/lib\/try-write"/,
    `from "./${writesName}"`,
  );
  const continuationSource = read(
    "src/components/portfolio/PortfolioExamples.tsx",
  )
    .replace(
      /from\s+"@\/lib\/portfolio-examples"/,
      `from "./${examplesName}"`,
    )
    .replace(
      /from\s+"@\/components\/portfolio\/TryWriteLink"/,
      `from "./${linkName}"`,
    );
  writeFileSync(
    examplesFile,
    transpileSource(examplesSource, "portfolio-examples.ts"),
  );
  writeFileSync(writesFile, transpileSource(writesSource, "try-write.ts"));
  writeFileSync(linkFile, transpileSource(linkSource, "TryWriteLink.tsx"));
  writeFileSync(
    continuationFile,
    transpileSource(continuationSource, "PortfolioExamples.tsx"),
  );
  try {
    const examples = (await import(
      pathToFileURL(examplesFile).href
    )) as TryWriteModules["examples"];
    const writes = (await import(
      pathToFileURL(writesFile).href
    )) as TryWriteModules["writes"];
    const link = (await import(
      pathToFileURL(linkFile).href
    )) as TryWriteModules["link"];
    const continuations = (await import(
      pathToFileURL(continuationFile).href
    )) as TryWriteModules["continuations"];
    return { examples, writes, link, continuations };
  } finally {
    rmSync(examplesFile, { force: true });
    rmSync(writesFile, { force: true });
    rmSync(linkFile, { force: true });
    rmSync(continuationFile, { force: true });
  }
}

function modules(): Promise<TryWriteModules> {
  loaded ??= loadTryWriteModules();
  return loaded;
}

test("the builder carries canonical catalogue lines into fragment-only write links", async () => {
  const { examples, writes } = await modules();
  assert.deepEqual(
    examples.PORTFOLIO_EXAMPLES.map((example) => example.projectId),
    EXPECTED.map((example) => example.id),
  );
  for (const expected of EXPECTED) {
    const example = examples.portfolioExampleFor(expected.id);
    assert.ok(example, `${expected.id} must be a catalogue example`);
    const write = writes.buildTryWrite(example);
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
      writes.tryWriteHref(write),
      `/#contact?interest=${expected.id}&tried=${expected.id}`,
    );
    assert.equal(writes.tryWriteForTried(expected.id)?.line, write.line);
  }
  const examplesSource = read("src/lib/portfolio-examples.ts");
  assert.doesNotMatch(examplesSource, /I tried|Write about/);
});

test("invalid tried values resolve neither a write-up nor contact state", async () => {
  const { writes } = await modules();
  const invalid = [
    "",
    "unknown-try",
    "draw-a-card",
    "x".repeat(121),
    "draw-a-card\n<script>alert(1)</script>",
    "../../etc/passwd",
    "all",
    "Pond",
    " pond",
    ...ARCHIVED_PROJECTS.map((project) => project.id),
  ];
  for (const tried of invalid) {
    assert.equal(writes.tryWriteForTried(tried), undefined);
    const parsed = parseContactLocation(
      {
        search: "",
        hash: `#contact?interest=pond&tried=${encodeURIComponent(tried)}`,
      },
      interestField,
    );
    assert.equal(parsed.contact, true);
    assert.equal(parsed.interest, "pond");
    assert.equal(
      Object.prototype.hasOwnProperty.call(parsed, "tried"),
      false,
      `${tried} must remain absent`,
    );
    const rewritten = contactLocationUrl(
      at("", `#contact?interest=pond&tried=${encodeURIComponent(tried)}`),
      { contact: true, interest: "qart" },
    );
    assert.ok(rewritten);
    assert.doesNotMatch(rewritten, /tried=/);
  }
});

test("every advertised continuation mounts its write link beside the next example", async () => {
  const { continuations } = await modules();
  for (const expected of EXPECTED) {
    const markup = renderToStaticMarkup(
      createElement(continuations.PortfolioExampleContinuation, {
        exampleId: expected.id,
      }),
    );
    assert.equal(
      markup.match(/<a\b/g)?.length,
      2,
      `${expected.id} must render exactly the continuation and write links`,
    );
    assert.doesNotMatch(markup, /<button|<form|type="submit"/);
    const hrefs = [...markup.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(
      (match) => (match[1] ?? "").replace(/&amp;/g, "&"),
    );
    assert.deepEqual(hrefs, [
      expected.nextHref,
      `/#contact?interest=${expected.id}&tried=${expected.id}`,
    ]);
    const text = markup
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    assert.match(text, new RegExp(`Write about ${expected.name}`));
  }
});

test("archived and unknown examples still render no continuation or write link", async () => {
  const { continuations } = await modules();
  for (const projectId of [
    ...ARCHIVED_PROJECTS.map((project) => project.id),
    "unknown-project",
  ]) {
    assert.equal(
      renderToStaticMarkup(
        createElement(continuations.PortfolioExampleContinuation, {
          exampleId: projectId,
        }),
      ),
      "",
    );
  }
});

test("the tried value survives switching and clearing the topic in the canonical address", () => {
  const initialLocation = at(
    "?utm=home",
    "#contact?interest=gambit-deck&tried=gambit-deck",
  );
  const initial = parseContactLocation(
    { search: initialLocation.search, hash: initialLocation.hash },
    interestField,
  );
  assert.deepEqual(initial, {
    contact: true,
    interest: "gambit-deck",
    tried: "gambit-deck",
  });

  const switched = contactLocationUrl(initialLocation, {
    ...initial,
    interest: "qart",
  });
  assert.equal(
    switched,
    "/?utm=home#contact?interest=qart&tried=gambit-deck",
  );
  assert.deepEqual(
    parseContactLocation(
      { search: "?utm=home", hash: "#contact?interest=qart&tried=gambit-deck" },
      interestField,
    ),
    { contact: true, interest: "qart", tried: "gambit-deck" },
  );

  const cleared = contactLocationUrl(
    at("?utm=home", "#contact?interest=qart&tried=gambit-deck"),
    { contact: true, interest: "all", tried: "gambit-deck" },
  );
  assert.equal(cleared, "/?utm=home#contact?tried=gambit-deck");
  assert.deepEqual(
    parseContactLocation(
      { search: "?utm=home", hash: "#contact?tried=gambit-deck" },
      interestField,
    ),
    { contact: true, interest: "all", tried: "gambit-deck" },
  );

  assert.equal(
    contactLocationUrl(
      at("?utm=home", "#contact?interest=qart&tried=gambit-deck"),
      { contact: false, interest: "all" },
    ),
    "/?utm=home",
  );
});

test("PlasticHome reads, validates, preserves and hands the tried write-up to the letter", () => {
  const home = read("src/components/home/PlasticHome.tsx");
  assert.match(home, /from "@\/lib\/try-write"/);
  assert.match(home, /tryWriteForTried/);
  assert.match(home, /useState<TryWrite \| undefined>/);
  assert.match(home, /location\.tried/);
  assert.match(home, /tryWriteForTried\(location\.tried\)/);
  assert.match(home, /setContactTryWrite\(write\)/);
  assert.match(
    home,
    /contactLocationUrl\(window\.location, \{[\s\S]*?interest: onContact \? contactInterest : "all"[\s\S]*?tried: onContact \? contactTryWrite\?\.tried : undefined/,
  );
  assert.match(
    home,
    /<ContactSlide[\s\S]*?tryWrite=\{contactTryWrite\}/,
  );
  const applyLink = home.slice(
    home.indexOf("const applyContactLink"),
    home.indexOf("applyContactLink();"),
  );
  assert.match(applyLink, /setContactTryWrite\(undefined\)/);
  const leaveSync = home.slice(
    home.indexOf("const syncContactLocation"),
    home.indexOf("const navigateToContact"),
  );
  assert.match(leaveSync, /setContactTryWrite\(undefined\)/);
  const navigateContact = home.slice(
    home.indexOf("const navigateToContact"),
    home.indexOf("const handleContactInterestChange"),
  );
  assert.match(navigateContact, /setContactTryWrite\(undefined\)/);
});

async function loadTriedLineMessage(home: string) {
  const helper = home.match(/function triedLineMessage\([\s\S]*?\n\}\n/);
  assert.ok(helper, "the tried-line seeding helper must exist");
  const file = fileURLToPath(
    new URL(`./.tried-line-message-${process.pid}.mjs`, import.meta.url),
  );
  writeFileSync(
    file,
    transpileSource(
      `${helper[0]}\nexport { triedLineMessage };`,
      "tried-line-message.ts",
    ),
  );
  try {
    return (await import(pathToFileURL(file).href)) as {
      triedLineMessage: (message: string, line: string) => string;
    };
  } finally {
    rmSync(file, { force: true });
  }
}

test("the canonical tried line is prepended once without overwriting typed text", async () => {
  const home = read("src/components/home/PlasticHome.tsx");
  const { triedLineMessage } = await loadTriedLineMessage(home);
  const line = "I tried the Pond example: move a saved note.";
  const typed = "I already typed this paragraph.";
  assert.equal(triedLineMessage("", line), line);
  assert.equal(triedLineMessage(typed, line), `${line}\n\n${typed}`);
  assert.equal(triedLineMessage(line, line), line);
  const alreadySeeded = `${line}\n\n${typed}`;
  assert.equal(triedLineMessage(alreadySeeded, line), alreadySeeded);

  assert.match(
    home,
    /const seededTriedRef = useRef<Set<string>>\(new Set\(\)\)/,
  );
  assert.match(
    home,
    /if \(!tryWrite \|\| seededTriedRef\.current\.has\(tryWrite\.tried\)\) return;/,
  );
  assert.match(home, /seededTriedRef\.current\.add\(tryWrite\.tried\);/);
  assert.match(
    home,
    /setLetter\(\(current\) => \{[\s\S]*?triedLineMessage\(current\.message, tryWrite\.line\)/,
  );
  assert.equal(home.match(/triedLineMessage\(current\.message/g)?.length, 1);
});

test("the seeded line stays editable and the handoff adds no sending or persistence", () => {
  const home = read("src/components/home/PlasticHome.tsx");
  const messageField = home.match(
    /<textarea\s+id="contact-message"[\s\S]*?\/>/,
  );
  assert.ok(messageField, "the editable message field must exist");
  assert.match(messageField[0], /value=\{letter\.message\}/);
  assert.match(messageField[0], /onChange=\{\(e\) => onFieldChange\("message", e\.target\.value\)\}/);
  assert.doesNotMatch(messageField[0], /readOnly|aria-readonly/);
  assert.doesNotMatch(
    home,
    /sendBeacon|localStorage|sessionStorage|indexedDB|requestSubmit|\.submit\(/,
  );
  assert.match(home, /contactDraftMailto\(draft\)/);
  assert.match(home, /<ContactCopyActions/);
  assert.match(home, /setReceipt\(readMessageId\(result\.data\)\)/);
  assert.match(home, /within 48 hours/);
});

test("the write handoff itself is navigation-only", async () => {
  await modules();
  for (const source of [
    read("src/lib/try-write.ts"),
    read("src/components/portfolio/TryWriteLink.tsx"),
    read("src/components/portfolio/PortfolioExamples.tsx"),
  ]) {
    assert.doesNotMatch(
      source,
      /sendBeacon|localStorage|sessionStorage|indexedDB|fetch\(|requestSubmit|type="submit"|mailto:/,
    );
  }
  assert.equal(HOME_PROJECTS.length, EXPECTED.length);
});
