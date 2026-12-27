import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from "typescript";
import {
  buildBloxsOwnPieceMarkdown,
  checkBloxsOwnPiece,
} from "../src/lib/bloxs-own-piece.ts";
import type {
  BloxsOwnPieceCheck,
  BloxsOwnPieceInput,
} from "../src/lib/bloxs-own-piece.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return {
        url: new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
        shortCircuit: true,
      };
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL !== undefined &&
      !/\.[a-zA-Z]+$/.test(specifier)
    ) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const LICENCE_GAP = "Licence must be named before anything is rebuilt";
const FOOTER = "_Your Bloxs provenance record — Furma.tech_";

const COMPLETE: BloxsOwnPieceInput = {
  piece: "Popover",
  source: "Radix Primitives",
  licence: "MIT",
  mechanics: "Anchoring a panel to its trigger and closing on outside press.",
  notTaken: "The collision-aware positioning engine.",
};

const FIELD_KEYS = [
  "piece",
  "source",
  "licence",
  "mechanics",
  "notTaken",
] as const;

function check(patch: Partial<BloxsOwnPieceInput>): BloxsOwnPieceCheck {
  return checkBloxsOwnPiece({ ...COMPLETE, ...patch });
}

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const componentSource = read("../src/components/portfolio/BloxsOwnPiece.tsx");
const pageSource = read("../src/app/portfolio/bloxs/page.tsx");

test("a complete record is ready with no gaps", () => {
  assert.deepEqual(checkBloxsOwnPiece(COMPLETE), {
    verdict: "ready",
    gaps: [],
  });
});

test("every blank field becomes its own named gap", () => {
  const named: readonly (readonly [keyof BloxsOwnPieceInput, string])[] = [
    ["piece", "Piece is missing"],
    ["source", "Named source is missing"],
    ["mechanics", "Mechanics studied are missing"],
    ["notTaken", "Deliberately not taken is missing"],
  ];
  for (const [key, gap] of named) {
    const result = check({ [key]: "" });
    assert.equal(result.verdict, "gaps", `${key} must block the verdict`);
    assert.deepEqual(result.gaps, [gap]);
  }
  const licence = check({ licence: "" });
  assert.equal(licence.verdict, "gaps");
  assert.deepEqual(licence.gaps, [LICENCE_GAP]);
});

test("whitespace-only values count as blank", () => {
  for (const key of FIELD_KEYS) {
    const result = check({ [key]: "  \n\t " });
    assert.equal(result.verdict, "gaps", `${key} with whitespace must block`);
  }
  assert.deepEqual(check({ piece: "   " }).gaps, ["Piece is missing"]);
  assert.deepEqual(check({ source: "\n" }).gaps, ["Named source is missing"]);
});

test("every disqualifying licence spelling yields the licence gap", () => {
  for (const licence of [
    "",
    "   ",
    "unknown",
    "UNKNOWN",
    "None",
    "n/a",
    "N/A",
    "proprietary",
    " Proprietary ",
  ]) {
    const result = check({ licence });
    assert.equal(
      result.verdict,
      "gaps",
      `licence ${JSON.stringify(licence)} must block`,
    );
    assert.deepEqual(result.gaps, [LICENCE_GAP]);
  }
});

test("a named licence passes and the check stays a record check", () => {
  for (const licence of [
    "MIT",
    "  MIT  ",
    "Apache-2.0",
    "BSD-3-Clause",
    "CC-BY-4.0",
    "nonetheless",
  ]) {
    assert.deepEqual(
      check({ licence }).gaps,
      [],
      `${licence} is a named licence`,
    );
  }
});

test("all blank fields report every gap in field order", () => {
  const result = checkBloxsOwnPiece({
    piece: "",
    source: "",
    licence: "",
    mechanics: "",
    notTaken: "",
  });
  assert.equal(result.verdict, "gaps");
  assert.deepEqual(result.gaps, [
    "Piece is missing",
    "Named source is missing",
    LICENCE_GAP,
    "Mechanics studied are missing",
    "Deliberately not taken is missing",
  ]);
});

