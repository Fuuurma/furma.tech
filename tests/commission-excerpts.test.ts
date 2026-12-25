import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface Brief {
  text: string;
  interest: string;
}

interface Passage {
  id: string;
  index: number;
  text: string;
}

type Source =
  | { kind: "empty" }
  | { kind: "ready"; passages: Passage[] }
  | { kind: "error"; reason: string; message: string };

type Preview =
  | { kind: "empty" }
  | { kind: "over-limit"; goalLength: number; limit: number }
  | { kind: "ready"; brief: Brief; length: number };

type Apply =
  | { kind: "empty" }
  | { kind: "over-limit"; goalLength: number; limit: number }
  | { kind: "consent"; goal: string; brief: Brief }
  | { kind: "ready"; goal: string; brief: Brief };

interface ExcerptLib {
  EXCERPT_SOURCE_LIMIT: number;
  EXCERPT_PASSAGE_LIMIT: number;
  EXCERPT_GOAL_LIMIT: number;
  readExcerptSource(raw: string): Source;
  selectedExcerptPassages(source: Source, ids: readonly string[]): Passage[];
  selectedExcerptGoal(source: Source, ids: readonly string[]): string;
  applyExcerptGoal(
    existingGoal: string,
    proposedGoal: string,
    keepExisting: boolean,
  ): string;
  previewExcerptGoal(input: {
    goal: string;
    proofId?: string | null;
    timing?: string;
  }): Preview;
  excerptApply(input: {
    existingGoal: string;
    source: Source;
    selectedIds: readonly string[];
    keepExisting: boolean;
    proofId?: string | null;
    timing?: string;
    previewEdited: boolean;
    replaceEditedPreview: boolean;
  }): Apply;
}

let moduleCounter = 0;
let loaded: Promise<ExcerptLib> | undefined;

async function loadExcerpts(): Promise<ExcerptLib> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const depName = `.excerpt-examples-${suffix}.mjs`;
  const briefName = `.excerpt-brief-${suffix}.mjs`;
  const libName = `.excerpt-lib-${suffix}.mjs`;
  const depFile = fileURLToPath(new URL(`./${depName}`, import.meta.url));
  const briefFile = fileURLToPath(new URL(`./${briefName}`, import.meta.url));
  const libFile = fileURLToPath(new URL(`./${libName}`, import.meta.url));
  const transpile = (source: string, fileName: string) =>
    transpileModule(source, {
      compilerOptions: {
        jsx: JsxEmit.ReactJSX,
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName,
    }).outputText;
  const depSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  writeFileSync(depFile, transpile(depSource, "portfolio-examples.ts"));
  const briefSource = read("../src/lib/commission-brief.ts")
    .replace(/from\s+"@\/lib\/portfolio-examples"/, `from "./${depName}"`)
    .replace(/from\s+"@\/lib\/contact-link"/, `from "./${depName}"`);
  writeFileSync(briefFile, transpile(briefSource, "commission-brief.ts"));
  const libSource = read("../src/lib/commission-excerpts.ts")
    .replace(/from\s+"@\/lib\/commission-brief"/, `from "./${briefName}"`)
    .replace(/from\s+"@\/lib\/portfolio-examples"/, `from "./${depName}"`);
  writeFileSync(libFile, transpile(libSource, "commission-excerpts.ts"));
  try {
    return (await import(pathToFileURL(libFile).href)) as ExcerptLib;
  } finally {
    rmSync(depFile, { force: true });
    rmSync(briefFile, { force: true });
    rmSync(libFile, { force: true });
  }
}

function lib(): Promise<ExcerptLib> {
  loaded ??= loadExcerpts();
  return loaded;
}

test("blank lines split passages across LF and CRLF without keeping empty blocks", async () => {
  const { readExcerptSource } = await lib();
  const source = readExcerptSource(
    "First step.\r\nKeep this line.\r\n\r\nSecond step.\n\n\r\nThird step.\r\n \t \r\nFourth.",
  );
  assert.equal(source.kind, "ready");
  if (source.kind !== "ready") return;
  assert.deepEqual(
    source.passages.map((passage) => passage.text),
    [
      "First step.\nKeep this line.",
      "Second step.",
      "Third step.",
      "Fourth.",
    ],
  );
  assert.deepEqual(readExcerptSource("\r\n \r\n"), { kind: "empty" });
});

