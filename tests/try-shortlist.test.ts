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
import {
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
} from "../src/lib/home-projects.ts";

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
  normalizeShortlist,
  encodeShortlistHash,
  decodeShortlistHash,
  parseStoredShortlist,
  serializeShortlist,
  TRY_SHORTLIST_STORAGE_KEY,
  TRY_SHORTLIST_CHANGE_EVENT,
} = await import("../src/lib/try-shortlist.ts");

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const libSource = read("src/lib/try-shortlist.ts");
const packetSource = read("src/components/portfolio/TryPacket.tsx");
const linkSource = read("src/components/portfolio/TryShortlistLink.tsx");
const viewSource = read("src/components/portfolio/PortfolioListView.tsx");

const ADVERTISED = HOME_PROJECTS.map((project) => project.id);
const ARCHIVED = ARCHIVED_PROJECTS.map((project) => project.id);

test("normalizeShortlist keeps advertised ids in catalogue order", () => {
  assert.deepEqual(normalizeShortlist(["pond", "tic-tac-toe"]), [
    "tic-tac-toe",
    "pond",
  ]);
  assert.deepEqual(normalizeShortlist(ADVERTISED), ADVERTISED);
  assert.deepEqual(normalizeShortlist([...ADVERTISED].reverse()), ADVERTISED);
});

test("normalizeShortlist drops archived, unknown, duplicate and non-string ids", () => {
  assert.ok(ARCHIVED.length > 0);
  for (const id of ARCHIVED) {
    assert.deepEqual(normalizeShortlist([id, "pond"]), ["pond"]);
    assert.deepEqual(normalizeShortlist([id]), []);
  }
  assert.deepEqual(normalizeShortlist(["bogus-id", "not-a-product"]), []);
  assert.deepEqual(
    normalizeShortlist(["pond", "pond", "tic-tac-toe", "pond"]),
    ["tic-tac-toe", "pond"],
  );
  assert.deepEqual(normalizeShortlist([]), []);
  assert.deepEqual(
    normalizeShortlist(["pond", 42, null, undefined, {}, ["x"]] as unknown[]),
    ["pond"],
  );
});

test("encodeShortlistHash emits a fragment link or null when empty", () => {
  assert.equal(
    encodeShortlistHash(["pond", "tic-tac-toe"]),
    "#shortlist=tic-tac-toe,pond",
  );
  assert.equal(encodeShortlistHash(["pond"]), "#shortlist=pond");
  assert.equal(encodeShortlistHash(ADVERTISED), `#shortlist=${ADVERTISED.join(",")}`);
  assert.equal(encodeShortlistHash([]), null);
  assert.equal(encodeShortlistHash(["bogus-id", "aitlas"]), null);
});

test("decodeShortlistHash round-trips every advertised subset", () => {
  const subsets: string[][] = [
    ["pond"],
    ["tic-tac-toe", "putarenfe"],
    [...ADVERTISED].reverse(),
    ["gart", "bogus", "pond", "pond"],
  ];
  for (const ids of subsets) {
    const hash = encodeShortlistHash(ids);
    if (hash === null) continue;
    assert.deepEqual(decodeShortlistHash(hash), normalizeShortlist(ids));
    assert.deepEqual(
      decodeShortlistHash(`https://furma.tech/portfolio${hash}`),
      normalizeShortlist(ids),
    );
  }
  assert.deepEqual(decodeShortlistHash("#shortlist=tic-tac-toe,pond"), [
    "tic-tac-toe",
    "pond",
  ]);
});

test("decodeShortlistHash rejects wrong shapes and non-shortlist fragments", () => {
  const cases = [
    "",
    "#",
    "#examples",
    "#example&try=pond%3Ahello",
    "#shortlist",
    "#shortlist=",
    "#SHORTLIST=pond",
    "#Shortlist=pond",
    "shortlist=pond",
    "#foo#shortlist=pond",
    "#shortlist=pond#again",
    "#shortlist=,,",
    "#shortlist=bogus-id",
    "#shortlist=aitlas,restauramanager",
    "#shortlist=pond%ZZ",
    "#shortlist=pond%",
    "#shortlist=%E0%A4%A",
    "#shortlist=pond,%GGextra",
    "#shortlist=" + "a".repeat(257),
  ];
  for (const hash of cases) {
    assert.equal(decodeShortlistHash(hash), null, `expected null for ${JSON.stringify(hash)}`);
  }
  assert.equal(decodeShortlistHash(null as unknown as string), null);
  assert.equal(decodeShortlistHash(undefined as unknown as string), null);
});

test("decodeShortlistHash enforces the 256-char payload boundary", () => {
  const atLimit = `#shortlist=pond,${"a".repeat(251)}`;
  assert.equal(atLimit.length - "#shortlist=".length, 256);
  assert.deepEqual(decodeShortlistHash(atLimit), ["pond"]);
  const overLimit = `#shortlist=pond,${"a".repeat(252)}`;
  assert.equal(overLimit.length - "#shortlist=".length, 257);
  assert.equal(decodeShortlistHash(overLimit), null);
});