test("the Markdown carries every field, its label and the footer", () => {
  const markdown = buildBloxsOwnPieceMarkdown(COMPLETE);
  assert.match(markdown, /^# Bloxs piece: Popover/m);
  const lines: readonly (readonly [string, string])[] = [
    ["Piece", COMPLETE.piece],
    ["Named source", COMPLETE.source],
    ["Licence", COMPLETE.licence],
    ["Mechanics studied", COMPLETE.mechanics],
    ["Deliberately not taken", COMPLETE.notTaken],
  ];
  for (const [label, value] of lines) {
    assert.ok(
      markdown.includes(`- **${label}:** ${value}`),
      `the record must carry the ${label} line`,
    );
  }
  assert.ok(markdown.endsWith(`${FOOTER}\n`));
  assert.doesNotMatch(markdown, /permits?|reuse|legal|liab/i);
});

test("the component keeps the verdict polite and the work local", () => {
  assert.match(componentSource, /role="status"/);
  assert.match(componentSource, /aria-live="polite"/);
  assert.match(componentSource, /min-h-\[44px\]/);
  assert.doesNotMatch(
    componentSource,
    /localStorage|sessionStorage|indexedDB|document\.cookie/,
  );
  assert.doesNotMatch(
    componentSource,
    /fetch\(|XMLHttpRequest|sendBeacon/,
  );
  assert.doesNotMatch(componentSource, /style=\{/);
});

test("the component tracks only the product and the verdict", () => {
  assert.match(componentSource, /from "@\/lib\/track-event"/);
  const callAt = componentSource.indexOf('trackEvent("byo_piece_checked"');
  assert.notEqual(callAt, -1, "the check must report its event");
  const call = componentSource.slice(
    callAt,
    componentSource.indexOf(");", callAt) + 2,
  );
  const payload = call.slice(call.indexOf("{"), call.indexOf("}") + 1);
  assert.match(payload, /product: "bloxs"/);
  assert.match(payload, /verdict:/);
  assert.doesNotMatch(
    payload,
    /piece|source|licence|mechanics|notTaken|input/i,
    "no field content may travel with the event",
  );
});

test("the copy is acknowledged only after the clipboard resolves", () => {
  const writeAt = componentSource.indexOf("writeText(");
  assert.notEqual(writeAt, -1);
  const thenAt = componentSource.indexOf(".then(", writeAt);
  assert.notEqual(thenAt, -1);
  const copiedAt = componentSource.indexOf('"copied"', thenAt);
  const errorAt = componentSource.indexOf('"error"', thenAt);
  assert.ok(
    copiedAt > thenAt && errorAt > thenAt,
    "both copy outcomes must settle from the write promise",
  );
  assert.match(componentSource, /disabled=\{[^}]*ready[^}]*\}/);
});

test("the bloxs page mounts the own-piece record directly after the inspector", () => {
  assert.match(
    pageSource,
    /import \{ BloxsOwnPiece \} from "@\/components\/portfolio\/BloxsOwnPiece";/,
  );
  assert.equal(pageSource.match(/<BloxsOwnPiece \/>/g)?.length, 1);
  assert.match(pageSource, /<BloxsProvenance \/>\s*<BloxsOwnPiece \/>/);
});

type CopyState = "idle" | "copied" | "error";

interface OwnPieceViewProps {
  input: BloxsOwnPieceInput;
  checked: BloxsOwnPieceCheck | null;
  copyState: CopyState;
  letterHref: string | null;
  onEdit: (key: keyof BloxsOwnPieceInput, value: string) => void;
  onCheck: () => void;
  onCopy: () => void;
}

interface OwnPieceModule {
  BloxsOwnPiece: () => React.ReactNode;
  BloxsOwnPieceView: (props: OwnPieceViewProps) => React.ReactNode;
}

let moduleCounter = 0;

async function loadOwnPieceModule(): Promise<OwnPieceModule> {
  const source = componentSource
    .replace(/from\s+"@\/lib\/bloxs-own-piece"/g, 'from "../src/lib/bloxs-own-piece.ts"')
    .replace(/from\s+"@\/lib\/bloxs-verdict-travel"/g, 'from "../src/lib/bloxs-verdict-travel.ts"')
    .replace(/from\s+"@\/lib\/try-verdict-letter"/g, 'from "../src/lib/try-verdict-letter.ts"')
    .replace(/from\s+"@\/lib\/try-takeaway"/g, 'from "../src/lib/try-takeaway.ts"')
    .replace(/from\s+"@\/lib\/track-event"/g, 'from "../src/lib/track-event.ts"');
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "BloxsOwnPiece.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(
      `./.bloxs-own-piece-${process.pid}-${moduleCounter}.mjs`,
      import.meta.url,
    ),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as OwnPieceModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: OwnPieceModule["BloxsOwnPieceView"],
  props: Partial<OwnPieceViewProps> = {},
): string {
  return renderToStaticMarkup(
    createElement(view, {
      input: COMPLETE,
      checked: null,
      copyState: "idle" as CopyState,
      letterHref: null,
      onEdit: () => {},
      onCheck: () => {},
      onCopy: () => {},
      ...props,
    }),
  );
}

