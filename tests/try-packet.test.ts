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
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface ExampleRecord {
  readonly projectId: string;
  readonly projectName: string;
  readonly action: string;
  readonly href: string;
}

interface ExamplesLib {
  PORTFOLIO_EXAMPLES: readonly ExampleRecord[];
}

interface PacketLib {
  buildTryPacket: (productIds: readonly string[]) => string;
}

interface PacketComponents {
  TryPacket: () => React.ReactNode;
}

const ORIGINAL_SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN;

function withSiteOrigin<T>(origin: string | undefined, run: () => T): T {
  if (origin === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
  } else {
    process.env.NEXT_PUBLIC_SITE_ORIGIN = origin;
  }
  try {
    return run();
  } finally {
    if (ORIGINAL_SITE_ORIGIN === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_ORIGIN;
    } else {
      process.env.NEXT_PUBLIC_SITE_ORIGIN = ORIGINAL_SITE_ORIGIN;
    }
  }
}

let moduleCounter = 0;
let loaded:
  | Promise<{
      lib: PacketLib;
      examples: ExamplesLib;
      components: PacketComponents;
    }>
  | undefined;

function transpile(
  source: string,
  fileName: string,
  jsx: boolean,
): string {
  return transpileModule(source, {
    compilerOptions: {
      jsx: jsx ? JsxEmit.ReactJSX : JsxEmit.None,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
}

async function loadModules(): Promise<{
  lib: PacketLib;
  examples: ExamplesLib;
  components: PacketComponents;
}> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const names = {
    examples: `try-packet-examples-${suffix}.mjs`,
    lib: `try-packet-lib-${suffix}.mjs`,
    view: `try-packet-view-${suffix}.mjs`,
    origin: `try-packet-origin-${suffix}.mjs`,
  };
  const generated: string[] = [];
  const emit = (
    name: string,
    source: string,
    sourceName: string,
    jsx: boolean,
  ): void => {
    writeFileSync(
      fileURLToPath(new URL(`./${name}`, import.meta.url)),
      transpile(source, sourceName, jsx),
    );
    generated.push(name);
  };
  const importName = async <T>(name: string): Promise<T> =>
    (await import(
      pathToFileURL(fileURLToPath(new URL(`./${name}`, import.meta.url))).href
    )) as T;
  try {
    emit(
      names.examples,
      read("../src/lib/portfolio-examples.ts").replace(
        'from "./home-projects"',
        'from "../src/lib/home-projects.ts"',
      ),
      "portfolio-examples.ts",
      false,
    );
    emit(
      names.origin,
      read("../src/lib/site-origin.ts"),
      "site-origin.ts",
      false,
    );
    emit(
      names.lib,
      read("../src/lib/try-packet.ts")
        .replace(
          'from "./home-projects"',
          'from "../src/lib/home-projects.ts"',
        )
        .replace(
          'from "./portfolio-examples"',
          `from "./${names.examples}"`,
        )
        .replace('from "./site-origin"', `from "./${names.origin}"`),
      "try-packet.ts",
      false,
    );
    emit(
      names.view,
      read("../src/components/portfolio/TryPacket.tsx")
        .replace(
          'from "@/lib/home-projects"',
          'from "../src/lib/home-projects.ts"',
        )
        .replace('from "@/lib/try-packet"', `from "./${names.lib}"`)
        .replace(
          'from "@/lib/track-event"',
          'from "../src/lib/track-event.ts"',
        ),
      "TryPacket.tsx",
      true,
    );
    const [lib, examples, components] = await Promise.all([
      importName<PacketLib>(names.lib),
      importName<ExamplesLib>(names.examples),
      importName<PacketComponents>(names.view),
    ]);
    return { lib, examples, components };
  } finally {
    for (const name of generated) {
      rmSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), {
        force: true,
      });
    }
  }
}

function modules(): Promise<{
  lib: PacketLib;
  examples: ExamplesLib;
  components: PacketComponents;
}> {
  loaded ??= loadModules();
  return loaded;
}

function entryFor(markdown: string, name: string): string {
  const start = markdown.indexOf(`\n## ${name}\n`);
  assert.ok(start >= 0, `the packet must carry an entry for ${name}`);
  const rest = markdown.slice(start);
  const next = rest.indexOf("\n## ", 1);
  return next === -1 ? rest : rest.slice(0, next);
}

function headingPositions(markdown: string): number[] {
  return HOME_PROJECTS.map((project) =>
    markdown.indexOf(`\n## ${project.name}\n`),
  );
}

