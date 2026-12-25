import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = specifier.slice("@/".length);
      const path = /\.[a-zA-Z]+$/.test(target) ? target : `${target}.ts`;
      return {
        url: new URL(`../src/${path}`, import.meta.url).href,
        shortCircuit: true,
      };
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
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

type EvaluationRoomModule = {
  EvaluationRoom: () => React.ReactNode;
  EvaluationRoomNotice: (props: {
    sawRoomHash: boolean;
  }) => React.ReactNode;
};

async function loadRoomModule(): Promise<EvaluationRoomModule> {
  const source = readFileSync(
    fileURLToPath(
      new URL(
        "../src/components/portfolio/EvaluationRoom.tsx",
        import.meta.url,
      ),
    ),
    "utf8",
  );
  const transpiled = transpileModule(source, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "EvaluationRoom.tsx",
  }).outputText;
  const generated = fileURLToPath(
    new URL(`./.evaluation-room-${process.pid}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as EvaluationRoomModule;
  } finally {
    rmSync(generated, { force: true });
  }
}

test("a plain /portfolio visit renders no evaluation section at all", async () => {
  const { EvaluationRoom } = await loadRoomModule();
  assert.equal(renderToStaticMarkup(createElement(EvaluationRoom)), "");
});

test("the notice renders nothing when no room hash was seen", async () => {
  const { EvaluationRoomNotice } = await loadRoomModule();
  assert.equal(
    renderToStaticMarkup(
      createElement(EvaluationRoomNotice, { sawRoomHash: false }),
    ),
    "",
  );
});

test("an unreadable room hash still shows the honest notice", async () => {
  const { EvaluationRoomNotice } = await loadRoomModule();
  const markup = renderToStaticMarkup(
    createElement(EvaluationRoomNotice, { sawRoomHash: true }),
  );
  assert.match(markup, /Shared evaluation/);
  assert.match(markup, /No shared evaluation in this link yet/);
  assert.match(markup, /could not be read/);
});
