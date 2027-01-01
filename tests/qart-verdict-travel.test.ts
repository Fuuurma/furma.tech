import { test } from "node:test";
import assert from "node:assert/strict";
import { registerTestHooks, readSource } from "./harness.ts";

registerTestHooks({ relative: "dot-only" });

const {
  composeQArtVerdictParagraph,
  isQArtVerdictLabelSafe,
  QART_VERDICT_PARAGRAPHS,
} = await import("../src/lib/qart-verdict-travel.ts");
const { deriveOwnTextVersion } = await import("../src/lib/qart-own-text.ts");
const {
  DEFAULT_PRINT_WIDTH_MM,
  evaluateScanCheck,
} = await import("../src/lib/qart-scan-check.ts");

const componentSource = readSource("src/components/portfolio/QArtOwnText.tsx");
const libSource = readSource("src/lib/qart-verdict-travel.ts");

const VERDICT_SENTENCES = {
  comfortable:
    "I checked my own label on the QArt page: the honest print verdict was comfortable.",
  tight:
    "I checked my own label on the QArt page: the honest print verdict was tight.",
  "too-small":
    "I checked my own label on the QArt page: the honest print verdict was too small.",
} as const;

function versionCheck(text: string, printWidthMm = DEFAULT_PRINT_WIDTH_MM) {
  const derived = deriveOwnTextVersion(text);
  if (derived.kind !== "version") {
    throw new Error(`expected a version for ${JSON.stringify(text)}`);
  }
  return {
    derived,
    check: evaluateScanCheck(derived.versionModules, printWidthMm),
  };
}

test("the three scan verdicts share one bounded sentence home", () => {
  assert.deepEqual(
    Object.keys(QART_VERDICT_PARAGRAPHS).sort(),
    ["comfortable", "tight", "too-small"],
  );
  assert.equal(
    QART_VERDICT_PARAGRAPHS.comfortable,
    VERDICT_SENTENCES.comfortable,
  );
  assert.equal(QART_VERDICT_PARAGRAPHS.tight, VERDICT_SENTENCES.tight);
  assert.equal(
    QART_VERDICT_PARAGRAPHS["too-small"],
    VERDICT_SENTENCES["too-small"],
  );
});

test("the verdict paragraph is the one bounded sentence for the scan verdict", () => {
  const cases = [
    { text: "furma.tech", printWidthMm: 30, verdict: "comfortable" },
    { text: "x".repeat(213), printWidthMm: 50, verdict: "tight" },
    { text: "x".repeat(213), printWidthMm: 40, verdict: "too-small" },
  ] as const;
  for (const { text, printWidthMm, verdict } of cases) {
    const { derived, check } = versionCheck(text, printWidthMm);
    assert.equal(check.verdict, verdict);
    assert.equal(
      composeQArtVerdictParagraph(derived, check),
      VERDICT_SENTENCES[verdict],
    );
  }
});

test("the verdict paragraph carries no visitor measurements", () => {
  for (const paragraph of Object.values(VERDICT_SENTENCES)) {
    assert.ok(paragraph.length <= 120, `${paragraph.length} must stay bounded`);
    assert.equal((paragraph.match(/[.!?]/g) ?? []).length, 1);
    assert.ok(paragraph.endsWith("."));
    assert.doesNotMatch(paragraph, /[\r\n]/);
    assert.doesNotMatch(paragraph, /\d/);
    assert.doesNotMatch(
      paragraph,
      /\b(version|modules?|bytes?|mm|dpi|utf-8)\b/i,
    );
    assert.doesNotMatch(paragraph, /station|scheduled|observed|minutes/i);
  }
});

test("carryable labels are well-formed text without control characters", () => {
  for (const label of [
    "QÄrt 🙂",
    "furma.tech",
    "a\tb",
    "line\nbreak",
    "carriage\rreturn",
    "õ".repeat(7),
  ]) {
    assert.equal(isQArtVerdictLabelSafe(label), true, JSON.stringify(label));
  }
  for (const label of [
    "a\x00b",
    "\x01\x02",
    "bell\x07",
    "unit\x1f",
    "delete\x7f",
    "nel\x85",
    `ok${String.fromCharCode(0xd800)}end`,
    `ok${String.fromCharCode(0xdc00)}end`,
  ]) {
    assert.equal(isQArtVerdictLabelSafe(label), false, JSON.stringify(label));
  }
});

