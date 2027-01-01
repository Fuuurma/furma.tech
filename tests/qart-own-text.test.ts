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
import { registerTestHooks } from "./harness.ts";
import {
  BYTE_MODE_EC_M_CAPACITY,
  deriveOwnTextVersion,
  minimumVersionForBytes,
  utf8ByteLength,
  versionModulesFor,
} from "../src/lib/qart-own-text.ts";

registerTestHooks({ relative: "ts" });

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

function compileQArtOwnText(): string {
  const source = readFileSync(new URL(COMPONENT_PATH, import.meta.url), "utf8");
  return transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "QArtOwnText.tsx",
  }).outputText.replace(/"@\/lib\/([\w-]+)"/g, '"../src/lib/$1.ts"');
}

async function importTemporaryModule(compiled: string): Promise<{
  QArtOwnText: () => React.ReactNode;
}> {
  moduleCounter += 1;
  const name = `.QArtOwnText-${process.pid}-${moduleCounter}.mjs`;
  const url = new URL(`./${name}`, import.meta.url);
  const path = fileURLToPath(url);
  writeFileSync(path, compiled);
  try {
    return (await import(url.href)) as { QArtOwnText: () => React.ReactNode };
  } finally {
    rmSync(path, { force: true });
  }
}

async function loadQArtOwnText(): Promise<{ QArtOwnText: () => React.ReactNode }> {
  return importTemporaryModule(compileQArtOwnText());
}

interface HarnessHooks {
  resetHookCursor(): void;
}

interface HarnessElement {
  type?: unknown;
  props?: Record<string, unknown>;
}

async function loadQArtOwnTextHarness(): Promise<{ render(): unknown }> {
  moduleCounter += 1;
  const hookSource = `
const hookId = ${moduleCounter};
let states = [];
let effects = [];
let cursor = 0;
export function resetHookCursor() { cursor = 0; }
export function useState(initial) {
  const index = cursor++;
  if (!(index in states)) states[index] = initial;
  const set = (value) => {
    states[index] = typeof value === "function" ? value(states[index]) : value;
  };
  return [states[index], set];
}
export function useSyncExternalStore(_subscribe, getSnapshot) {
  cursor += 1;
  return getSnapshot();
}
export function useEffect(callback, deps) {
  const index = cursor++;
  const previous = effects[index];
  const unchanged = previous && deps && previous.deps &&
    previous.deps.length === deps.length &&
    deps.every((value, position) => value === previous.deps[position]);
  if (!unchanged) {
    if (previous && typeof previous.cleanup === "function") previous.cleanup();
    const cleanup = callback();
    effects[index] = { deps, cleanup };
  }
}
void hookId;
`;
  const hookUrl = `data:text/javascript;base64,${Buffer.from(hookSource).toString("base64")}`;
  const hooks = (await import(hookUrl)) as HarnessHooks;
  const compiled = compileQArtOwnText().replace(
    'from "react";',
    `from ${JSON.stringify(hookUrl)};`,
  );
  const component = await importTemporaryModule(compiled);
  return {
    render() {
      hooks.resetHookCursor();
      return component.QArtOwnText();
    },
  };
}

function elementsIn(value: unknown, found: HarnessElement[] = []): HarnessElement[] {
  if (Array.isArray(value)) {
    for (const child of value) elementsIn(child, found);
    return found;
  }
  if (typeof value !== "object" || value === null) return found;
  const element = value as HarnessElement;
  if (typeof element.props !== "object" || element.props === null) return found;
  found.push(element);
  elementsIn(element.props.children, found);
  return found;
}

function textIn(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map((child) => textIn(child)).join("");
  if (typeof value !== "object" || value === null) return "";
  const element = value as HarnessElement;
  if (typeof element.props !== "object" || element.props === null) return "";
  return textIn(element.props.children);
}

function buttonWithText(root: unknown, label: string): HarnessElement {
  const button = elementsIn(root).find(
    (element) => element.type === "button" && textIn(element.props?.children).includes(label),
  );
  assert.ok(button, `${label} button`);
  return button;
}

