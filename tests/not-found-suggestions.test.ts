import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { ARCHIVED_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";

type NotFoundSuggestion = {
  id: string;
  label: string;
  detail: string;
  href: string;
  kind: "product" | "route";
  live?: string;
};

type SuggestionsModule = {
  suggestRoutesForPath: (pathname: string, max?: number) => NotFoundSuggestion[];
};

const root = (path: string) =>
  fileURLToPath(new URL(`../${path}`, import.meta.url));

const read = (path: string) => readFileSync(root(path), "utf8");

async function loadSuggestions(): Promise<SuggestionsModule> {
  const name = `.not-found-suggestions-${process.pid}.mjs`;
  const file = fileURLToPath(new URL(`./${name}`, import.meta.url));
  const source = read("src/lib/not-found-suggestions.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "not-found-suggestions.ts",
  }).outputText;
  writeFileSync(file, transpiled);
  try {
    return (await import(pathToFileURL(file).href)) as SuggestionsModule;
  } finally {
    rmSync(file, { force: true });
  }
}

function hrefs(suggestions: NotFoundSuggestion[]): string[] {
  return suggestions.map((suggestion) => suggestion.href);
}

function ids(suggestions: NotFoundSuggestion[]): string[] {
  return suggestions.map((suggestion) => suggestion.id);
}

test("token matching hits the right products/routes for typos and legacy-like paths", async () => {
  const { suggestRoutesForPath } = await loadSuggestions();

  const renfe = suggestRoutesForPath("/renfe");
  assert.ok(ids(renfe).includes("putarenfe"), "renfe should suggest the Renfe project");
  assert.equal(renfe[0]?.href, "/portfolio/putarenfe");

  const triailNotes = suggestRoutesForPath("/portfolio/triail-notes");
  assert.ok(ids(triailNotes).includes("triail"), "triail-notes should suggest Triail");
  assert.ok(
    hrefs(triailNotes).includes("/portfolio/triail"),
    "triail-notes should link to the Triail case page",
  );

  const ticTac = suggestRoutesForPath("/tic-tac");
  assert.ok(ids(ticTac).includes("tic-tac-toe"), "tic-tac should suggest Tic-Tac-Toe");

  const contact = suggestRoutesForPath("/contact");
  assert.ok(hrefs(contact).includes("/#contact"), "contact should suggest the contact route");

  const films = suggestRoutesForPath("/films");
  assert.deepEqual(films, [], "films has no honest match");
});

test("archived project paths never suggest archived routes", async () => {
  const { suggestRoutesForPath } = await loadSuggestions();
  const archivedHrefs = new Set(ARCHIVED_PROJECTS.map((project) => project.href));
  const archivedIds = new Set(ARCHIVED_PROJECTS.map((project) => project.id));

  for (const pathname of ["/portfolio/aitlas", "/financehub", "/portfolio/pond-notes"]) {
    const suggestions = suggestRoutesForPath(pathname);
    for (const suggestion of suggestions) {
      assert.ok(!archivedHrefs.has(suggestion.href), `${pathname} must not suggest ${suggestion.href}`);
      assert.ok(!archivedIds.has(suggestion.id), `${pathname} must not suggest archived id ${suggestion.id}`);
    }
  }

  const financehub = suggestRoutesForPath("/financehub");
  assert.deepEqual(financehub, [], "an archived-only slug should not produce a route suggestion");
});

test("unrelated paths return []", async () => {
  const { suggestRoutesForPath } = await loadSuggestions();
  assert.deepEqual(suggestRoutesForPath("/zzzz-unknown"), []);
  assert.deepEqual(suggestRoutesForPath(""), []);
  assert.deepEqual(suggestRoutesForPath("/"), []);
});

test("max limit is enforced", async () => {
  const { suggestRoutesForPath } = await loadSuggestions();
  const limited = suggestRoutesForPath("/portfolio/triail-notes", 1);
  assert.equal(limited.length, 1);

  const capped = suggestRoutesForPath("/portfolio/triail-notes", 2);
  assert.ok(capped.length <= 2);

  const defaults = suggestRoutesForPath("/tic-tac-toe-vanish");
  assert.ok(defaults.length <= 3);
  assert.ok(defaults.length > 0);
});

test("suggestions only reference live catalogue routes", async () => {
  const { suggestRoutesForPath } = await loadSuggestions();
  const allowedHrefs = new Set([
    ...HOME_PROJECTS.map((project) => project.href),
    "/portfolio",
    "/showcase",
    "/privacy",
    "/#contact",
  ]);
  const samples = [
    "/renfe",
    "/portfolio/triail-notes",
    "/tic-tac",
    "/contact",
    "/showcase",
    "/privacy",
    "/qart-code",
  ];
  for (const sample of samples) {
    for (const suggestion of suggestRoutesForPath(sample)) {
      assert.ok(allowedHrefs.has(suggestion.href), `unexpected href: ${suggestion.href}`);
      assert.equal(typeof suggestion.label, "string");
      assert.equal(typeof suggestion.detail, "string");
      assert.ok(suggestion.label.length > 0);
    }
  }
});

test("NotFoundRecovery.tsx does not import trackEvent or call fetch", () => {
  const source = read("src/components/studio/NotFoundRecovery.tsx");
  assert.ok(!source.includes("trackEvent"), "NotFoundRecovery must not import trackEvent");
  assert.ok(!source.includes("fetch("), "NotFoundRecovery must not call fetch");
  assert.ok(!source.includes("localStorage"), "NotFoundRecovery must not use localStorage");
  assert.ok(source.includes("usePathname"), "NotFoundRecovery must read the pathname");
  assert.ok(source.includes("suggestRoutesForPath"), "NotFoundRecovery must use suggestRoutesForPath");
});

test("src/app/not-found.tsx mounts NotFoundRecovery", () => {
  const source = read("src/app/not-found.tsx");
  assert.match(source, /import\s*\{[^}]*NotFoundRecovery[^}]*\}\s*from\s*"@\/components\/studio\/NotFoundRecovery"/);
  assert.ok(source.includes("<NotFoundRecovery"), "not-found.tsx must mount NotFoundRecovery");
  assert.ok(source.includes("plastic-label"), "not-found.tsx must preserve the editorial grid");
  assert.ok(source.includes("plastic-headline"), "not-found.tsx must preserve the headline");
  assert.ok(source.includes("plastic-cta"), "not-found.tsx must preserve the primary CTA");
  assert.ok(source.includes("Back to home"));
  assert.ok(source.includes("Browse portfolio"));
  assert.ok(source.includes("Contact"));
});
