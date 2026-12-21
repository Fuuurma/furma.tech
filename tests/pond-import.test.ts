import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  IMPORT_TEXT_LIMIT,
  parsePondNoteImport,
} from "../src/lib/pond-import.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function parsed(text: string): { ok: true; title: string; body: string } {
  const result = parsePondNoteImport(text);
  if (!result.ok) {
    assert.fail(`expected a parsed note, got ${result.reason}`);
  }
  return result;
}

test("a Markdown heading is the title and the rest is the body", () => {
  assert.deepEqual(parsed("# Market list\n\nmilk\neggs\n"), {
    ok: true,
    title: "Market list",
    body: "milk\neggs",
  });
});

test("without a heading the first non-empty line is the title", () => {
  assert.deepEqual(
    parsed("\n  \n  Call the bank  \n\nAsk about the March statement\n"),
    {
      ok: true,
      title: "Call the bank",
      body: "Ask about the March statement",
    },
  );
});

test("a heading later in the file still wins over earlier plain text", () => {
  assert.deepEqual(parsed("preamble\n# Real title\nbody\n"), {
    ok: true,
    title: "Real title",
    body: "preamble\nbody",
  });
});

test("the title is capped at 120 characters and the overflow stays in the body", () => {
  const result = parsed("y".repeat(150));
  assert.equal(result.title.length, 120);
  assert.equal(result.title, "y".repeat(120));
  assert.equal(result.body, "y".repeat(30));
});

test("CRLF and CR line endings are read as lines", () => {
  assert.deepEqual(parsed("# Title\r\n\r\nfirst\rsecond\r\n"), {
    ok: true,
    title: "Title",
    body: "first\nsecond",
  });
});

test("whitespace-only input is empty", () => {
  for (const value of ["", "   ", "\n\t\r\n", " \u00a0 "]) {
    assert.deepEqual(parsePondNoteImport(value), { ok: false, reason: "empty" });
  }
});

test("input past IMPORT_TEXT_LIMIT is too-large and the boundary is exact", () => {
  assert.equal(IMPORT_TEXT_LIMIT, 20000);
  assert.deepEqual(parsePondNoteImport("x".repeat(IMPORT_TEXT_LIMIT + 1)), {
    ok: false,
    reason: "too-large",
  });
  assert.equal(parsePondNoteImport("x".repeat(IMPORT_TEXT_LIMIT)).ok, true);
});

test("binary-like input with NUL bytes is no-text", () => {
  assert.deepEqual(parsePondNoteImport("PNG\u0000\u0001data"), {
    ok: false,
    reason: "no-text",
  });
  assert.deepEqual(parsePondNoteImport("# title\n\u0000"), {
    ok: false,
    reason: "no-text",
  });
});

test("parse leaves the body uncapped for captureOwnNote to police", () => {
  const result = parsed(`# Long\n${"z".repeat(4000)}`);
  assert.equal(result.body.length, 4000);
});

test("the import panel reads the file locally and never sends it anywhere", () => {
  const component = read("../src/components/portfolio/PondNoteImport.tsx");
  assert.match(component, /^"use client";/);
  assert.match(component, /accept="\.txt,\.md,text\/plain,text\/markdown"/);
  assert.match(component, /new FileReader\(\)/);
  assert.match(component, /readAsText\(/);
  assert.match(component, /from "@\/lib\/pond-import"/);
  assert.match(component, /parsePondNoteImport\(/);
  assert.match(component, /from "@\/lib\/pond-own-note"/);
  assert.match(component, /captureOwnNote\(/);
  assert.match(component, /pondNoteToMarkdown\(/);
  assert.match(component, /pondNoteFilename\(/);
  assert.match(component, /pondNoteToIcsEvent\(/);
  assert.match(
    component,
    /trackEvent\("byo_note_captured", \{ product: "pond", kind: "import" \}\)/,
  );
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /nothing was saved or sent anywhere/i);
  assert.match(component, /Today/);
  assert.match(component, /Tomorrow/);
  assert.match(component, /Download note \(\.md\)/);
  assert.match(component, /Add to calendar \(\.ics\)/);
  assert.doesNotMatch(component, /fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(component, /localStorage|sessionStorage/);
});

test("the case page mounts the import panel right after the own-note panel", () => {
  const page = read("../src/app/portfolio/pond/page.tsx");
  assert.match(
    page,
    /import \{ PondNoteImport \} from "@\/components\/portfolio\/PondNoteImport";/,
  );
  const ownAt = page.indexOf("<PondOwnNote />");
  const importAt = page.indexOf("<PondNoteImport />");
  const continuationAt = page.indexOf("<PortfolioExampleContinuation");
  assert.ok(ownAt !== -1 && importAt !== -1 && continuationAt !== -1);
  assert.ok(ownAt < importAt && importAt < continuationAt);
});
