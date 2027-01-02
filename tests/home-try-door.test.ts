import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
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
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
  type HomeProject,
} from "../src/lib/home-projects.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

interface Example {
  readonly projectId: string;
  readonly action: string;
  readonly href: string;
}

interface ExamplesLib {
  PORTFOLIO_EXAMPLES: readonly Example[];
}

interface SlideModule {
  PlasticProjectSlide: (props: {
    project: HomeProject;
    index: number;
    total: number;
    isActive?: boolean;
  }) => React.ReactNode;
}

const suffix = `${process.pid}`;
const generated: string[] = [];

function writeModule(name: string, source: string): string {
  const file = fileURLToPath(
    new URL(`./.home-try-door-${name}-${suffix}.mjs`, import.meta.url),
  );
  writeFileSync(file, source);
  generated.push(file);
  return `./${file.slice(file.lastIndexOf("/") + 1)}`;
}

function cleanUp(): void {
  for (const file of generated.splice(0)) rmSync(file, { force: true });
}

const LINK_STUB = `
import { createElement } from "react";
export default function Link({ href, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}
`;

const MOTION_STUB = `
import { createElement } from "react";
export function TravelLink({ href, within, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}
export function PrintedPicture({ screen }) {
  return createElement("img", { src: screen.src, alt: screen.alt });
}
export function SlideReveal({ children, className }) {
  return createElement("div", { className }, children);
}
`;

const UTILS_STUB = `
export function cn(...values) {
  return values.flat().filter(Boolean).join(" ");
}
`;

function transpile(source: string, fileName: string): string {
  return transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName,
  }).outputText;
}

let loaded: Promise<{ slide: SlideModule; examples: ExamplesLib }> | undefined;

function modules(): Promise<{ slide: SlideModule; examples: ExamplesLib }> {
  loaded ??= (async () => {
    const link = writeModule("link", LINK_STUB);
    const motion = writeModule("motion", MOTION_STUB);
    const utils = writeModule("utils", UTILS_STUB);
    const examples = writeModule(
      "examples",
      transpile(
        read("../src/lib/portfolio-examples.ts").replace(
          /from\s+"\.\/home-projects"/,
          'from "../src/lib/home-projects.ts"',
        ),
        "portfolio-examples.ts",
      ),
    );
    const slide = writeModule(
      "slide",
      transpile(
        read("../src/components/home/PlasticProjectSlide.tsx")
          .replace(/from\s+"next\/link"/, `from "${link}"`)
          .replace(
            /from\s+"@\/components\/motion\/TravelLink"/,
            `from "${motion}"`,
          )
          .replace(
            /from\s+"@\/components\/home\/PrintedPicture"/,
            `from "${motion}"`,
          )
          .replace(
            /from\s+"@\/components\/motion\/SlideReveal"/,
            `from "${motion}"`,
          )
          .replace(
            /from\s+"@\/lib\/home-projects"/,
            'from "../src/lib/home-projects.ts"',
          )
          .replace(
            /from\s+"@\/lib\/portfolio-examples"/,
            `from "${examples}"`,
          )
          .replace(
            /from\s+"@\/lib\/product-screens"/,
            'from "../src/lib/product-screens.ts"',
          )
          .replace(/from\s+"@\/lib\/utils"/, `from "${utils}"`),
        "PlasticProjectSlide.tsx",
      ),
    );
    const slideModule = (await import(
      new URL(slide, import.meta.url).href
    )) as SlideModule;
    const examplesModule = (await import(
      new URL(examples, import.meta.url).href
    )) as ExamplesLib;
    return { slide: slideModule, examples: examplesModule };
  })();
  return loaded;
}

async function renderSlide(project: HomeProject): Promise<string> {
  const { slide } = await modules();
  const index = HOME_PROJECTS.findIndex((entry) => entry.id === project.id);
  return renderToStaticMarkup(
    createElement(slide.PlasticProjectSlide, {
      project,
      index: index === -1 ? 0 : index,
      total: HOME_PROJECTS.length,
      isActive: true,
    }),
  );
}

interface Anchor {
  readonly href: string;
  readonly attrs: string;
  readonly text: string;
}

