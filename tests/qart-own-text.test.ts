import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";
import {
  BYTE_MODE_EC_M_CAPACITY,
  deriveOwnTextVersion,
  minimumVersionForBytes,
  utf8ByteLength,
  versionModulesFor,
} from "../src/lib/qart-own-text.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

function versionOf(text: string): number | "empty" | "too-long" {
  const derived = deriveOwnTextVersion(text);
  return derived.kind === "version" ? derived.version : derived.kind;
}

test("the pinned byte-mode EC-M capacity table covers versions 1 through 10", () => {
  assert.deepEqual(
    [...BYTE_MODE_EC_M_CAPACITY],
    [14, 26, 42, 62, 84, 106, 122, 152, 180, 213],
  );
  assert.equal(BYTE_MODE_EC_M_CAPACITY.length, 10);
});

test("each capacity boundary picks its version and one byte more moves up", () => {
  for (const [index, capacity] of BYTE_MODE_EC_M_CAPACITY.entries()) {
    assert.deepEqual(
      minimumVersionForBytes(capacity),
      { kind: "version", version: index + 1 },
      `${capacity} bytes must fit version ${index + 1}`,
    );
    if (index < BYTE_MODE_EC_M_CAPACITY.length - 1) {
      assert.deepEqual(
        minimumVersionForBytes(capacity + 1),
        { kind: "version", version: index + 2 },
        `${capacity + 1} bytes must move up to version ${index + 2}`,
      );
    }
  }
  assert.deepEqual(minimumVersionForBytes(1), { kind: "version", version: 1 });
  assert.deepEqual(minimumVersionForBytes(214), { kind: "too-long" });
  assert.deepEqual(minimumVersionForBytes(1000), { kind: "too-long" });
});

test("the exact boundary texts derive 1, 2, 10, then too long", () => {
  assert.equal(versionOf("x".repeat(14)), 1);
  assert.equal(versionOf("x".repeat(15)), 2);
  assert.equal(versionOf("x".repeat(213)), 10);
  assert.equal(versionOf("x".repeat(214)), "too-long");
});

test("capacity is measured in UTF-8 bytes, so multibyte text can push the version up", () => {
  const seven = "õ".repeat(7);
  assert.equal(seven.length, 7);
  assert.equal(utf8ByteLength(seven), 14);
  assert.equal(versionOf(seven), 1);

  const eight = "õ".repeat(8);
  assert.equal(eight.length, 8);
  assert.equal(utf8ByteLength(eight), 16);
  assert.equal(versionOf("x".repeat(8)), 1);
  assert.equal(versionOf(eight), 2);

  assert.equal(utf8ByteLength("QArt"), 4);
  assert.equal(utf8ByteLength("🙂"), 4);
  assert.equal(utf8ByteLength(""), 0);
});

test("a version result carries the pinned capacity and module count", () => {
  assert.deepEqual(deriveOwnTextVersion("x".repeat(14)), {
    kind: "version",
    version: 1,
    versionModules: 21,
    bytes: 14,
    capacity: 14,
  });
  assert.deepEqual(deriveOwnTextVersion("x".repeat(213)), {
    kind: "version",
    version: 10,
    versionModules: 57,
    bytes: 213,
    capacity: 213,
  });
  assert.deepEqual(deriveOwnTextVersion("x".repeat(214)), {
    kind: "too-long",
    bytes: 214,
    maxBytes: 213,
  });
});

test("version modules follow 17 + 4 x version and reach the manual check's list", () => {
  assert.equal(versionModulesFor(1), 21);
  assert.equal(versionModulesFor(5), 37);
  assert.equal(versionModulesFor(10), 57);
});

test("empty and whitespace-only text is its own result, never version 1", () => {
  assert.deepEqual(deriveOwnTextVersion(""), { kind: "empty" });
  assert.deepEqual(deriveOwnTextVersion("   "), { kind: "empty" });
  assert.deepEqual(deriveOwnTextVersion("\n\t "), { kind: "empty" });
});

