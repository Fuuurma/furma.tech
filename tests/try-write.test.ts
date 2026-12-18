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
import type { PortfolioExample } from "../src/lib/portfolio-examples.ts";
import { contactFormSchema } from "../src/lib/schemas.ts";

const field = contactFormSchema.shape.interest;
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
    tried: "tic-tac-toe",
  },
  {
    id: "gambit-deck",
    name: "Gambit Deck",
    action: "draw a card",
    tried: "gambit-deck",
  },
  {
    id: "pond",
    name: "Pond",
    action: "move a saved note",
    tried: "pond",
  },
  {
    id: "qart",
    name: "QArt",
    action: "check a print size",
    tried: "qart",
  },
  {
    id: "bloxs",
    name: "Bloxs",
    action: "inspect a provenance record",
    tried: "bloxs",
  },
  {
    id: "putarenfe",
    name: "Renfe",
    action: "check a delay",
    tried: "putarenfe",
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
    tryWriteForProjectId: (projectId: string) => TryWrite | undefined;
    tryWriteForTried: (tried: string) => TryWrite | undefined;
  };
  components: {
    TryWriteLink: (props: { example: PortfolioExample }) => React.ReactNode;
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
  const examplesName = `.try-write-examples-${suffix}.mjs`;
  const writesName = `.try-write-lib-${suffix}.mjs`;
  const linkName = `.try-write-link-${suffix}.mjs`;
  const examplesFile = fileURLToPath(new URL(`./${examplesName}`, import.meta.url));
  const writesFile = fileURLToPath(new URL(`./${writesName}`, import.meta.url));
  const linkFile = fileURLToPath(new URL(`./${linkName}`, import.meta.url));
  const read = (path: string) =>
    readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
  const examplesSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  writeFileSync(
    examplesFile,
    transpileSource(examplesSource, "portfolio-examples.ts"),
  );
  const writesSource = read("../src/lib/try-write.ts").replace(
    /from\s+"\.\/portfolio-examples"/,
    `from "./${examplesName}"`,
  );
  writeFileSync(writesFile, transpileSource(writesSource, "try-write.ts"));
  const linkSource = read("../src/components/portfolio/TryWriteLink.tsx").replace(
    /from\s+"@\/lib\/try-write"/,
    `from "./${writesName}"`,
  );
  writeFileSync(linkFile, transpileSource(linkSource, "TryWriteLink.tsx"));
  try {
    const examples = (await import(
      pathToFileURL(examplesFile).href
    )) as TryWriteModules["examples"];
    const writes = (await import(
      pathToFileURL(writesFile).href
    )) as TryWriteModules["writes"];
    const components = (await import(
      pathToFileURL(linkFile).href
    )) as TryWriteModules["components"];
    return { examples, writes, components };
  } finally {
    rmSync(examplesFile, { force: true });
    rmSync(writesFile, { force: true });
    rmSync(linkFile, { force: true });
  }
}

function modules(): Promise<TryWriteModules> {
  loaded ??= loadTryWriteModules();
  return loaded;
}

test("the builder names every advertised example in catalogue order", async () => {
  const { examples, writes } = await modules();
  assert.deepEqual(
    examples.PORTFOLIO_EXAMPLES.map((example) => example.projectId),
    HOME_PROJECTS.map((project) => project.id),
  );
  for (const [index, project] of HOME_PROJECTS.entries()) {
    const expected = EXPECTED[index];
    assert.ok(expected);
    assert.equal(project.id, expected.id);
    const example = examples.portfolioExampleFor(project.id);
    assert.ok(example, `${project.id} must have a catalogue example`);
    const write = writes.buildTryWrite(example);
    assert.ok(write, `${project.id} must build a write-up`);
    assert.equal(write.interest, project.id);
    assert.equal(write.tried, expected.tried);
    assert.equal(write.projectName, expected.name);
    assert.equal(
      write.line,
      `I tried the ${expected.name} example: ${expected.action}.`,
    );
    assert.equal(
      writes.tryWriteHref(write),
      `/#contact?interest=${project.id}&tried=${expected.tried}`,
    );
    assert.equal(writes.tryWriteForProjectId(project.id)?.tried, write.tried);
    assert.equal(writes.tryWriteForTried(write.tried)?.line, write.line);
  }
});

test("the builder uses canonical catalogue copy rather than caller-controlled copy", async () => {
  const { examples, writes } = await modules();
  const example = examples.portfolioExampleFor("gambit-deck");
  assert.ok(example);
  const hostile = {
    ...example,
    projectName: "<script>alert(1)</script>",
    action: "send the visitor elsewhere",
  };
  const write = writes.buildTryWrite(hostile);
  assert.ok(write);
  assert.equal(write.interest, "gambit-deck");
  assert.equal(write.tried, "gambit-deck");
  assert.equal(
    write.line,
    "I tried the Gambit Deck example: draw a card.",
  );
  assert.doesNotMatch(write.line, /script|elsewhere/);
});