test("repeated paragraphs keep distinct positions and select independently", async () => {
  const { readExcerptSource, selectedExcerptGoal } = await lib();
  const source = readExcerptSource("Same paragraph.\n\nSame paragraph.");
  assert.equal(source.kind, "ready");
  if (source.kind !== "ready") return;
  assert.deepEqual(
    source.passages.map((passage) => passage.id),
    ["excerpt-1", "excerpt-2"],
  );
  assert.equal(selectedExcerptGoal(source, ["excerpt-2"]), "Same paragraph.");
  assert.equal(
    selectedExcerptGoal(source, ["excerpt-2", "excerpt-1"]),
    "Same paragraph.\n\nSame paragraph.",
  );
});

test("the goal follows document order whatever order the passages were clicked", async () => {
  const { readExcerptSource, selectedExcerptGoal } = await lib();
  const source = readExcerptSource("Alpha.\n\nBeta.\n\nGamma.");
  assert.equal(
    selectedExcerptGoal(source, ["excerpt-3", "excerpt-1"]),
    "Alpha.\n\nGamma.",
  );
  assert.equal(
    selectedExcerptGoal(source, ["excerpt-2", "excerpt-3", "excerpt-1"]),
    "Alpha.\n\nBeta.\n\nGamma.",
  );
});

test("an unselected private sentinel never reaches the goal", async () => {
  const { readExcerptSource, selectedExcerptGoal } = await lib();
  const source = readExcerptSource(
    "Public opener.\n\nPRIVATE SENTINEL: do not share.\n\nPublic close.",
  );
  assert.equal(source.kind, "ready");
  if (source.kind !== "ready") return;
  assert.equal(source.passages.length, 3);
  const goal = selectedExcerptGoal(source, ["excerpt-1", "excerpt-3"]);
  assert.equal(goal, "Public opener.\n\nPublic close.");
  assert.doesNotMatch(goal, /PRIVATE SENTINEL/);
  assert.doesNotMatch(goal, /do not share/);
});

test("replacing the source retires selections that only existed in the old one", async () => {
  const { readExcerptSource, selectedExcerptGoal, selectedExcerptPassages } =
    await lib();
  const before = readExcerptSource("Alpha.\n\nBeta.");
  const after = readExcerptSource("Gamma.");
  assert.equal(selectedExcerptGoal(after, ["excerpt-1", "excerpt-2"]), "Gamma.");
  assert.deepEqual(selectedExcerptPassages(after, ["excerpt-2"]), []);
  assert.equal(
    selectedExcerptGoal(before, ["excerpt-1", "excerpt-2"]),
    "Alpha.\n\nBeta.",
  );
});

test("an existing goal is kept only when the reader confirms it", async () => {
  const { applyExcerptGoal, readExcerptSource, excerptApply } = await lib();
  assert.equal(applyExcerptGoal("Mine.", "Theirs.", false), "Theirs.");
  assert.equal(applyExcerptGoal("Mine.", "Theirs.", true), "Mine.\n\nTheirs.");
  assert.equal(applyExcerptGoal("   ", "Theirs.", true), "Theirs.");
  assert.equal(applyExcerptGoal("Mine.", "   ", true), "Mine.");
  const source = readExcerptSource("Passage text.");
  const base = {
    existingGoal: "What I already wrote.",
    source,
    selectedIds: ["excerpt-1"],
    proofId: null,
    timing: "",
    previewEdited: false,
    replaceEditedPreview: false,
  };
  const replaced = excerptApply({ ...base, keepExisting: false });
  assert.equal(replaced.kind, "ready");
  if (replaced.kind === "ready") {
    assert.ok(replaced.goal.startsWith("Passage text."));
    assert.doesNotMatch(replaced.goal, /What I already wrote\./);
  }
  const kept = excerptApply({ ...base, keepExisting: true });
  assert.equal(kept.kind, "ready");
  if (kept.kind === "ready") {
    assert.equal(kept.goal, "What I already wrote.\n\nPassage text.");
  }
});

