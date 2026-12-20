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
  BLOXS_PROVENANCE_SAMPLES,
  BLOXS_SAMPLE_DISCLAIMER,
  buildBloxsTakeaway,
  createBloxsTakeawayCopyHandoff,
  type BloxsTakeawayCopyOutcome,
} from "../src/lib/bloxs-provenance.ts";

const PROVENANCE_FIELDS = [
  "piece",
  "source",
  "licence",
  "mechanics",
  "notTaken",
  "rebuilt",
] as const;

const FIELD_LABELS = [
  "Piece",
  "Named source",
  "Licence",
  "Mechanics studied",
  "Deliberately not taken",
  "Rebuilt note",
] as const;

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
  reject: (error: unknown) => void;
}

function deferred(): Deferred {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface ClipboardSpy {
  writes: string[];
  writeText: (text: string) => Promise<void>;
}

function clipboardSpy(impl?: (text: string) => Promise<void>): ClipboardSpy {
  const writes: string[] = [];
  return {
    writes,
    writeText: (text: string) => {
      writes.push(text);
      return impl === undefined ? Promise.resolve() : impl(text);
    },
  };
}

test("every sample id builds a Markdown account carrying all six fields and the disclaimer", () => {
  assert.equal(BLOXS_PROVENANCE_SAMPLES.length, 3);
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    const brief = buildBloxsTakeaway(record.id);
    assert.ok(brief !== null, `${record.id} must produce a brief`);
    assert.match(brief, /^# /m, `${record.id} brief needs a Markdown heading`);
    for (const field of PROVENANCE_FIELDS) {
      assert.ok(
        brief.includes(record[field]),
        `${record.id} brief must carry the ${field} value`,
      );
    }
    for (const label of FIELD_LABELS) {
      assert.ok(
        brief.includes(label),
        `${record.id} brief must label the ${label} field`,
      );
    }
    assert.ok(
      brief.includes(BLOXS_SAMPLE_DISCLAIMER),
      `${record.id} brief must carry the sample disclaimer`,
    );
  }
});

test("unknown ids yield no copyable claim", () => {
  for (const id of [
    "missing-piece",
    "",
    "dialog",
    "DIALOG-FOCUS",
    " toast-stack ",
    "constructor",
    "__proto__",
  ]) {
    assert.equal(buildBloxsTakeaway(id), null, `${id} must not produce a brief`);
  }
});

test("the brief claims no publication and carries no live URL", () => {
  for (const record of BLOXS_PROVENANCE_SAMPLES) {
    const brief = buildBloxsTakeaway(record.id);
    assert.ok(brief !== null);
    assert.doesNotMatch(brief, /https?:\/\//);
    assert.doesNotMatch(brief, /www\./i);
    assert.doesNotMatch(brief, /\]\(/, "the brief must not embed links");
    assert.doesNotMatch(brief, /published|now live|available at/i);
  }
});

test("a resolved clipboard write reports copied only after the promise settles", async () => {
  const gate = deferred();
  const clipboard = clipboardSpy(() => gate.promise);
  const handoff = createBloxsTakeawayCopyHandoff(() => clipboard);
  const outcomes: BloxsTakeawayCopyOutcome[] = [];
  const started = handoff.copy("dialog-focus", (outcome) =>
    outcomes.push(outcome),
  );
  assert.equal(started, true);
  assert.equal(clipboard.writes.length, 1);
  assert.equal(clipboard.writes[0], buildBloxsTakeaway("dialog-focus"));
  assert.equal(outcomes.length, 0, "no acknowledgement while the write is pending");
  gate.resolve();
  await tick();
  assert.deepEqual(outcomes, [{ kind: "copied" }]);
});

test("overlapping writes are refused while a clipboard write is in flight", async () => {
  const gate = deferred();
  const clipboard = clipboardSpy(() => gate.promise);
  const handoff = createBloxsTakeawayCopyHandoff(() => clipboard);
  const outcomes: BloxsTakeawayCopyOutcome[] = [];
  assert.equal(
    handoff.copy("dialog-focus", (outcome) => outcomes.push(outcome)),
    true,
  );
  assert.equal(
    handoff.copy("toast-stack", (outcome) => outcomes.push(outcome)),
    false,
    "a second copy during a pending write must be refused",
  );
  assert.equal(clipboard.writes.length, 1);
  gate.resolve();
  await tick();
  assert.deepEqual(outcomes, [{ kind: "copied" }]);
});

test("a rejected write reports manual and a retry can still copy", async () => {
  let calls = 0;
  const clipboard = clipboardSpy(() => {
    calls += 1;
    return calls === 1
      ? Promise.reject(new Error("denied"))
      : Promise.resolve();
  });
  const handoff = createBloxsTakeawayCopyHandoff(() => clipboard);
  const outcomes: BloxsTakeawayCopyOutcome[] = [];
  handoff.copy("command-list", (outcome) => outcomes.push(outcome));
  await tick();
  assert.deepEqual(outcomes, [{ kind: "manual" }]);
  const retried = handoff.copy("command-list", (outcome) =>
    outcomes.push(outcome),
  );
  assert.equal(retried, true);
  await tick();
  assert.deepEqual(outcomes, [{ kind: "manual" }, { kind: "copied" }]);
  assert.equal(clipboard.writes.length, 2);
});

test("a synchronously throwing clipboard reports manual", () => {
  const clipboard = {
    writeText: () => {
      throw new Error("denied");
    },
  };
  const handoff = createBloxsTakeawayCopyHandoff(() => clipboard);
  const outcomes: BloxsTakeawayCopyOutcome[] = [];
  const started = handoff.copy("toast-stack", (outcome) =>
    outcomes.push(outcome),
  );
  assert.equal(started, false);
  assert.deepEqual(outcomes, [{ kind: "manual" }]);
});

test("a missing or throwing clipboard reports manual without a write", () => {
  const outcomes: BloxsTakeawayCopyOutcome[] = [];
  const missing = createBloxsTakeawayCopyHandoff(() => undefined);
  assert.equal(
    missing.copy("dialog-focus", (outcome) => outcomes.push(outcome)),
    false,
  );
  const throwing = createBloxsTakeawayCopyHandoff(() => {
    throw new Error("no navigator");
  });
  assert.equal(
    throwing.copy("dialog-focus", (outcome) => outcomes.push(outcome)),
    false,
  );
  assert.deepEqual(outcomes, [{ kind: "manual" }, { kind: "manual" }]);
});

test("invalidate suppresses stale completions so A to B to A cannot revive old feedback", async () => {
  const gate = deferred();
  const clipboard = clipboardSpy(() => gate.promise);
  const handoff = createBloxsTakeawayCopyHandoff(() => clipboard);
  const stale: BloxsTakeawayCopyOutcome[] = [];
  assert.equal(
    handoff.copy("dialog-focus", (outcome) => stale.push(outcome)),
    true,
  );
  handoff.invalidate();
  handoff.invalidate();
  gate.resolve();
  await tick();
  assert.equal(stale.length, 0, "a stale completion must not report an outcome");
  const fresh: BloxsTakeawayCopyOutcome[] = [];
  const retried = handoff.copy("toast-stack", (outcome) =>
    fresh.push(outcome),
  );
  assert.equal(retried, true, "the write guard must release after the stale settle");
  await tick();
  assert.deepEqual(fresh, [{ kind: "copied" }]);
});

test("copying an unknown id makes no clipboard claim and no outcome", () => {
  const clipboard = clipboardSpy();
  const handoff = createBloxsTakeawayCopyHandoff(() => clipboard);
  const outcomes: BloxsTakeawayCopyOutcome[] = [];
  const started = handoff.copy("missing-piece", (outcome) =>
    outcomes.push(outcome),
  );
  assert.equal(started, false);
  assert.equal(clipboard.writes.length, 0);
  assert.equal(outcomes.length, 0);
});

interface ProvenanceComponentModule {
  BloxsProvenance: () => React.ReactNode;
  BloxsTakeawayCopy: (props: {
    pieceName: string;
    brief: string;
    state: { kind: string };
    onCopy: () => void;
  }) => React.ReactNode;
}

let moduleCounter = 0;

async function loadProvenanceComponent(): Promise<ProvenanceComponentModule> {
  const source = read("../src/components/portfolio/BloxsProvenance.tsx").replace(
    /from\s+"@\/lib\/bloxs-provenance"/,
    'from "../src/lib/bloxs-provenance.ts"',
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "BloxsProvenance.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(
      `./.bloxs-takeaway-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as ProvenanceComponentModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

test("the inspector binds the copy action to the same selectedId without DOM inference", () => {
  const source = read("../src/components/portfolio/BloxsProvenance.tsx");
  assert.match(source, /createBloxsTakeawayCopyHandoff\(\)/);
  assert.match(source, /buildBloxsTakeaway\(selectedId\)/);
  assert.match(source, /handoff\.copy\(selectedId/);
  assert.match(source, /handoff\.invalidate\(\)/);
  assert.match(source, /<BloxsProvenanceView/);
  assert.match(source, /<BloxsTakeawayCopy/);
  assert.match(source, /onSelect=\{handleSelect\}/);
  assert.doesNotMatch(source, /MutationObserver|querySelector|document\.|window\./);
  assert.doesNotMatch(source, /createObjectURL|\.download\s*=|new Blob\(/);
});

test("selection changes invalidate pending feedback before the selection updates", () => {
  const source = read("../src/components/portfolio/BloxsProvenance.tsx");
  const selectAt = source.indexOf("const handleSelect");
  assert.ok(selectAt !== -1, "the inspector must route selection through one handler");
  const body = source.slice(selectAt, selectAt + 700);
  const invalidateAt = body.indexOf("handoff.invalidate()");
  const clearAt = body.indexOf('setCopyState({ kind: "idle" })');
  const updateAt = body.indexOf("setSelectedId(id)");
  assert.ok(invalidateAt !== -1 && clearAt !== -1 && updateAt !== -1);
  assert.ok(
    invalidateAt < clearAt && clearAt < updateAt,
    "feedback must be invalidated before the selection state updates",
  );
  assert.match(source, /useEffect\(\(\) => \(\) => handoff\.invalidate\(\)/);
});

test("the copy action is hydration-gated, piece-named, keyboard-focusable and polite", () => {
  const source = read("../src/components/portfolio/BloxsProvenance.tsx");
  assert.match(source, /hydrated && brief !== null/);
  assert.match(source, /aria-label=\{`Copy the provenance brief for \$\{pieceName\}`\}/);
  assert.match(source, /role="status"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /min-h-\[44px\]/);
  assert.match(source, /focus-visible:outline-2/);
  assert.match(source, /type="button"/);
  assert.match(source, /p-5 md:p-6/);
  assert.match(source, /disabled=\{state\.kind === "pending"\}/);
});

test("analytics loads track-event on demand and reports only the copied outcome", () => {
  const source = read("../src/components/portfolio/BloxsProvenance.tsx");
  assert.match(source, /import\(["']@\/lib\/track-event["']\)/);
  const gateAt = source.indexOf('outcome.kind === "copied"');
  const callAt = source.indexOf("reportBloxsTakeawayCopy();");
  assert.ok(gateAt !== -1, "the copied outcome must gate the report");
  assert.ok(callAt !== -1 && callAt > gateAt);
  assert.match(
    source,
    /trackEvent\(\s*"bloxs_takeaway_copy"\s*,\s*\{\s*product:\s*"bloxs"\s*\}\)/,
  );
  assert.match(source, /\.catch\(/, "analytics failures must be isolated");
});

test("the server render still shows no buttons and no copy panel", async () => {
  const { BloxsProvenance } = await loadProvenanceComponent();
  const markup = renderToStaticMarkup(createElement(BloxsProvenance));
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.doesNotMatch(markup, /Copy brief|Take the record/);
  assert.match(markup, /<dl/);
});

test("the hydrated copy panel renders a piece-named button, polite status and no manual box", async () => {
  const { BloxsTakeawayCopy } = await loadProvenanceComponent();
  const brief = buildBloxsTakeaway("dialog-focus");
  assert.ok(brief !== null);
  const markup = renderToStaticMarkup(
    createElement(BloxsTakeawayCopy, {
      pieceName: "Dialog",
      brief,
      state: { kind: "idle" },
      onCopy: () => {},
    }),
  );
  assert.equal(markup.match(/<button/g)?.length, 1);
  assert.match(markup, /aria-label="Copy the provenance brief for Dialog"/);
  assert.match(markup, /type="button"/);
  assert.match(markup, /min-h-\[44px\]/);
  assert.match(markup, /focus-visible:outline-2/);
  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-live="polite"/);
  assert.doesNotMatch(markup, /<textarea/);
});

test("the manual state exposes the exact brief as selectable text", async () => {
  const { BloxsTakeawayCopy } = await loadProvenanceComponent();
  const brief = buildBloxsTakeaway("command-list");
  assert.ok(brief !== null);
  const markup = renderToStaticMarkup(
    createElement(BloxsTakeawayCopy, {
      pieceName: "Command menu",
      brief,
      state: { kind: "manual" },
      onCopy: () => {},
    }),
  );
  assert.match(markup, /<textarea/);
  assert.match(markup, /readOnly|readonly/);
  assert.match(markup, /aria-label="Copy the Command menu brief from here"/);
  assert.ok(markup.includes("Command menu"));
  assert.ok(markup.includes("cmdk"));
  assert.match(markup, /focus-visible:outline-2/);
});

test("copied and pending states surface polite feedback and the pending state disables the button", async () => {
  const { BloxsTakeawayCopy } = await loadProvenanceComponent();
  const brief = buildBloxsTakeaway("toast-stack");
  assert.ok(brief !== null);
  const copied = renderToStaticMarkup(
    createElement(BloxsTakeawayCopy, {
      pieceName: "Toast",
      brief,
      state: { kind: "copied" },
      onCopy: () => {},
    }),
  );
  assert.match(copied, /Copied the “Toast” brief/);
  const pending = renderToStaticMarkup(
    createElement(BloxsTakeawayCopy, {
      pieceName: "Toast",
      brief,
      state: { kind: "pending" },
      onCopy: () => {},
    }),
  );
  assert.match(pending, /disabled=""/);
  assert.match(pending, /Copying the brief/);
});

test("the bloxs page keeps the inspector mounted once beside the source download", () => {
  const page = read("../src/app/portfolio/bloxs/page.tsx");
  assert.equal(page.match(/<BloxsProvenance \/>/g)?.length, 1);
  assert.equal(page.match(/<BloxsPieceSource \/>/g)?.length, 1);
  const provenanceAt = page.indexOf("<BloxsProvenance />");
  const sourceAt = page.indexOf("<BloxsPieceSource />");
  assert.ok(
    provenanceAt !== -1 && sourceAt > provenanceAt,
    "the inspector must stay mounted before the source download",
  );
});
