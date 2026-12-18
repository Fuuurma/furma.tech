import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { registerHooks } from "node:module";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const {
  decodeTryLink,
  encodeTryLink,
  createTryLinkCopyHandoff,
  TRY_LINK_NOTE_MAX,
} = await import("../src/lib/try-link.ts");
const { PORTFOLIO_EXAMPLES } = await import(
  "../src/lib/portfolio-examples.ts"
);

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const libSource = read("src/lib/try-link.ts");
const componentSource = read("src/components/portfolio/TryLink.tsx");
const examplesSource = read("src/components/portfolio/PortfolioExamples.tsx");

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

function controlledCopies() {
  const writes: {
    text: string;
    resolve: () => void;
    reject: (error: Error) => void;
  }[] = [];
  const outcomes: string[] = [];
  const handoff = createTryLinkCopyHandoff(() => ({
    writeText: (text: string) =>
      new Promise<void>((resolve, reject) => {
        writes.push({ text, resolve, reject });
      }),
  }));
  const record = (outcome: { kind: string }) => outcomes.push(outcome.kind);
  return { handoff, writes, outcomes, record };
}

test("encodeTryLink builds fragment-only links on each example page", () => {
  assert.equal(PORTFOLIO_EXAMPLES.length, 6);
  for (const example of PORTFOLIO_EXAMPLES) {
    const link = encodeTryLink(example.projectId, "Try this next");
    assert.ok(link, `${example.projectId} must encode a try link`);
    const base = example.href.split("#")[0];
    assert.equal(link.slice(0, link.indexOf("#")), base);
    assert.ok(
      link.startsWith(`${base}#example&try=`),
      `${example.projectId} must use the example fragment form`,
    );
    assert.equal(link.includes("?"), false, "nothing goes before the fragment");
    assert.equal(link.includes("http"), false, "the lib names no origin");
    assert.equal(link.split("#").length, 2, "only one fragment marker");
  }
});

test("encodeTryLink independently pins the fragment payload encoding", () => {
  assert.equal(
    encodeTryLink("pond", "Try it & see: once"),
    "/portfolio/pond#example&try=pond%3ATry%20it%20%26%20see%3A%20once",
  );
  assert.equal(
    encodeTryLink("tic-tac-toe", "100% certain"),
    "/portfolio/tic-tac-toe-disappear#example&try=tic-tac-toe%3A100%25%20certain",
  );
});

test("encode and decode round-trip every catalogue example and note", () => {
  const notes = [
    "Try it & see",
    "Meet me at 10:30 — bring the & sign",
    "A note with # and 100% punctuation",
    "日本語 and emoji 🎯",
    "Line one\nLine two",
    "",
  ];
  for (const example of PORTFOLIO_EXAMPLES) {
    for (const raw of notes) {
      const link = encodeTryLink(example.projectId, raw);
      assert.ok(link, `${example.projectId} must encode`);
      const hash = link.slice(link.indexOf("#"));
      const expected = raw.replace(/[\u0000-\u001F\u007F-\u009F]/g, "");
      assert.deepEqual(decodeTryLink(hash), {
        productId: example.projectId,
        note: expected,
      });
      assert.deepEqual(decodeTryLink(link), {
        productId: example.projectId,
        note: expected,
      });
      assert.deepEqual(decodeTryLink(`https://furma.tech${link}`), {
        productId: example.projectId,
        note: expected,
      });
    }
  }
});

test("decodeTryLink returns null for missing or malformed fragments", () => {
  const cases = [
    "",
    "#",
    "#example",
    "#examples&try=pond%3Ahello",
    "#example&try=",
    "#example&try=pond",
    "#example&try=%3Ahello",
    "#example&try=pond%3Ahello%ZZ",
    "#example&try=pond%3Ahello&extra=1",
    "#example&try=pond%3Ahello#again",
    "#example&try=pond%3Ahello?extra",
    "#example&try=pond%3Ahello+world",
    "pond%3Ahello",
  ];
  for (const hash of cases) {
    assert.equal(decodeTryLink(hash), null, `expected null for ${JSON.stringify(hash)}`);
  }
  assert.equal(
    decodeTryLink(`#example&try=${encodeURIComponent("pond:hello world")}`)?.note,
    "hello world",
  );
});

test("decodeTryLink rejects unknown and archived products", () => {
  const crafted = (productId: string) =>
    `#example&try=${encodeURIComponent(`${productId}:try it`)}`;
  for (const productId of ["aitlas", "restauramanager", "unknown-project", ""]) {
    assert.equal(decodeTryLink(crafted(productId)), null);
    assert.equal(encodeTryLink(productId, "try it"), null);
  }
  const archived = read("src/lib/home-projects.ts");
  assert.ok(archived.includes('id: "aitlas"'));
});