test("an edited preview needs explicit consent before it is regenerated", async () => {
  const { readExcerptSource, excerptApply } = await lib();
  const base = {
    existingGoal: "",
    source: readExcerptSource("One passage."),
    selectedIds: ["excerpt-1"],
    keepExisting: false,
    proofId: null,
    timing: "",
    previewEdited: true,
    replaceEditedPreview: false,
  };
  assert.equal(excerptApply(base).kind, "consent");
  assert.equal(
    excerptApply({ ...base, replaceEditedPreview: true }).kind,
    "ready",
  );
  assert.equal(excerptApply({ ...base, previewEdited: false }).kind, "ready");
});

test("bounds report an explicit error and never truncate", async () => {
  const {
    EXCERPT_PASSAGE_LIMIT,
    EXCERPT_SOURCE_LIMIT,
    readExcerptSource,
  } = await lib();
  const long = readExcerptSource("x".repeat(EXCERPT_SOURCE_LIMIT + 1));
  assert.equal(long.kind, "error");
  if (long.kind === "error") {
    assert.equal(long.reason, "source-too-long");
    assert.match(long.message, /12,001 characters/);
    assert.match(long.message, /12,000/);
  }
  assert.equal(readExcerptSource("x".repeat(EXCERPT_SOURCE_LIMIT)).kind, "ready");

  const many = Array.from(
    { length: EXCERPT_PASSAGE_LIMIT + 1 },
    (_, index) => `Paragraph ${index + 1}.`,
  ).join("\n\n");
  const tooMany = readExcerptSource(many);
  assert.equal(tooMany.kind, "error");
  if (tooMany.kind === "error") {
    assert.equal(tooMany.reason, "too-many-passages");
    assert.match(tooMany.message, new RegExp(`${EXCERPT_PASSAGE_LIMIT + 1} passages`));
    assert.match(tooMany.message, new RegExp(`up to ${EXCERPT_PASSAGE_LIMIT}`));
  }
  const atLimit = readExcerptSource(
    Array.from(
      { length: EXCERPT_PASSAGE_LIMIT },
      (_, index) => `Paragraph ${index + 1}.`,
    ).join("\n\n"),
  );
  assert.equal(atLimit.kind, "ready");
  if (atLimit.kind === "ready") {
    assert.equal(atLimit.passages.length, EXCERPT_PASSAGE_LIMIT);
  }
});

test("the complete preview carries timing and proof and explains the limit", async () => {
  const { EXCERPT_GOAL_LIMIT, previewExcerptGoal } = await lib();
  const ready = previewExcerptGoal({
    goal: "I need a planner for our studio.",
    proofId: "pond",
    timing: "next month",
  });
  assert.equal(ready.kind, "ready");
  if (ready.kind === "ready") {
    assert.match(ready.brief.text, /Closest proof I looked at: Pond/);
    assert.match(ready.brief.text, /Timing on my side: next month/);
    assert.equal(ready.brief.interest, "pond");
    assert.equal(ready.length, ready.brief.text.length);
  }
  assert.equal(previewExcerptGoal({ goal: "  " }).kind, "empty");
  const goalOverflow = previewExcerptGoal({ goal: "a".repeat(2001) });
  assert.equal(goalOverflow.kind, "over-limit");
  const proofOverflow = previewExcerptGoal({
    goal: "a".repeat(1990),
    proofId: "pond",
    timing: "b".repeat(50),
  });
  assert.equal(proofOverflow.kind, "over-limit");
  if (proofOverflow.kind === "over-limit") {
    assert.equal(proofOverflow.limit, EXCERPT_GOAL_LIMIT);
    assert.equal(proofOverflow.goalLength, 1990);
  }
});

test("application is blocked while the letter is empty or over the limit", async () => {
  const { readExcerptSource, excerptApply } = await lib();
  const source = readExcerptSource("Short passage.");
  const base = {
    existingGoal: "",
    source,
    selectedIds: ["excerpt-1"],
    keepExisting: false,
    proofId: null,
    timing: "",
    previewEdited: false,
    replaceEditedPreview: false,
  };
  assert.equal(excerptApply({ ...base, selectedIds: [] }).kind, "empty");
  assert.equal(
    excerptApply({
      ...base,
      keepExisting: true,
      existingGoal: "a".repeat(1990),
      timing: "b".repeat(50),
    }).kind,
    "over-limit",
  );
  assert.equal(excerptApply(base).kind, "ready");
});