test("decodeShortlistHash tolerates empty segments but keeps valid picks", () => {
  assert.deepEqual(decodeShortlistHash("#shortlist=pond,,tic-tac-toe,"), [
    "tic-tac-toe",
    "pond",
  ]);
  assert.deepEqual(decodeShortlistHash("#shortlist=pond,aitlas,bogus"), [
    "pond",
  ]);
});

test("parseStoredShortlist accepts only a JSON array of strings", () => {
  assert.deepEqual(parseStoredShortlist('["pond","tic-tac-toe"]'), [
    "tic-tac-toe",
    "pond",
  ]);
  assert.deepEqual(parseStoredShortlist('["pond","bogus","aitlas"]'), ["pond"]);
  assert.deepEqual(parseStoredShortlist("[]"), []);
  for (const raw of [
    "not json",
    "",
    '{"pond":true}',
    '"pond"',
    "42",
    "null",
    "[1,2]",
    '["pond",42]',
    '[["pond"]]',
    "[null]",
  ]) {
    assert.deepEqual(parseStoredShortlist(raw), [], `expected [] for ${raw}`);
  }
  assert.deepEqual(parseStoredShortlist(null), []);
  assert.deepEqual(parseStoredShortlist(undefined), []);
  assert.deepEqual(parseStoredShortlist(42), []);
});

test("serializeShortlist writes normalized JSON and round-trips", () => {
  assert.equal(serializeShortlist(["pond", "tic-tac-toe", "bogus"]), '["tic-tac-toe","pond"]');
  assert.equal(serializeShortlist([]), "[]");
  assert.equal(serializeShortlist(["aitlas"]), "[]");
  const stored = serializeShortlist(["putarenfe", "tic-tac-toe", "putarenfe"]);
  assert.deepEqual(parseStoredShortlist(stored), ["tic-tac-toe", "putarenfe"]);
});

