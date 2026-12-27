import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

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

const { composeQArtVerdictParagraph, buildQArtEvaluationRoomHref } =
  await import("../src/lib/qart-verdict-travel.ts");
const { decodeEvaluationRoom } = await import("../src/lib/evaluation-room.ts");
const { deriveOwnTextVersion } = await import("../src/lib/qart-own-text.ts");
const {
  DEFAULT_PRINT_WIDTH_MM,
  evaluateScanCheck,
  formatModuleMm,
} = await import("../src/lib/qart-scan-check.ts");

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const componentSource = read("src/components/portfolio/QArtOwnText.tsx");
const libSource = read("src/lib/qart-verdict-travel.ts");

function versionCheck(text: string) {
  const derived = deriveOwnTextVersion(text);
  if (derived.kind !== "version") {
    throw new Error(`expected a version for ${JSON.stringify(text)}`);
  }
  return {
    derived,
    check: evaluateScanCheck(derived.versionModules, DEFAULT_PRINT_WIDTH_MM),
  };
}

test("the verdict paragraph names the label, version, modules, bytes, module size, verdict and case page", () => {
  const { derived, check } = versionCheck("furma.tech");
  assert.equal(derived.version, 1);
  assert.equal(derived.versionModules, 21);
  assert.equal(derived.bytes, 10);
  assert.equal(derived.capacity, 14);
  const paragraph = composeQArtVerdictParagraph("furma.tech", derived, check);
  assert.ok(paragraph !== null);
  assert.ok(paragraph.includes("furma.tech"));
  assert.ok(paragraph.includes("version 1"));
  assert.ok(paragraph.includes("21 × 21"));
  assert.ok(paragraph.includes("10 of 14 UTF-8 bytes"));
  assert.ok(paragraph.includes(`${DEFAULT_PRINT_WIDTH_MM} mm`));
  assert.ok(paragraph.includes(formatModuleMm(check.moduleMm)));
  assert.ok(paragraph.includes(check.verdictLabel));
  assert.ok(paragraph.includes(check.statement));
  assert.ok(paragraph.includes("/portfolio/qart"));
});

test("the paragraph is null unless the text derived a version with a check", () => {
  const { check } = versionCheck("furma.tech");
  assert.equal(
    composeQArtVerdictParagraph("", deriveOwnTextVersion(""), check),
    null,
  );
  assert.equal(
    composeQArtVerdictParagraph(
      "x".repeat(214),
      deriveOwnTextVersion("x".repeat(214)),
      check,
    ),
    null,
  );
  const { derived } = versionCheck("furma.tech");
  assert.equal(composeQArtVerdictParagraph("furma.tech", derived, null), null);
});

test("the room href reopens with the label, version and the qart product only", () => {
  const href = buildQArtEvaluationRoomHref("furma.tech", 1);
  assert.ok(href !== null);
  assert.ok(href.startsWith("/portfolio#evaluation-room="));
  const room = decodeEvaluationRoom(href);
  assert.ok(room !== null);
  assert.deepEqual(room.qart, { label: "furma.tech", version: 1 });
  assert.deepEqual(room.productIds, ["qart"]);
  assert.equal(room.need, "");
  assert.equal(room.gambitNote, "");
  assert.deepEqual(room.renfe, { from: "", to: "", budgetMinutes: 15 });
  assert.deepEqual(room.pond, { title: "", day: "today" });
});

test("a multibyte label round-trips exactly through the room link", () => {
  const label = "QÄrt 🙂";
  const { derived } = versionCheck(label);
  const href = buildQArtEvaluationRoomHref(label, derived.version);
  assert.ok(href !== null);
  const room = decodeEvaluationRoom(href);
  assert.ok(room !== null);
  assert.deepEqual(room.qart, { label, version: derived.version });
  assert.deepEqual(room.productIds, ["qart"]);
});

test("the room href is null for bad versions and labels the room cannot carry verbatim", () => {
  for (const version of [0, 11, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(buildQArtEvaluationRoomHref("furma.tech", version), null);
  }
  assert.equal(buildQArtEvaluationRoomHref("", 1), null);
  assert.equal(buildQArtEvaluationRoomHref("   ", 1), null);
  assert.equal(buildQArtEvaluationRoomHref("x".repeat(201), 10), null);
  const exact = "x".repeat(200);
  const href = buildQArtEvaluationRoomHref(exact, 10);
  assert.ok(href !== null);
  assert.equal(decodeEvaluationRoom(href)?.qart.label, exact);
});

test("QArtOwnText keeps the copy door and stays free of the evaluation-room door", () => {
  assert.match(componentSource, /from "@\/lib\/qart-verdict-travel"/);
  assert.match(componentSource, /composeQArtVerdictParagraph\(/);
  assert.match(componentSource, /Copy verdict paragraph/);
  assert.match(componentSource, /navigator\.clipboard/);
  assert.match(componentSource, /writeText\(/);
  assert.doesNotMatch(componentSource, /buildQArtEvaluationRoomHref/);
  assert.doesNotMatch(componentSource, /Open the evaluation room/);
  assert.doesNotMatch(componentSource, /evaluationHref/);
  const onChangeAt = componentSource.indexOf("onChange=");
  assert.ok(onChangeAt !== -1);
  const handler = componentSource.slice(onChangeAt, onChangeAt + 300);
  assert.match(handler, /setText\(event\.target\.value\)/);
  assert.match(handler, /setCopyState\("idle"\)/);
  const events = [...componentSource.matchAll(/trackEvent\("([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(events, ["byo_qart_text_checked"]);
});

test("the travel lib uses the landed codec and stays pure", () => {
  assert.match(libSource, /from "\.\/evaluation-room"/);
  assert.match(libSource, /encodeEvaluationRoom\(/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|fetch\(|XMLHttpRequest|sendBeacon|console\.|trackEvent|new Blob|createObjectURL|setTimeout|process\./,
  );
});