test("notes cap at 140 characters and strip control characters", () => {
  assert.equal(TRY_LINK_NOTE_MAX, 140);
  const capped = encodeTryLink("pond", "a".repeat(200));
  assert.ok(capped);
  const decoded = decodeTryLink(capped);
  assert.ok(decoded);
  assert.equal(decoded.note, "a".repeat(140));
  assert.equal(decoded.note.length, 140);

  const exact = `#example&try=${encodeURIComponent(`pond:${"b".repeat(140)}`)}`;
  assert.equal(decodeTryLink(exact)?.note.length, 140);
  const over = `#example&try=${encodeURIComponent(`pond:${"c".repeat(141)}`)}`;
  assert.equal(decodeTryLink(over), null);

  const dirty = "#example&try=" + encodeURIComponent("pond:\u0000line1\nline2\t\u007F\u0085end");
  assert.deepEqual(decodeTryLink(dirty), {
    productId: "pond",
    note: "line1line2end",
  });
  assert.equal(
    decodeTryLink(`#example&try=${encodeURIComponent("pond:hello world\n")}`)?.note,
    "hello world",
  );
  const encodedDirty = encodeTryLink("pond", "one\u0000two\nthree");
  assert.ok(encodedDirty);
  assert.deepEqual(decodeTryLink(encodedDirty), {
    productId: "pond",
    note: "onetwothree",
  });
});

test("a copy is acknowledged only after the clipboard promise resolves", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("first link", record), true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].text, "first link");
  assert.deepEqual(outcomes, [], "copied must not be claimed before resolve");
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
});

test("a rejected clipboard reports failure without claiming success", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("first link", record), true);
  writes[0].reject(new Error("denied"));
  await flush();
  assert.deepEqual(outcomes, ["manual"]);
  assert.equal(
    handoff.copy("second link", record),
    true,
    "a settled rejection releases the guard",
  );
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["manual", "copied"]);
});

test("a second copy cannot overlap an in-flight write", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("first link", record), true);
  assert.equal(writes.length, 1);
  assert.equal(
    handoff.copy("overlapping link", record),
    false,
    "a rapid second copy must not start an overlapping write",
  );
  assert.equal(writes.length, 1);
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
  assert.equal(writes[0].text, "first link");
});

test("invalidation silences stale outcomes and missing clipboards fall back manually", async () => {
  const { handoff, writes, outcomes, record } = controlledCopies();
  assert.equal(handoff.copy("stale link", record), true);
  handoff.invalidate();
  writes[0].resolve();
  await flush();
  assert.deepEqual(outcomes, []);
  assert.equal(handoff.copy("fresh link", record), true);
  writes[1].resolve();
  await flush();
  assert.deepEqual(outcomes, ["copied"]);
  assert.equal(writes[1].text, "fresh link");

  const missing: string[] = [];
  const noClipboard = createTryLinkCopyHandoff(() => undefined);
  assert.equal(
    noClipboard.copy("link", (outcome) => missing.push(outcome.kind)),
    false,
  );
  assert.deepEqual(missing, ["manual"]);

  const thrown: string[] = [];
  const throwing = createTryLinkCopyHandoff(() => ({
    writeText: () => {
      throw new Error("blocked");
    },
  }));
  assert.equal(
    throwing.copy("link", (outcome) => thrown.push(outcome.kind)),
    false,
  );
  assert.equal(
    throwing.copy("link", (outcome) => thrown.push(outcome.kind)),
    false,
  );
  assert.deepEqual(thrown, ["manual", "manual"]);
});

interface TryLinkComponents {
  TryLink: (props: {
    projectId: string;
    projectName?: string;
  }) => React.ReactNode;
}

let componentModule: Promise<TryLinkComponents> | undefined;

function loadTryLinkComponent(): Promise<TryLinkComponents> {
  componentModule ??= (async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const name = `.try-link-component-${suffix}.mjs`;
    const file = fileURLToPath(new URL(`./${name}`, import.meta.url));
    const source = componentSource
      .replace(
        /from\s+"@\/lib\/try-link"/,
        'from "../src/lib/try-link.ts"',
      )
      .replace(
        /from\s+"@\/lib\/portfolio-examples"/,
        'from "../src/lib/portfolio-examples.ts"',
      )
      .replace(
        /from\s+"@\/lib\/track-event"/,
        'from "../src/lib/track-event.ts"',
      );
    const transpiled = transpileModule(source, {
      compilerOptions: {
        jsx: JsxEmit.ReactJSX,
        module: ModuleKind.ES2022,
        target: ScriptTarget.ES2022,
      },
      fileName: "TryLink.tsx",
    }).outputText;
    writeFileSync(file, transpiled);
    try {
      return (await import(pathToFileURL(file).href)) as TryLinkComponents;
    } finally {
      rmSync(file, { force: true });
    }
  })();
  return componentModule;
}