test("the shortlist lib stays pure: no DOM, window or storage", () => {
  assert.match(libSource, /HOME_PROJECTS/);
  assert.match(libSource, /#shortlist=/);
  assert.match(libSource, /encodeURIComponent/);
  assert.match(libSource, /decodeURIComponent/);
  assert.match(libSource, /JSON\.parse/);
  assert.match(libSource, /JSON\.stringify/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|document\.cookie|fetch\(|sendBeacon|console\.|new Blob|createObjectURL/,
    "the lib must stay free of DOM and storage so tests can run it anywhere",
  );
});

test("the storage key and change event are the shared contract", () => {
  assert.equal(TRY_SHORTLIST_STORAGE_KEY, "furma-portfolio-shortlist");
  assert.ok(packetSource.includes(TRY_SHORTLIST_STORAGE_KEY));
  assert.ok(linkSource.includes("TRY_SHORTLIST_STORAGE_KEY"));
  assert.ok(packetSource.includes(TRY_SHORTLIST_CHANGE_EVENT));
  assert.ok(linkSource.includes("TRY_SHORTLIST_CHANGE_EVENT"));
});

test("TryPacket restores from the hash before storage and persists changes", () => {
  assert.match(packetSource, /^"use client";/);
  const restoreAt = packetSource.indexOf("decodeShortlistHashIds(window.location.hash)");
  const fallbackAt = packetSource.indexOf("?? readStoredShortlist()");
  assert.ok(restoreAt > 0, "the mount restore must decode the incoming hash");
  assert.ok(fallbackAt > restoreAt, "stored picks are the fallback, not the priority");
  assert.match(packetSource, /localStorage\.getItem\(SHORTLIST_STORAGE_KEY\)/);
  assert.match(packetSource, /localStorage\.setItem\(SHORTLIST_STORAGE_KEY/);
  assert.match(packetSource, /localStorage\.removeItem\(SHORTLIST_STORAGE_KEY\)/);
  assert.match(packetSource, /persistShortlist\(selected\)/);
  assert.match(packetSource, /CustomEvent\(SHORTLIST_CHANGE_EVENT/);
  assert.match(packetSource, /A colleague shared this shortlist/);
  assert.match(packetSource, /Dismiss/);
  assert.match(packetSource, /setSharedIds/);
  assert.doesNotMatch(
    packetSource,
    /try-shortlist/,
    "the pinned import surface keeps the shortlist helpers inline in the picker",
  );
});

interface PacketComponents {
  TryPacket: () => React.ReactNode;
}

interface LinkComponents {
  TryShortlistLink: () => React.ReactNode;
}

let componentModules:
  | Promise<{ packet: PacketComponents; link: LinkComponents }>
  | undefined;

function loadComponents(): Promise<{
  packet: PacketComponents;
  link: LinkComponents;
}> {
  componentModules ??= (async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const generated: string[] = [];
    const emit = (sourcePath: string, outName: string): string => {
      const source = read(sourcePath).replace(
        /from\s+"@\/lib\/([a-z0-9-]+)"/g,
        (_match, name: string) => `from "../src/lib/${name}.ts"`,
      );
      const out = transpileModule(source, {
        compilerOptions: {
          jsx: JsxEmit.ReactJSX,
          module: ModuleKind.ES2022,
          target: ScriptTarget.ES2022,
        },
        fileName: sourcePath,
      }).outputText;
      const file = fileURLToPath(new URL(`./${outName}`, import.meta.url));
      writeFileSync(file, out);
      generated.push(outName);
      return pathToFileURL(file).href;
    };
    try {
      const [packet, link] = await Promise.all([
        import(emit("src/components/portfolio/TryPacket.tsx", `.try-shortlist-packet-${suffix}.mjs`)),
        import(emit("src/components/portfolio/TryShortlistLink.tsx", `.try-shortlist-link-${suffix}.mjs`)),
      ]);
      return {
        packet: packet as PacketComponents,
        link: link as LinkComponents,
      };
    } finally {
      for (const name of generated) {
        rmSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), {
          force: true,
        });
      }
    }
  })();
  return componentModules;
}

test("the rendered picker keeps its pinned SSR shape with no banner", async () => {
  const { packet } = await loadComponents();
  const markup = renderToStaticMarkup(createElement(packet.TryPacket));
  assert.equal(
    markup.match(/type="checkbox"/g)?.length,
    HOME_PROJECTS.length,
    "one checkbox per advertised product",
  );
  const buttons = markup.match(/<button\b[^>]*>/g) ?? [];
  assert.equal(buttons.length, 2, "only download and print render on the server");
  for (const button of buttons) {
    assert.match(button, /disabled/, "nothing selected means disabled");
    assert.match(button, /type="button"/);
  }
  assert.ok(markup.includes("Download try-packet.md"));
  assert.ok(markup.includes("Print proof sheet"));
  assert.ok(markup.includes("Nothing ticked yet."));
  assert.ok(
    !markup.includes("A colleague shared this shortlist"),
    "the share banner is client-restored, never server-rendered",
  );
});

test("the shortlist link renders nothing on the server", async () => {
  const { link } = await loadComponents();
  const markup = renderToStaticMarkup(createElement(link.TryShortlistLink));
  assert.equal(markup, "", "an empty selection renders no controls at all");
});

test("the copy control mirrors the TryLink honesty contract", () => {
  assert.match(linkSource, /createTryLinkCopyHandoff\(browserClipboard\)/);
  assert.match(linkSource, /handoff\.copy\(/);
  assert.match(linkSource, /handoff\.invalidate\(\)/);
  assert.match(linkSource, /disabled=\{copyPending\}/);
  assert.match(linkSource, /Copy shortlist link/);
  assert.match(linkSource, /Copying…/);
  assert.match(linkSource, /Shortlist link copied\./);
  assert.match(linkSource, /Copy failed\. Select the link below\./);
  assert.match(linkSource, /readOnly/);
  assert.match(linkSource, /role="status"/);
  assert.match(linkSource, /aria-live="polite"/);
  assert.match(
    linkSource,
    /trackEvent\("try_shortlist_link_copy", \{ count: selected\.length \}\)/,
  );
  const copiedAt = linkSource.indexOf('setState("copied")');
  const trackAt = linkSource.indexOf("trackEvent(");
  assert.ok(copiedAt > 0 && trackAt > copiedAt);
  assert.doesNotMatch(
    linkSource,
    /navigator\.clipboard\.writeText|execCommand/,
    "the write must route through the guarded handoff",
  );
});

test("the copied link is the absolute /portfolio fragment", () => {
  assert.match(linkSource, /encodeShortlistHash\(selected\)/);
  assert.match(linkSource, /window\.location\.origin \+ "\/portfolio" \+ /);
  assert.match(linkSource, /decodeShortlistHash\(window\.location\.hash\)/);
  assert.match(linkSource, /parseStoredShortlist/);
  assert.match(linkSource, /TRY_SHORTLIST_CHANGE_EVENT/);
  assert.match(linkSource, /window\.addEventListener\(TRY_SHORTLIST_CHANGE_EVENT/);
  assert.match(linkSource, /selected\.length === 0\) return null/);
});

test("PortfolioListView mounts the link after the packet inside the list", () => {
  assert.match(
    viewSource,
    /import \{ TryShortlistLink \} from "@\/components\/portfolio\/TryShortlistLink";/,
  );
  const ulClose = viewSource.indexOf("</ul>");
  const packetAt = viewSource.indexOf("<TryPacket />");
  const linkAt = viewSource.indexOf("<TryShortlistLink />");
  const sectionClose = viewSource.indexOf("</section>", ulClose);
  assert.ok(ulClose >= 0 && packetAt > ulClose, "the packet stays below the list");
  assert.ok(linkAt > packetAt, "the shortlist link follows the packet");
  assert.ok(
    sectionClose === -1 || linkAt < sectionClose,
    "the shortlist link stays inside the list section",
  );
});