test("the component fires the BYO event through the shared scan-check path", () => {
  const component = read("../src/components/portfolio/QArtOwnText.tsx");
  assert.ok(
    component.includes(
      'trackEvent("byo_qart_text_checked", { product: "qart", version })',
    ),
  );
  assert.match(component, /from "@\/lib\/qart-own-text"/);
  assert.match(component, /evaluateScanCheck\(/);
  assert.match(component, /from "@\/lib\/qart-scan-check"/);
  assert.doesNotMatch(component, /localStorage|sessionStorage/);
  assert.doesNotMatch(component, /fetch\(|XMLHttpRequest|sendBeacon/);
});

const COMPONENT_PATH = "../src/components/portfolio/QArtOwnText.tsx";
const PAGE_DIR = fileURLToPath(new URL("../src/app/portfolio", import.meta.url));

let moduleCounter = 0;

async function loadQArtOwnText(): Promise<{ QArtOwnText: () => React.ReactNode }> {
  const source = readFileSync(new URL(COMPONENT_PATH, import.meta.url), "utf8");
  moduleCounter += 1;
  const name = `.QArtOwnText-${process.pid}-${moduleCounter}.mjs`;
  const url = new URL(`./${name}`, import.meta.url);
  const path = fileURLToPath(url);
  const compiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "QArtOwnText.tsx",
  }).outputText;
  writeFileSync(
    path,
    compiled.replace(/"@\/lib\/([\w-]+)"/g, '"../src/lib/$1.ts"'),
  );
  try {
    return (await import(url.href)) as { QArtOwnText: () => React.ReactNode };
  } finally {
    rmSync(path, { force: true });
  }
}

test("the panel downloads a code SVG through a blob and reports it after revoking the URL", () => {
  const component = read(COMPONENT_PATH);
  assert.match(component, /^"use client";/m);
  assert.match(component, /from "@\/lib\/qart-code"/);
  assert.match(component, /encodeQArtCode\(text\)/);
  assert.match(component, /renderQArtCodeSvg\(code, printWidthMm\)/);
  assert.match(component, /QART_PRINT_WIDTHS_MM/);
  assert.match(component, /Download SVG/);
  assert.match(component, /new Blob\(\[svg\], \{ type: "image\/svg\+xml" \}\)/);
  assert.match(component, /URL\.createObjectURL\(blob\)/);
  assert.match(component, /anchor\.download = `qart-v\$\{code\.version\}-\$\{printWidthMm\}mm\.svg`/);
  assert.match(component, /document\.body\.appendChild\(anchor\)/);
  assert.match(component, /anchor\.click\(\)/);
  assert.match(component, /anchor\.remove\(\)/);
  assert.match(
    component,
    /trackEvent\("qart_code_download", \{\s*product: "qart",\s*version: code\.version,\s*treatment: "plain",?\s*\}\)/,
  );
  const revokeAt = component.indexOf("URL.revokeObjectURL(url)");
  const eventAt = component.indexOf('trackEvent("qart_code_download"');
  assert.ok(revokeAt !== -1 && eventAt > revokeAt, "the URL is revoked before the event fires");
  assert.match(component, /aria-pressed=/);
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /role="alert"/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(component, /plastic-(label|paragraph)/);
  assert.doesNotMatch(component, /#[0-9a-fA-F]{3,8}\b|text-(white|black)|bg-(white|black)/);
});

test("the server render offers no width choice, download or copy control", async () => {
  const { QArtOwnText } = await loadQArtOwnText();
  const markup = renderToStaticMarkup(createElement(QArtOwnText));
  assert.match(markup, /Your own label text/);
  assert.match(markup, /Your label text, typed here\./);
  assert.match(markup, /role="status"/);
  assert.match(markup, /never leaves your browser/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.doesNotMatch(markup, /Download SVG|Copy verdict paragraph|aria-pressed|<input|<fieldset/);
});

test("only the QArt page passes the panel under the peek door, before the product screen", () => {
  const shell = read("../src/components/peek/PeekPage.tsx");
  assert.match(shell, /afterDoor\?: ReactNode/);
  const stageClose = shell.indexOf("</section>");
  const slot = shell.indexOf("{afterDoor ? (");
  const screen = shell.indexOf("<PeekScreen");
  const nextLink = shell.indexOf("peek-next");
  assert.ok(stageClose !== -1 && slot > stageClose && screen > slot && nextLink > screen);
  assert.match(shell, /\{afterDoor\}/);

  const pages = readdirSync(PAGE_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => read(`../src/app/portfolio/${entry.name}/page.tsx`));
  const withSlot = pages.filter((page) => page.includes("afterDoor="));
  assert.equal(withSlot.length, 1);
  assert.match(withSlot[0], /import \{ QArtOwnText \} from "@\/components\/portfolio\/QArtOwnText"/);
  assert.match(withSlot[0], /afterDoor=\{<QArtOwnText \/>\}/);
  assert.match(withSlot[0], /<PaintScene \/>/);
  assert.match(withSlot[0], /line="A painting you can scan\."/);
});