test("the rendered copy control is a real button with polite status and no premature success", async () => {
  const { TryLink } = await loadTryLinkComponent();
  const markup = renderToStaticMarkup(
    createElement(TryLink, { projectId: "pond", projectName: "Pond" }),
  );
  assert.equal(markup.match(/<button\b/g)?.length, 1);
  const button = markup.match(/<button\b[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(button);
  assert.match(button[0], /type="button"/);
  assert.match(button[1] ?? "", /Copy link/);
  assert.match(button[0], /min-h-\[44px\]/);
  assert.match(markup, /role="status"/);
  assert.match(markup, /aria-live="polite"/);
  assert.match(markup, /maxlength="140"/i);
  assert.match(markup, /Note to send/);
  assert.match(markup, /Try together/);
  assert.match(markup, /placeholder="One sentence is plenty\."/);
  assert.match(markup, /Try this with me\./);
  assert.doesNotMatch(markup, /Link copied\./);
  assert.doesNotMatch(markup, /Open the Pond example/);
  assert.doesNotMatch(markup, /href="#example"/);
});

test("an archived or unknown product renders no try link control", async () => {
  const { TryLink } = await loadTryLinkComponent();
  for (const projectId of ["aitlas", "unknown-project"]) {
    const markup = renderToStaticMarkup(
      createElement(TryLink, { projectId, projectName: projectId }),
    );
    assert.equal(markup, "", `${projectId} must not render a try link`);
  }
});

test("the lib stays fragment-only with no storage, network or logs", () => {
  assert.doesNotMatch(
    libSource,
    /navigator|window|document|localStorage|sessionStorage|indexedDB|document\.cookie|console\.|fetch\(|sendBeacon|XMLHttpRequest/,
  );
  assert.match(libSource, /#example&try=/);
  assert.match(libSource, /encodeURIComponent/);
  assert.match(libSource, /decodeURIComponent/);
  assert.match(libSource, /TRY_LINK_NOTE_MAX = 140/);
  assert.match(libSource, /portfolioExampleFor\(productId\)/);
  assert.match(libSource, /if \(writing\) return false;/);
  assert.match(libSource, /if \(!example\) return null;/);
});

test("the component reads the fragment on landing and gates the banner by product", () => {
  assert.match(componentSource, /^"use client";/);
  assert.match(componentSource, /decodeTryLink\(window\.location\.hash\)/);
  assert.match(componentSource, /createPortal/);
  assert.match(componentSource, /document\.body/);
  assert.match(componentSource, /window\.addEventListener\("hashchange", read\)/);
  assert.match(componentSource, /decoded && decoded\.productId === projectId && window\.location\.pathname === examplePath/);
  assert.match(componentSource, /incoming !== null/);
  assert.match(componentSource, /\{incoming\.note\}/);
  assert.match(componentSource, /href="#example"/);
  assert.match(componentSource, /\{name\}/);
  assert.match(componentSource, /role="status"/);
  assert.match(componentSource, /aria-live="polite"/);
  assert.match(componentSource, /createTryLinkCopyHandoff/);
  assert.match(componentSource, /handoff\.copy\(shareHref\(relative\)/);
  assert.match(componentSource, /trackEvent\("try_link_copy", \{ product: projectId \}\)/);
  assert.doesNotMatch(
    componentSource,
    /navigator\.clipboard\.writeText|execCommand/,
    "the component must route the write through the guarded handoff",
  );
  assert.match(componentSource, /createTryLinkCopyHandoff\(browserClipboard\)/);
  assert.match(componentSource, /disabled=\{copyPending\}/);
  assert.doesNotMatch(
    componentSource,
    /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon/,
    "the note lives only in the URL fragment",
  );
  assert.doesNotMatch(
    componentSource,
    /trackEvent\([^)]*note/,
    "analytics must not receive the note",
  );
  const copiedSet = componentSource.indexOf('setState("copied")');
  const trackCall = componentSource.indexOf("trackEvent(");
  assert.ok(copiedSet > 0 && trackCall > copiedSet);
});

test("the examples nav and continuation mount TryLink beside the brief door", () => {
  assert.match(
    examplesSource,
    /import \{ TryLink \} from "@\/components\/portfolio\/TryLink";/,
  );
  assert.match(
    examplesSource,
    /import \{ TryTakeaway \} from "@\/components\/portfolio\/TryTakeaway";/,
  );
  assert.equal(examplesSource.match(/<TryLink\b/g)?.length, 2);
  assert.equal(examplesSource.match(/<TryTakeaway\b/g)?.length, 1);
  const navStart = examplesSource.indexOf("export function PortfolioExamplesNav");
  const continuationStart = examplesSource.indexOf(
    "export function PortfolioExampleContinuation",
  );
  assert.ok(navStart >= 0 && continuationStart > navStart);
  const nav = examplesSource.slice(navStart, continuationStart);
  const continuation = examplesSource.slice(continuationStart);
  assert.match(nav, /<TryLink/);
  assert.match(nav, /<TryTakeaway/);
  assert.match(continuation, /<TryLink/);
  assert.match(continuation, /example\.next\.href/);
  assert.doesNotMatch(examplesSource, /localStorage|sessionStorage|indexedDB/);
});