test("the paragraph is null unless the text derived a version with a check", () => {
  const { derived, check } = versionCheck("furma.tech");
  assert.equal(
    composeQArtVerdictParagraph(deriveOwnTextVersion(""), check),
    null,
  );
  assert.equal(
    composeQArtVerdictParagraph(
      deriveOwnTextVersion("x".repeat(214)),
      check,
    ),
    null,
  );
  assert.equal(composeQArtVerdictParagraph(derived, null), null);
});

test("multibyte and ASCII labels with the same verdict produce the same paragraph", () => {
  const ascii = versionCheck("furma.tech");
  const multibyte = versionCheck("õ".repeat(7));
  assert.equal(ascii.derived.bytes, 10);
  assert.equal(multibyte.derived.bytes, 14);
  assert.equal(ascii.check.verdict, multibyte.check.verdict);
  const paragraph = composeQArtVerdictParagraph(ascii.derived, ascii.check);
  assert.equal(paragraph, VERDICT_SENTENCES[ascii.check.verdict]);
  assert.equal(
    composeQArtVerdictParagraph(multibyte.derived, multibyte.check),
    paragraph,
  );
});

test("the room href reopens with the label, version and the qart product only", () => {
  assert.doesNotMatch(libSource, /buildQArtEvaluationRoomHref/);
  assert.doesNotMatch(libSource, /evaluation-room/);
  assert.doesNotMatch(componentSource, /buildQArtEvaluationRoomHref/);
});

test("the room href is null for bad versions and labels the room cannot carry verbatim", () => {
  assert.doesNotMatch(libSource, /buildQArtEvaluationRoomHref/);
  assert.doesNotMatch(libSource, /evaluation-room/);
  const { derived, check } = versionCheck("furma.tech");
  const paragraph = composeQArtVerdictParagraph(derived, check);
  assert.ok(paragraph !== null);
});

test("QArtOwnText offers the verdict surface only for carryable labels", () => {
  assert.match(
    componentSource,
    /derived\.kind === "version" && isQArtVerdictLabelSafe\(text\)/,
  );
  assert.match(
    componentSource,
    /check === null \? null : encodeQArtCode\(text\)/,
  );
  assert.match(componentSource, /evaluateScanCheck\(derived\.versionModules, printWidthMm\)/);
  assert.doesNotMatch(componentSource, /<form[\s>]/);
});

test("QArtOwnText keeps the copy and letter doors and stays free of the evaluation-room door", () => {
  assert.match(componentSource, /from "@\/lib\/qart-verdict-travel"/);
  assert.match(componentSource, /composeQArtVerdictParagraph\(/);
  assert.match(componentSource, /Copy verdict paragraph/);
  assert.match(componentSource, /navigator\.clipboard/);
  assert.match(componentSource, /writeText\(/);
  assert.match(componentSource, /from "@\/lib\/try-verdict-letter"/);
  assert.match(componentSource, /from "@\/lib\/try-takeaway"/);
  assert.match(componentSource, /verdictLetterHref\(/);
  assert.match(componentSource, /tryLetterBriefHref\("qart"\)/);
  assert.match(componentSource, /Add this verdict to my letter/);
  assert.match(componentSource, /try_verdict_letter_open/);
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
  assert.deepEqual(events, [
    "byo_qart_text_checked",
    "qart_code_download",
    "try_verdict_letter_open",
  ]);
});

test("the travel lib uses the landed codec and stays pure", () => {
  assert.doesNotMatch(libSource, /evaluation-room/);
  assert.doesNotMatch(libSource, /buildQArtEvaluationRoomHref/);
  assert.doesNotMatch(
    libSource,
    /window|document|localStorage|sessionStorage|indexedDB|navigator|fetch\(|XMLHttpRequest|sendBeacon|console\.|trackEvent|new Blob|createObjectURL|setTimeout|process\./,
  );
});