function anchorWithText(root: unknown, label: string): HarnessElement {
  const anchor = elementsIn(root).find(
    (element) => element.type === "a" && textIn(element.props?.children).includes(label),
  );
  assert.ok(anchor, `${label} anchor`);
  return anchor;
}

function letterDoorHref(root: unknown): string {
  const href = anchorWithText(root, "Add this verdict to my letter").props?.href;
  assert.equal(typeof href, "string");
  return href as string;
}

function callHandler(element: HarnessElement, name: string, value?: unknown): void {
  const handler = element.props?.[name];
  assert.equal(typeof handler, "function", `${name} handler`);
  (handler as (event?: unknown) => void)(value);
}

function typeLabelText(root: unknown, text: string): void {
  const input = elementsIn(root).find((element) => element.type === "input");
  assert.ok(input, "label text input");
  callHandler(input, "onChange", { target: { value: text } });
}

interface BrowserSpy {
  readonly order: string[];
  readonly eventBodies: Blob[];
  readonly createdBlobs: Blob[];
  readonly anchor: { href: string; download: string };
  restore(): void;
}

function installBrowserSpy(click?: () => void): BrowserSpy {
  const order: string[] = [];
  const eventBodies: Blob[] = [];
  const createdBlobs: Blob[] = [];
  const anchor = {
    href: "",
    download: "",
    click() {
      order.push("click");
      click?.();
    },
    remove() {
      order.push("remove");
    },
  };
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  const createObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const revokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value(blob: Blob) {
      createdBlobs.push(blob);
      order.push("create");
      return `blob:qart-${createdBlobs.length}`;
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value() {
      order.push("revoke");
    },
  });
  globalThis.document = {
    createElement(tagName: string) {
      assert.equal(tagName, "a");
      return anchor;
    },
    body: {
      appendChild() {
        order.push("append");
        return anchor;
      },
    },
  } as unknown as Document;
  globalThis.window = {
    navigator: {
      sendBeacon(_url: string, body: Blob) {
        eventBodies.push(body);
        order.push("track");
        return true;
      },
    },
    setTimeout(callback: () => void) {
      callback();
      return 1;
    },
  } as unknown as Window & typeof globalThis;
  return {
    order,
    eventBodies,
    createdBlobs,
    anchor,
    restore() {
      if (createObjectURL) Object.defineProperty(URL, "createObjectURL", createObjectURL);
      else delete (URL as unknown as Record<string, unknown>).createObjectURL;
      if (revokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", revokeObjectURL);
      else delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
      if (previousWindow === undefined) delete (globalThis as { window?: Window }).window;
      else globalThis.window = previousWindow;
      if (previousDocument === undefined) delete (globalThis as { document?: Document }).document;
      else globalThis.document = previousDocument;
    },
  };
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
  const revokeAt = component.indexOf("URL.revokeObjectURL(objectUrl)");
  const eventAt = component.indexOf('trackEvent("qart_code_download"');
  assert.ok(revokeAt !== -1 && eventAt > revokeAt, "the URL is revoked before the event fires");
  assert.match(component, /aria-pressed=/);
  assert.match(component, /min-h-\[44px\]/);
  assert.match(component, /role="alert"/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(component, /plastic-(label|paragraph)/);
  assert.doesNotMatch(component, /#[0-9a-fA-F]{3,8}\b|text-(white|black)|bg-(white|black)/);
});

test("a hydrated visitor chooses a width and downloads the code before the event is reported", async () => {
  const harness = await loadQArtOwnTextHarness();
  let root = harness.render();
  assert.equal(textIn(root).includes("Download SVG"), false);
  typeLabelText(root, "HELLO");
  root = harness.render();
  assert.equal(textIn(root).includes("The download did not start"), false);
  assert.equal(buttonWithText(root, "30 mm").props?.["aria-pressed"], true);
  assert.equal(buttonWithText(root, "40 mm").props?.["aria-pressed"], false);
  callHandler(buttonWithText(root, "40 mm"), "onClick");
  root = harness.render();
  assert.equal(buttonWithText(root, "30 mm").props?.["aria-pressed"], false);
  assert.equal(buttonWithText(root, "40 mm").props?.["aria-pressed"], true);
  assert.equal(textIn(root).includes("The download did not start"), false);

  const browser = installBrowserSpy();
  try {
    callHandler(buttonWithText(root, "Download SVG"), "onClick");
    assert.deepEqual(browser.order, ["create", "append", "click", "remove", "revoke", "track"]);
    assert.equal(browser.anchor.href, "blob:qart-1");
    assert.equal(browser.anchor.download, "qart-v1-40mm.svg");
    assert.equal(browser.createdBlobs.length, 1);
    const svg = await browser.createdBlobs[0].text();
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="40mm" height="40mm"/);
    assert.match(svg, /<path fill="#000000" d="M/);
    assert.equal(browser.eventBodies.length, 1);
    assert.deepEqual(JSON.parse(await browser.eventBodies[0].text()), {
      name: "qart_code_download",
      data: { product: "qart", version: 1, treatment: "plain" },
    });
  } finally {
    browser.restore();
  }
  root = harness.render();
  assert.equal(textIn(root).includes("The download did not start"), false);
  assert.equal(textIn(root).includes("Saved qart-v1-40mm.svg. Check the file on your device."), true);
  typeLabelText(root, "HELLO AGAIN");
  root = harness.render();
  assert.equal(textIn(root).includes("Saved qart-v1-40mm.svg"), false);
  assert.equal(textIn(root).includes("Check the file on your device"), false);
  assert.equal(textIn(root).includes("The download did not start"), false);
});

test("a refused download says so and editing the text clears the alert", async () => {
  const harness = await loadQArtOwnTextHarness();
  let root = harness.render();
  typeLabelText(root, "HELLO");
  root = harness.render();
  const browser = installBrowserSpy(() => {
    throw new Error("download blocked");
  });
  try {
    callHandler(buttonWithText(root, "Download SVG"), "onClick");
    assert.deepEqual(browser.order, ["create", "append", "click", "remove", "revoke"]);
  } finally {
    browser.restore();
  }
  root = harness.render();
  assert.equal(textIn(root).includes("The download did not start"), true);
  assert.equal(textIn(root).includes("Saved qart-"), false);
  typeLabelText(root, "HELLO AGAIN");
  root = harness.render();
  assert.equal(textIn(root).includes("The download did not start"), false);
  assert.equal(textIn(root).includes("Saved qart-"), false);
});

test("the preview shows the exact downloadable SVG for the current text and width", async () => {
  const harness = await loadQArtOwnTextHarness();
  let root = harness.render();
  assert.equal(
    elementsIn(root).some((element) => element.props?.["dangerouslySetInnerHTML"]),
    false,
  );
  typeLabelText(root, "HELLO");
  root = harness.render();
  const preview = elementsIn(root).find(
    (element) => element.props?.["dangerouslySetInnerHTML"],
  );
  assert.ok(preview, "preview");
  const html = (preview.props?.dangerouslySetInnerHTML as { __html: string }).__html;
  assert.match(html, /<svg /);
  assert.match(html, /width="30mm"/);
  assert.match(html, /height="30mm"/);
  callHandler(buttonWithText(root, "40 mm"), "onClick");
  root = harness.render();
  const updated = elementsIn(root).find(
    (element) => element.props?.["dangerouslySetInnerHTML"],
  );
  assert.ok(updated, "updated preview");
  const updatedHtml = (updated.props?.dangerouslySetInnerHTML as { __html: string }).__html;
  assert.match(updatedHtml, /width="40mm"/);
  assert.match(updatedHtml, /height="40mm"/);
  assert.doesNotMatch(updatedHtml, /width="30mm"/);
  typeLabelText(root, "x".repeat(214));
  root = harness.render();
  assert.equal(
    elementsIn(root).some((element) => element.props?.["dangerouslySetInnerHTML"]),
    false,
  );
});

test("a valid label and check render one letter door carrying the bounded verdict", async () => {
  const harness = await loadQArtOwnTextHarness();
  let root = harness.render();
  assert.equal(
    elementsIn(root).some((element) => element.type === "a"),
    false,
  );
  typeLabelText(root, "HELLO");
  root = harness.render();
  assert.equal(
    letterDoorHref(root),
    "/#contact?interest=qart&tried=qart&brief=qart&verdict=qart:comfortable",
  );
  typeLabelText(root, "x".repeat(214));
  root = harness.render();
  assert.equal(
    elementsIn(root).some((element) => element.type === "a"),
    false,
  );
});

test("the letter door carrier follows the current scan verdict", async () => {
  const harness = await loadQArtOwnTextHarness();
  let root = harness.render();
  typeLabelText(root, "x".repeat(213));
  root = harness.render();
  assert.match(letterDoorHref(root), /&verdict=qart:too-small$/);
  callHandler(buttonWithText(root, "50 mm"), "onClick");
  root = harness.render();
  assert.match(letterDoorHref(root), /&verdict=qart:tight$/);
  callHandler(buttonWithText(root, "40 mm"), "onClick");
  root = harness.render();
  assert.match(letterDoorHref(root), /&verdict=qart:too-small$/);
  typeLabelText(root, "HELLO");
  root = harness.render();
  assert.match(letterDoorHref(root), /&verdict=qart:comfortable$/);
  const href = letterDoorHref(root);
  assert.ok(href.startsWith("/#contact?interest=qart&tried=qart&brief=qart"));
  assert.equal((href.match(/verdict=/g) ?? []).length, 1);
});

test("activating the letter door tracks only the product and the scan verdict", async () => {
  const harness = await loadQArtOwnTextHarness();
  let root = harness.render();
  typeLabelText(root, "HELLO");
  root = harness.render();
  const browser = installBrowserSpy();
  try {
    callHandler(anchorWithText(root, "Add this verdict to my letter"), "onClick");
    assert.equal(browser.eventBodies.length, 1);
    assert.deepEqual(JSON.parse(await browser.eventBodies[0].text()), {
      name: "try_verdict_letter_open",
      data: { product: "qart", kind: "comfortable" },
    });
  } finally {
    browser.restore();
  }
});

test("the server render offers no width choice, download, copy or letter control", async () => {
  const { QArtOwnText } = await loadQArtOwnText();
  const markup = renderToStaticMarkup(createElement(QArtOwnText));
  assert.match(markup, /Your own label text/);
  assert.match(markup, /Your label text, typed here\./);
  assert.match(markup, /role="status"/);
  assert.match(markup, /never leaves your browser/);
  assert.equal(markup.match(/<button/g)?.length ?? 0, 0);
  assert.doesNotMatch(markup, /<a\b/);
  assert.doesNotMatch(
    markup,
    /Download SVG|Copy verdict paragraph|Add this verdict to my letter|aria-pressed|<input|<fieldset|<svg|Saved qart-|Check the file on your device/,
  );
});

test("only the QArt page passes the panel through the example slot, before the product screen", () => {
  const shell = read("../src/components/peek/PeekPage.tsx");
  assert.match(shell, /example\?: ReactNode/);
  assert.doesNotMatch(shell, /afterDoor/);
  const stageClose = shell.indexOf("</section>");
  const slot = shell.indexOf("{example}");
  const screen = shell.indexOf("<PeekScreen");
  const nextLink = shell.indexOf("peek-next");
  assert.ok(stageClose !== -1 && slot > stageClose && screen > slot && nextLink > screen);

  const pages = readdirSync(PAGE_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => read(`../src/app/portfolio/${entry.name}/page.tsx`));
  const withSlot = pages.filter((page) => page.includes("example="));
  assert.equal(withSlot.length, 1);
  assert.match(withSlot[0], /import \{ QArtOwnText \} from "@\/components\/portfolio\/QArtOwnText"/);
  assert.match(withSlot[0], /example=\{<QArtOwnText \/>\}/);
  assert.match(withSlot[0], /<PaintScene \/>/);
  assert.match(withSlot[0], /line="A painting you can scan\."/);
  assert.equal(pages.filter((page) => page.includes("afterDoor=")).length, 0);
});