test("archived and unknown products have no try write-up", async () => {
  const { examples, writes } = await modules();
  const example = examples.portfolioExampleFor("pond");
  assert.ok(example);
  for (const project of ARCHIVED_PROJECTS) {
    assert.equal(writes.tryWriteForProjectId(project.id), undefined);
    assert.equal(
      writes.buildTryWrite({ ...example, projectId: project.id }),
      undefined,
    );
  }
  assert.equal(writes.tryWriteForProjectId("unknown-project"), undefined);
  assert.equal(writes.tryWriteForTried("unknown-try"), undefined);
});

test("the link renders one real anchor whose hash parses back to product and try", async () => {
  const { components, examples } = await modules();
  for (const expected of EXPECTED) {
    const example = examples.portfolioExampleFor(expected.id);
    assert.ok(example);
    const markup = renderToStaticMarkup(
      createElement(components.TryWriteLink, { example }),
    );
    assert.equal(markup.match(/<a\b/g)?.length, 1);
    assert.doesNotMatch(markup, /<button|<form|type="submit"|onClick/);
    const anchor = markup.match(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    assert.ok(anchor, `${expected.id} must render its anchor`);
    const href = (anchor[1] ?? "").replace(/&amp;/g, "&");
    assert.equal(
      href,
      `/#contact?interest=${expected.id}&tried=${expected.tried}`,
    );
    const text = (anchor[2] ?? "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    assert.match(text, new RegExp(`Write about ${expected.name}`));
    const url = new URL(href, "http://localhost:3080");
    assert.deepEqual(
      parseContactLocation({ search: url.search, hash: url.hash }, field),
      {
        contact: true,
        interest: expected.id,
        tried: expected.tried,
      },
    );
  }
});

test("a valid tried value round-trips through the canonical contact address", () => {
  const initial = parseContactLocation(
    { search: "", hash: "#contact?interest=pond&tried=pond" },
    field,
  );
  assert.deepEqual(initial, {
    contact: true,
    interest: "pond",
    tried: "pond",
  });
  const url = contactLocationUrl(at("", "#contact"), initial);
  assert.equal(url, "/#contact?interest=pond&tried=pond");
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: "#contact?interest=pond&tried=pond" },
      field,
    ),
    initial,
  );
});

test("a valid tried value survives switching and clearing the topic", () => {
  const first = at("", "#contact?interest=gambit-deck&tried=gambit-deck");
  const initial = parseContactLocation(
    { search: first.search, hash: first.hash },
    field,
  );
  const switched = contactLocationUrl(first, {
    ...initial,
    interest: "pond",
  });
  assert.equal(switched, "/#contact?interest=pond&tried=gambit-deck");
  assert.deepEqual(
    parseContactLocation(
      { search: "", hash: "#contact?interest=pond&tried=gambit-deck" },
      field,
    ),
    {
      contact: true,
      interest: "pond",
      tried: "gambit-deck",
    },
  );

  const current = parseContactLocation(
    { search: "", hash: "#contact?interest=pond&tried=gambit-deck" },
    field,
  );
  const cleared = contactLocationUrl(
    at("", "#contact?interest=pond&tried=gambit-deck"),
    { ...current, interest: "all" },
  );
  assert.equal(cleared, "/#contact?tried=gambit-deck");
  assert.deepEqual(
    parseContactLocation({ search: "", hash: "#contact?tried=gambit-deck" }, field),
    {
      contact: true,
      interest: "all",
      tried: "gambit-deck",
    },
  );
});

test("unknown, empty, over-long and hostile tried values are dropped", () => {
  const hostileValues = [
    "",
    "unknown-try",
    "draw-a-card",
    "x".repeat(121),
    "draw-a-card%0A<script>alert(1)</script>",
    "../../etc/passwd",
    "aitlas",
    "all",
    "Pond",
    " pond",
  ];
  for (const tried of hostileValues) {
    const hash = `#contact?interest=pond&tried=${encodeURIComponent(tried)}`;
    const parsed = parseContactLocation({ search: "", hash }, field);
    assert.equal(parsed.contact, true);
    assert.equal(parsed.interest, "pond");
    assert.equal(
      Object.prototype.hasOwnProperty.call(parsed, "tried"),
      false,
      `${tried} must not be stored`,
    );
    const rewritten = contactLocationUrl(at("", hash), {
      contact: true,
      interest: "qart",
    });
    assert.ok(rewritten);
    assert.doesNotMatch(rewritten, /tried=/);
  }
});

test("the write-up remains navigation only and never sends or persists it", () => {
  const component = readFileSync(
    fileURLToPath(
      new URL("../src/components/portfolio/TryWriteLink.tsx", import.meta.url),
    ),
    "utf8",
  );
  const builder = readFileSync(
    fileURLToPath(new URL("../src/lib/try-write.ts", import.meta.url)),
    "utf8",
  );
  for (const source of [component, builder]) {
    assert.doesNotMatch(
      source,
      /localStorage|sessionStorage|indexedDB|sendBeacon|fetch\(|requestSubmit|type="submit"|mailto:/,
    );
  }
});