const THEME_INK_FLOOR = 60;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function themeInkShare(classAttr: string | undefined): number | null {
  if (!classAttr) return null;
  const tokens = classAttr.split(/\s+/);
  let share: number | null = null;
  for (const token of tokens) {
    const colour = /^text-foreground(?:\/(\d+))?$/.exec(token);
    if (colour) share = colour[1] === undefined ? 100 : Number(colour[1]);
  }
  if (share === null) return null;
  for (const token of tokens) {
    const fade = /^opacity-(\d+)$/.exec(token);
    if (fade) {
      share *= Number(fade[1]) / 100;
      break;
    }
  }
  return share;
}

const PACKET_ORIGIN = "https://packet.example.com";

test("the builder emits every selected product in catalogue order with its doors", async () => {
  const { lib, examples } = await modules();
  const markdown = withSiteOrigin(PACKET_ORIGIN, () =>
    lib.buildTryPacket(HOME_PROJECTS.map((project) => project.id).reverse()),
  );
  assert.match(markdown, /^# /);
  const positions = headingPositions(markdown);
  assert.ok(
    positions.every((position) => position > 0),
    "every advertised product gets an entry",
  );
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions,
    "entries follow catalogue order, not selection order",
  );
  const exampleById = new Map(
    examples.PORTFOLIO_EXAMPLES.map((example) => [example.projectId, example]),
  );
  for (const project of HOME_PROJECTS) {
    const entry = entryFor(markdown, project.name);
    assert.ok(entry.includes(project.status), `${project.name} status`);
    assert.ok(
      entry.includes(project.description),
      `${project.name} description`,
    );
    assert.ok(
      entry.includes(`${PACKET_ORIGIN}${project.href}`),
      `${project.name} case page`,
    );
    const example = exampleById.get(project.id);
    assert.ok(example, `${project.id} has a portfolio example`);
    assert.ok(entry.includes(example.action), `${project.name} example`);
    assert.ok(
      entry.includes(`${PACKET_ORIGIN}${example.href}`),
      `${project.name} example door`,
    );
    if (project.live) {
      assert.ok(entry.includes(project.live), `${project.name} live door`);
    } else {
      assert.ok(
        !entry.includes("Live:"),
        `${project.name} must not invent a live door`,
      );
    }
  }
});

test("the packet invents no door beyond the catalogue's own", async () => {
  const { lib, examples } = await modules();
  const markdown = withSiteOrigin(PACKET_ORIGIN, () =>
    lib.buildTryPacket(HOME_PROJECTS.map((p) => p.id)),
  );
  const allowed = new Set<string>();
  for (const project of HOME_PROJECTS) {
    allowed.add(`${PACKET_ORIGIN}${project.href}`);
    if (project.live) allowed.add(project.live);
  }
  for (const example of examples.PORTFOLIO_EXAMPLES) {
    allowed.add(`${PACKET_ORIGIN}${example.href}`);
  }
  const urls = markdown.match(/https?:\/\/[^\s)]+/g) ?? [];
  assert.ok(urls.length > 0, "the packet must carry doors");
  for (const url of urls) {
    assert.ok(allowed.has(url), `unexpected door in packet: ${url}`);
  }
  const liveDoors = HOME_PROJECTS.filter((project) => project.live).length;
  assert.equal(
    urls.filter((url) => !url.startsWith(PACKET_ORIGIN)).length,
    liveDoors,
    "only the catalogue's own live URLs may appear off-site",
  );
  assert.ok(!markdown.includes("furma.tech"), "no door claims furma.tech");
});

test("the packet emits relative doors and never furma.tech when no origin is configured", async () => {
  const { lib } = await modules();
  const markdown = withSiteOrigin(undefined, () =>
    lib.buildTryPacket(["tic-tac-toe", "putarenfe"]),
  );
  assert.ok(
    markdown.includes("- Case page: /portfolio/tic-tac-toe-disappear"),
    markdown,
  );
  assert.ok(
    markdown.includes("- Case page: /portfolio/putarenfe"),
    markdown,
  );
  assert.ok(!markdown.includes("furma.tech"), markdown);
});