test("the server render offers five labelled fields, a check and a disabled copy", async () => {
  const { BloxsOwnPiece } = await loadOwnPieceModule();
  const markup = renderToStaticMarkup(createElement(BloxsOwnPiece));
  assert.match(markup, /<form/);
  assert.equal(markup.match(/<label/g)?.length, FIELD_KEYS.length);
  assert.equal(markup.match(/<input/g)?.length, 3);
  assert.equal(markup.match(/<textarea/g)?.length, 2);
  for (const key of FIELD_KEYS) {
    assert.match(markup, new RegExp(`for="bloxs-own-field-${key === "notTaken" ? "not-taken" : key}"`));
  }
  assert.match(markup, /Check my record/);
  assert.match(markup, /aria-live="polite"/);
  assert.match(markup, /disabled=""/);
  assert.doesNotMatch(markup, /style="/);
  assert.doesNotMatch(markup, /Record copied\.|Copy failed\./);
  assert.doesNotMatch(markup, /Add verdict to my letter/);
  assert.doesNotMatch(markup, /Copy room link/);
});

test("a ready verdict enables the copy and claims nothing about the licence", async () => {
  const { BloxsOwnPieceView } = await loadOwnPieceModule();
  const markup = renderView(BloxsOwnPieceView, {
    checked: checkBloxsOwnPiece(COMPLETE),
  });
  assert.match(markup, /Record complete/);
  assert.doesNotMatch(markup, /disabled=""/);
  assert.doesNotMatch(markup, /permits?|reuse|legal|liab/i);
});

test("a gaps verdict lists every gap politely and keeps the copy disabled", async () => {
  const { BloxsOwnPieceView } = await loadOwnPieceModule();
  const result = checkBloxsOwnPiece({ ...COMPLETE, source: "", licence: "unknown" });
  const markup = renderView(BloxsOwnPieceView, { checked: result });
  assert.match(markup, /Record incomplete/);
  assert.match(markup, /Named source is missing/);
  assert.match(markup, new RegExp(LICENCE_GAP));
  assert.equal(markup.match(/<li/g)?.length, result.gaps.length);
  assert.match(markup, /aria-live="polite"/);
  assert.match(markup, /disabled=""/);
});

test("the copy outcomes render as acknowledged success or a plain error line", async () => {
  const { BloxsOwnPieceView } = await loadOwnPieceModule();
  const checked = checkBloxsOwnPiece(COMPLETE);
  const copied = renderView(BloxsOwnPieceView, { checked, copyState: "copied" });
  assert.match(copied, /Record copied\./);
  assert.doesNotMatch(copied, /Copy failed\./);
  const failed = renderView(BloxsOwnPieceView, { checked, copyState: "error" });
  assert.match(failed, /Copy failed\./);
  assert.doesNotMatch(failed, /Record copied\./);
});

test("a checked verdict renders one letter door with the verdict href and no room link", async () => {
  const { BloxsOwnPieceView } = await loadOwnPieceModule();
  const markup = renderView(BloxsOwnPieceView, {
    checked: checkBloxsOwnPiece(COMPLETE),
    letterHref:
      "/#contact?interest=bloxs&tried=bloxs&brief=bloxs&verdict=bloxs:abc",
  });
  assert.equal(markup.match(/Add verdict to my letter/g)?.length, 1);
  assert.match(
    markup,
    /href="\/#contact\?interest=bloxs&amp;tried=bloxs&amp;brief=bloxs&amp;verdict=bloxs:abc"/,
  );
  assert.doesNotMatch(markup, /Copy room link/);
  assert.doesNotMatch(markup, /window\.location/);
});

test("no letter door renders when there is no verdict href", async () => {
  const { BloxsOwnPieceView } = await loadOwnPieceModule();
  const markup = renderView(BloxsOwnPieceView, {
    checked: checkBloxsOwnPiece(COMPLETE),
    letterHref: null,
  });
  assert.doesNotMatch(markup, /Add verdict to my letter/);
  assert.doesNotMatch(markup, /Copy room link/);
});