test("the picker is a collapsed native disclosure with labelled checkboxes", () => {
  const source = read("../src/components/home/CommissionExcerpts.tsx");
  assert.match(source, /<details/);
  assert.match(source, /<summary/);
  assert.match(source, /const \[open, setOpen\] = useState\(false\)/);
  assert.match(source, /const \[selectedIds, setSelectedIds\] = useState<string\[\]>\(\[\]\)/);
  assert.match(source, /type="checkbox"/);
  assert.match(source, /<label/);
  assert.match(source, /htmlFor="commission-excerpt-source"/);
  assert.match(source, /id="commission-excerpt-source"/);
  assert.match(source, /selectedExcerptGoal\(parsed, selectedIds\)/);
  assert.match(source, /setSource\(value\);\s*setSelectedIds\(\[\]\);/);
  assert.match(source, /Replace the letter preview I edited with this one\./);
});

test("applying is explicit, clears the picker and returns focus to the goal", () => {
  const excerpts = read("../src/components/home/CommissionExcerpts.tsx");
  const brief = read("../src/components/home/CommissionBrief.tsx");
  assert.match(excerpts, /disabled=\{apply\.kind !== "ready"\}/);
  assert.match(excerpts, /if \(apply\.kind !== "ready"\) return;/);
  assert.match(excerpts, /onApplyGoal\(apply\.goal\)/);
  assert.match(excerpts, /setSource\(""\);\s*setSelectedIds\(\[\]\);/);
  assert.doesNotMatch(excerpts, /useEffect/);
  assert.match(brief, /const \[pickerKey, setPickerKey\] = useState\(0\)/);
  assert.match(brief, /key=\{pickerKey\}/);
  assert.match(brief, /setPickerKey\(\(current\) => current \+ 1\)/);
  assert.match(brief, /goalRef\.current\?\.focus\(\)/);
  assert.match(brief, /ref=\{goalRef\}/);
});

test("the raw brief stays out of fields, URLs, storage and analytics", () => {
  const excerpts = read("../src/components/home/CommissionExcerpts.tsx");
  const logic = read("../src/lib/commission-excerpts.ts");
  assert.doesNotMatch(
    excerpts,
    /localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon|trackEvent|history\.|location\./,
  );
  assert.doesNotMatch(
    logic,
    /localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon|trackEvent|window\.|document\./,
  );
  const sourceField = excerpts.match(/<textarea[\s\S]*?\/>/);
  assert.ok(sourceField, "the brief field must exist");
  assert.doesNotMatch(sourceField[0], /name=/);
  assert.match(sourceField[0], /value=\{source\}/);
  assert.equal((excerpts.match(/\{source\}/g) ?? []).length, 1);
});

test("rendered passages, goal and preview wrap long unbroken text", () => {
  const excerpts = read("../src/components/home/CommissionExcerpts.tsx");
  assert.equal(
    (excerpts.match(/\[overflow-wrap:anywhere\]/g) ?? []).length,
    4,
    "passage, proposed goal, letter preview and summary label must wrap anywhere",
  );
  assert.match(excerpts, /min-w-0/);
});

test("only the existing letter action hands the brief over", () => {
  const excerpts = read("../src/components/home/CommissionExcerpts.tsx");
  const brief = read("../src/components/home/CommissionBrief.tsx");
  const home = read("../src/components/home/PlasticHome.tsx");
  assert.match(brief, /trackEvent\(["']commission_brief_used["']/);
  assert.match(brief, /onUseBrief\(previewText, composed\.interest\)/);
  assert.match(brief, /Use this in my letter/);
  assert.match(brief, /disabled=\{!composed\}/);
  assert.match(home, /<CommissionBrief onUseBrief=\{handleUseBrief\} \/>/);
  assert.doesNotMatch(excerpts, /onUseBrief|trackEvent/);
});