test("a subset selection keeps catalogue order and drops the rest", async () => {
  const { lib } = await modules();
  const markdown = lib.buildTryPacket([
    "putarenfe",
    "tic-tac-toe",
    "bogus-id",
    "aitlas",
  ]);
  assert.equal(
    (markdown.match(/\n## /g) ?? []).length,
    2,
    "only the two advertised picks get entries",
  );
  assert.ok(markdown.includes("## Tic-Tac-Toe"));
  assert.ok(markdown.includes("## Renfe"));
  assert.ok(
    markdown.indexOf("## Tic-Tac-Toe") < markdown.indexOf("## Renfe"),
    "catalogue order wins over selection order",
  );
  assert.ok(!markdown.includes("Aitlas"), "archived projects stay out");
  assert.ok(!markdown.includes("## Pond"));
});

test("an empty selection yields a header and no product entries", async () => {
  const { lib } = await modules();
  for (const ids of [[], ["bogus-id", "aitlas"]]) {
    const markdown = lib.buildTryPacket(ids);
    assert.match(markdown, /^# /, "the packet keeps its header");
    assert.equal(
      (markdown.match(/\n## /g) ?? []).length,
      0,
      "no product entries without a selection",
    );
    assert.ok(
      !markdown.includes("http"),
      "a header-only packet carries no doors",
    );
  }
});

test("the builder module stays pure: no DOM, no Blob", () => {
  const source = read("../src/lib/try-packet.ts");
  assert.match(source, /HOME_PROJECTS/);
  assert.doesNotMatch(
    source,
    /document\.|window\.|new Blob|createObjectURL/,
    "the lib must stay free of DOM and Blob so tests can run it anywhere",
  );
});

test("the TryPacket source wires checkboxes, the Blob download and analytics", () => {
  const source = read("../src/components/portfolio/TryPacket.tsx");
  assert.match(source, /"use client"/);
  assert.match(source, /HOME_PROJECTS\.map/, "lists the catalogue, not a copy");
  assert.match(source, /type="checkbox"/);
  assert.match(source, /new Blob\(\s*\[buildTryPacket\(selected\)\]/);
  assert.match(source, /text\/markdown/);
  assert.match(source, /try-packet\.md/);
  assert.match(
    source,
    /trackEvent\(\s*["']try_packet_download["']\s*,\s*\{\s*count:\s*selected\.length\s*\}\s*\)/,
  );
  assert.match(source, /disabled=\{selected\.length === 0\}/);
  assert.match(source, /onClick=\{download\}/);
});

test("the rendered picker lists six checkboxes and gates the download", async () => {
  const { components } = await modules();
  const markup = renderToStaticMarkup(createElement(components.TryPacket));
  assert.equal(
    markup.match(/type="checkbox"/g)?.length,
    HOME_PROJECTS.length,
    "one checkbox per advertised product",
  );
  for (const project of HOME_PROJECTS) {
    assert.ok(markup.includes(project.name), `lists ${project.name}`);
    assert.ok(markup.includes(project.status), `lists ${project.status}`);
  }
  const button = markup.match(/<button\b[^>]*>/);
  assert.ok(button, "the download button must render");
  assert.match(button[0], /disabled/, "nothing selected means disabled");
  assert.match(button[0], /type="button"/);
});

test("the status suffixes clear the contrast floor and stay subordinate to the names", async () => {
  const { components } = await modules();
  const markup = renderToStaticMarkup(createElement(components.TryPacket));
  const rows = markup.split("<li").slice(1);
  assert.equal(
    rows.length,
    HOME_PROJECTS.length,
    "one row per advertised product",
  );
  const failures: string[] = [];
  for (const project of HOME_PROJECTS) {
    const row = rows.find(
      (chunk) => chunk.includes(project.name) && chunk.includes(project.status),
    );
    assert.ok(row, `the picker renders a row for ${project.name}`);
    const nameInk =
      themeInkShare(/<label[^>]*class="([^"]*)"/.exec(row)?.[1]) ?? 100;
    const suffixInk =
      themeInkShare(
        new RegExp(
          `<span[^>]*class="([^"]*)"[^>]*>\\s*—\\s*${escapeRegExp(project.status)}\\s*</span>`,
        ).exec(row)?.[1],
      ) ?? nameInk;
    if (suffixInk < THEME_INK_FLOOR) {
      failures.push(
        `${project.name} status paints at ${suffixInk}% of the foreground — the floor is ${THEME_INK_FLOOR}%`,
      );
    }
    if (suffixInk >= nameInk) {
      failures.push(
        `${project.name} status paints at ${suffixInk}%, not quieter than the name at ${nameInk}%`,
      );
    }
  }
  assert.deepEqual(
    failures,
    [],
    "status suffixes break the contrast contract:\n  " + failures.join("\n  "),
  );
});

test("PortfolioListView mounts TryPacket below the catalogue list", () => {
  const view = read("../src/components/portfolio/PortfolioListView.tsx");
  assert.match(
    view,
    /import \{ TryPacket \} from "@\/components\/portfolio\/TryPacket";/,
  );
  const ulClose = view.indexOf("</ul>");
  const mount = view.indexOf("<TryPacket />");
  const sectionClose = view.indexOf("</section>", ulClose);
  assert.ok(ulClose >= 0, "the catalogue list must render its rows");
  assert.ok(mount > ulClose, "the packet picker sits below the list");
  assert.ok(
    sectionClose === -1 || mount < sectionClose,
    "the packet picker stays inside the list section",
  );
});