function anchors(markup: string): Anchor[] {
  return [...markup.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((match) => ({
    href: match[1]?.match(/href="([^"]*)"/)?.[1] ?? "",
    attrs: match[1] ?? "",
    text: (match[2] ?? "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  }));
}

const EXPECTED_TRY_DOORS = [
  {
    id: "tic-tac-toe",
    href: "/portfolio/tic-tac-toe-disappear#example",
    action: "make the fourth move",
  },
  {
    id: "gambit-deck",
    href: "/portfolio/gambit-deck#example",
    action: "play a card",
  },
  {
    id: "burned",
    href: "/portfolio/burned#example",
    action: "burn a word",
  },
  {
    id: "benxer",
    href: "/portfolio/benxer#example",
    action: "choose what matters",
  },
  {
    id: "triail",
    href: "/portfolio/triail#example",
    action: "pick the right answer",
  },
  {
    id: "qart",
    href: "/portfolio/qart#example",
    action: "scan a painting",
  },
  {
    id: "bloxs",
    href: "/portfolio/bloxs#example",
    action: "approve a change",
  },
  {
    id: "linkup",
    href: "/portfolio/linkup#example",
    action: "meet a stranger",
  },
  {
    id: "putarenfe",
    href: "/portfolio/putarenfe#example",
    action: "send a train",
  },
] as const;

test.after(() => cleanUp());

test("every advertised product's slide carries one try door to its example", async () => {
  for (const expected of EXPECTED_TRY_DOORS) {
    const project = HOME_PROJECTS.find((entry) => entry.id === expected.id);
    assert.ok(project, `${expected.id} must be advertised`);
    const markup = await renderSlide(project);
    assert.equal(
      markup.match(/#example/g)?.length,
      1,
      `${expected.id}: exactly one #example door`,
    );
    const door = anchors(markup).filter((anchor) => anchor.href === expected.href);
    assert.equal(door.length, 1, `${expected.id}: one door to ${expected.href}`);
    const [anchor] = door;
    assert.ok(anchor);
    assert.match(anchor.text, /^Try\b/, `${expected.id}: the door says Try`);
    assert.ok(
      anchor.text.includes(expected.action),
      `${expected.id}: the door names "${expected.action}", got "${anchor.text}"`,
    );
    assert.doesNotMatch(anchor.attrs, /tabindex="-1"/i);
    assert.doesNotMatch(anchor.attrs, /aria-hidden/);
    assert.doesNotMatch(anchor.attrs, /\bhidden\b/);
    assert.doesNotMatch(anchor.attrs, /onclick/i);
  }
});

test("the try doors are exactly the nine examples, one per advertised product", async () => {
  const { examples } = await modules();
  const rendered: string[] = [];
  for (const project of HOME_PROJECTS) {
    const markup = await renderSlide(project);
    for (const anchor of anchors(markup)) {
      if (anchor.href.includes("#example")) rendered.push(anchor.href);
    }
  }
  assert.deepEqual(rendered, EXPECTED_TRY_DOORS.map((entry) => entry.href));
  assert.deepEqual(
    examples.PORTFOLIO_EXAMPLES.map((example) => example.href),
    EXPECTED_TRY_DOORS.map((entry) => entry.href),
  );
});

test("live doors and case-page doors stay unchanged beside the try door", async () => {
  for (const project of HOME_PROJECTS) {
    const markup = await renderSlide(project);
    const all = anchors(markup);
    const caseDoors = all.filter((anchor) => anchor.href === project.href);
    assert.ok(caseDoors.length >= 1, `${project.id}: case-page door stays`);
    assert.ok(
      caseDoors.every((anchor) => /View project/.test(anchor.text)),
      `${project.id}: the case-page door still says View project`,
    );
    const live = all.filter((anchor) => anchor.href === project.live);
    if (project.live) {
      assert.equal(live.length, 1, `${project.id}: one live door`);
      const [door] = live;
      assert.ok(door);
      assert.match(door.attrs, /target="_blank"/);
      assert.match(door.attrs, /rel="noopener noreferrer"/);
      assert.match(door.text, /Open it/);
    } else {
      assert.equal(live.length, 0, `${project.id}: no live door without a URL`);
      assert.equal(
        all.filter((anchor) => anchor.href.includes("#example")).length,
        1,
      );
    }
  }
});

test("slides label real screens and concept films truthfully", async () => {
  const cases: Record<string, { yes: string[]; no: string[] }> = {
    "tic-tac-toe": {
      yes: ["Product screen", "/showcase/tictactoe-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    "gambit-deck": {
      yes: ["Product screen", "/showcase/gambit-deck-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    burned: {
      yes: ["Product screen", "/showcase/burned-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    benxer: {
      yes: ["Product screen", "/showcase/benxer-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    triail: {
      yes: ["Product screen", "/showcase/triail-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    qart: {
      yes: ["Product screen", "/showcase/qart-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    bloxs: {
      yes: ["Product screen", "/showcase/bloxs-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    linkup: {
      yes: ["Product screen", "/showcase/linkup-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
    putarenfe: {
      yes: ["Product screen", "/showcase/puta-renfe-screen.jpg"],
      no: ["Concept film", "Concept visual", "Product preview"],
    },
  };
  for (const project of HOME_PROJECTS) {
    const markup = await renderSlide(project);
    const expected = cases[project.id];
    assert.ok(expected, `${project.id} needs a label case`);
    for (const needle of expected.yes) {
      assert.ok(markup.includes(needle), `${project.id}: missing "${needle}"`);
    }
    for (const needle of expected.no) {
      assert.ok(!markup.includes(needle), `${project.id}: unexpected "${needle}"`);
    }
  }
});

test("archived projects render as today and never gain a try door", async () => {
  for (const project of ARCHIVED_PROJECTS) {
    const markup = await renderSlide(project);
    assert.doesNotMatch(markup, /#example/);
    assert.doesNotMatch(markup, /\bTry\b/);
    const all = anchors(markup);
    assert.equal(all.length, 1, `${project.id}: only the case-page door`);
    const [door] = all;
    assert.ok(door);
    assert.equal(door.href, project.href);
    assert.match(door.text, /View project/);
  }
});
