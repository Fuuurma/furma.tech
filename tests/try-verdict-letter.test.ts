import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerTestHooks } from "./harness.ts";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  JsxEmit,
  ModuleKind,
  ScriptTarget,
  transpileModule,
} from "typescript";

registerTestHooks({ alias: "ts", relative: "ts" });

const {
  insertVerdictIntoMessage,
  parseVerdictCode,
  verdictCodeFor,
  verdictCodeFromContactHash,
  verdictLetterHref,
  verdictParagraphFor,
} = await import("../src/lib/try-verdict-letter.ts");
const { CONTACT_MESSAGE_LIMIT, insertBriefIntoMessage } = await import(
  "../src/lib/try-letter-brief.ts"
);
const { evaluateOwnArrival } = await import("../src/lib/renfe-own-times.ts");
const { briefFor, tryLetterBriefHref } = await import("../src/lib/try-takeaway.ts");
const { TRACKED_EVENTS, parseAnalyticsEventBody } = await import(
  "../src/lib/analytics-events.ts"
);
const { encodeBloxsVerdict, composeBloxsVerdictParagraph } = await import(
  "../src/lib/bloxs-verdict-travel.ts"
);
const { checkBloxsOwnPiece } = await import("../src/lib/bloxs-own-piece.ts");
const { deriveOwnTextVersion } = await import("../src/lib/qart-own-text.ts");
const { DEFAULT_PRINT_WIDTH_MM, evaluateScanCheck } = await import(
  "../src/lib/qart-scan-check.ts"
);
const {
  composeQArtVerdictParagraph,
  isQArtVerdictLabelSafe,
} = await import("../src/lib/qart-verdict-travel.ts");

const EXPECTED_PARAGRAPHS = {
  "on-time":
    "I checked my own times on the Renfe case page: the honest verdict was on time.",
  early:
    "I checked my own times on the Renfe case page: the honest verdict was early.",
  late:
    "I checked my own times on the Renfe case page: the honest verdict was late.",
  unknown:
    "I checked my own times on the Renfe case page: the honest verdict was unknown.",
} as const;

const KIND_INPUTS = {
  "on-time": {
    scheduled: "09:00",
    observed: "09:00",
    nextDay: false,
    source: "available",
  },
  early: {
    scheduled: "09:00",
    observed: "08:47",
    nextDay: false,
    source: "available",
  },
  late: {
    scheduled: "09:00",
    observed: "09:12",
    nextDay: false,
    source: "available",
  },
  unknown: {
    scheduled: "09:00",
    observed: "09:12",
    nextDay: false,
    source: "missing",
  },
} as const;

test("every own-times verdict kind round-trips through the exact allowlisted code", () => {
  for (const [kind, input] of Object.entries(KIND_INPUTS)) {
    assert.equal(evaluateOwnArrival(input).kind, kind);
    const code = verdictCodeFor("putarenfe", kind);
    assert.equal(code, `putarenfe:${kind}`);
    assert.ok((code ?? "").length <= 64);
    assert.deepEqual(parseVerdictCode(code), {
      productId: "putarenfe",
      kind,
    });
    assert.equal(
      verdictParagraphFor("putarenfe", kind),
      EXPECTED_PARAGRAPHS[kind as keyof typeof EXPECTED_PARAGRAPHS],
    );
  }
});

test("unknown, oversized, duplicate-shaped and free-text codes are rejected", () => {
  const rejected = [
    "",
    "putarenfe",
    "putarenfe:",
    "putarenfe:delayed",
    "putarenfe:constructor",
    "putarenfe:__proto__",
    "constructor:name",
    "putarenfe:late:again",
    "putarenfe:on_time",
    "putarenfe:ON-TIME",
    "putarenfe: late",
    " putarenfe:late",
    "putarenfe:late ",
    "pond:late",
    "unknown:unknown",
    "putarenfe:late because the train was bad",
    `putarenfe:late${"x".repeat(51)}`,
    "x".repeat(65),
  ];
  for (const raw of rejected) {
    assert.equal(parseVerdictCode(raw), null, raw);
  }
  assert.equal(parseVerdictCode(null), null);
  assert.equal(parseVerdictCode(undefined), null);
  for (const [productId, kind] of [
    ["pond", "late"],
    ["putarenfe", "delayed"],
    ["", "late"],
    ["putarenfe", ""],
  ]) {
    assert.equal(verdictCodeFor(productId, kind), null, `${productId}:${kind}`);
    assert.equal(verdictParagraphFor(productId, kind), null, `${productId}:${kind}`);
  }
});

test("each paragraph is one bounded plain sentence with no visitor measurements", () => {
  for (const paragraph of Object.values(EXPECTED_PARAGRAPHS)) {
    assert.ok(paragraph.length <= 120, `${paragraph.length} must stay bounded`);
    assert.equal((paragraph.match(/[.!?]/g) ?? []).length, 1);
    assert.ok(paragraph.endsWith("."));
    assert.doesNotMatch(paragraph, /[\r\n]/);
    assert.doesNotMatch(paragraph, /\d/);
    assert.doesNotMatch(paragraph, /station|scheduled|observed|minutes/i);
  }
});

const QART_PARAGRAPHS = {
  comfortable:
    "I checked my own label on the QArt page: the honest print verdict was comfortable.",
  tight:
    "I checked my own label on the QArt page: the honest print verdict was tight.",
  "too-small":
    "I checked my own label on the QArt page: the honest print verdict was too small.",
} as const;

test("every QArt scan verdict kind round-trips through the exact allowlisted code", () => {
  for (const [kind, paragraph] of Object.entries(QART_PARAGRAPHS)) {
    const code = verdictCodeFor("qart", kind);
    assert.equal(code, `qart:${kind}`);
    assert.ok((code ?? "").length <= 64);
    assert.deepEqual(parseVerdictCode(code), { productId: "qart", kind });
    assert.equal(verdictParagraphFor("qart", kind), paragraph);
  }
});

test("QArt verdict codes reject malformed, duplicate and free-text carriers", () => {
  const rejected = [
    "qart",
    "qart:",
    "qart:delayed",
    "qart:too small",
    "qart:Too-Small",
    "QArt:comfortable",
    "gart:comfortable",
    "putarenfe:comfortable",
    "bloxs:comfortable",
    "qart:comfortable:extra",
    "qart: comfortable",
    "qart:comfortable ",
    " qart:comfortable",
    "qart:my own label was fine",
    "qart:comfortable because it scanned",
  ];
  for (const raw of rejected) {
    assert.equal(parseVerdictCode(raw), null, raw);
  }
  for (const [productId, kind] of [
    ["qart", "delayed"],
    ["", "comfortable"],
    ["qart", ""],
  ]) {
    assert.equal(verdictCodeFor(productId, kind), null, `${productId}:${kind}`);
    assert.equal(verdictParagraphFor(productId, kind), null, `${productId}:${kind}`);
  }
});

test("each QArt verdict paragraph is one bounded sentence with no visitor measurements", () => {
  for (const paragraph of Object.values(QART_PARAGRAPHS)) {
    assert.ok(paragraph.length <= 120, `${paragraph.length} must stay bounded`);
    assert.equal((paragraph.match(/[.!?]/g) ?? []).length, 1);
    assert.ok(paragraph.endsWith("."));
    assert.doesNotMatch(paragraph, /[\r\n]/);
    assert.doesNotMatch(paragraph, /\d/);
    assert.doesNotMatch(paragraph, /\b(version|modules?|bytes?|mm|dpi|utf-8)\b/i);
    assert.doesNotMatch(paragraph, /station|scheduled|observed|minutes/i);
  }
});

test("the QArt verdict letter href preserves the brief carriers and the code round-trips", () => {
  const base = tryLetterBriefHref("qart");
  assert.equal(
    base,
    "/#contact?interest=qart&tried=qart&brief=qart",
  );
  for (const kind of ["comfortable", "tight", "too-small"] as const) {
    const href = verdictLetterHref(base, "qart", kind);
    assert.equal(href, `${base}&verdict=qart:${kind}`);
    assert.ok(href);
    assert.equal(
      verdictCodeFromContactHash(href.slice(href.indexOf("#"))),
      `qart:${kind}`,
    );
  }
  assert.equal(
    verdictCodeFromContactHash("#contact?verdict=qart%3Atight"),
    "qart:tight",
  );
  for (const hash of [
    "#contact?verdict=qart",
    "#contact?verdict=qart:",
    "#contact?verdict=qart:delayed",
    "#contact?verdict=qart:too%20small",
    "#contact?verdict=qart:comfortable:extra",
    "#contact?verdict=qart:my%20label%20was%20fine",
    "#contact?verdict=qart:comfortable&verdict=qart:tight",
    "#contact?verdict=QArt:comfortable",
  ]) {
    assert.equal(verdictCodeFromContactHash(hash), null, hash);
  }
});

test("the QArt verdict appends once after typed words and overflow leaves the letter unchanged", () => {
  const paragraph = verdictParagraphFor("qart", "comfortable");
  assert.ok(paragraph);
  const ownWords = "I want to ask about the print run.";
  const inserted = insertVerdictIntoMessage(ownWords, "qart:comfortable");
  assert.equal(inserted.overflow, false);
  assert.equal(inserted.message, `${ownWords}\n\n${paragraph}`);
  assert.deepEqual(
    insertVerdictIntoMessage(inserted.message, "qart:comfortable"),
    inserted,
  );

  const continued = `${inserted.message} It was for a window poster.`;
  assert.equal(
    insertVerdictIntoMessage(continued, "qart:comfortable").message,
    continued,
  );

  const full = "x".repeat(CONTACT_MESSAGE_LIMIT);
  const overflow = insertVerdictIntoMessage(full, "qart:too-small");
  assert.equal(overflow.message, full);
  assert.equal(overflow.overflow, true);
});

test("a multibyte QArt label lands its verdict in the letter verbatim exactly once", () => {
  const label = "QÄrt 🙂";
  const derived = deriveOwnTextVersion(label);
  assert.equal(derived.kind, "version");
  const check =
    derived.kind === "version" && isQArtVerdictLabelSafe(label)
      ? evaluateScanCheck(derived.versionModules, DEFAULT_PRINT_WIDTH_MM)
      : null;
  assert.ok(check);
  const paragraph = composeQArtVerdictParagraph(derived, check);
  assert.ok(paragraph);
  assert.equal(paragraph, verdictParagraphFor("qart", check.verdict));
  assert.ok(!paragraph.includes(label));

  const minted = verdictCodeFor("qart", check.verdict);
  assert.ok(minted);
  const parsed = parseVerdictCode(minted);
  assert.deepEqual(parsed, { productId: "qart", kind: check.verdict });
  assert.ok(parsed);
  const href = verdictLetterHref(
    tryLetterBriefHref(parsed.productId),
    parsed.productId,
    parsed.kind,
  );
  assert.ok(href);
  const code = verdictCodeFromContactHash(href.slice(href.indexOf("#")));
  assert.equal(code, `qart:${check.verdict}`);

  const ownWords = "I want to ask about printing a label for my shop window.";
  const inserted = insertVerdictIntoMessage(ownWords, code);
  assert.equal(inserted.overflow, false);
  assert.equal(inserted.message, `${ownWords}\n\n${paragraph}`);
  assert.equal(inserted.message.split(paragraph).length - 1, 1);
  assert.ok(!inserted.message.includes(label));

  assert.deepEqual(insertVerdictIntoMessage(inserted.message, code), inserted);
  const continued = `${inserted.message} It is going on a bottle, not a poster.`;
  const reapplied = insertVerdictIntoMessage(continued, code);
  assert.equal(reapplied.message, continued);
  assert.equal(reapplied.overflow, false);
});

test("oversized, control-character and ill-formed QArt labels carry no verdict to the letter", () => {
  const labels = [
    "x".repeat(214),
    "a\x00b",
    "\x01\x02",
    "bell\x07",
    "unit\x1f",
    "delete\x7f",
    "nel\x85",
    `ok${String.fromCharCode(0xd800)}end`,
    `ok${String.fromCharCode(0xdc00)}end`,
    "   ",
  ];
  for (const label of labels) {
    const derived = deriveOwnTextVersion(label);
    const check =
      derived.kind === "version" && isQArtVerdictLabelSafe(label)
        ? evaluateScanCheck(derived.versionModules, DEFAULT_PRINT_WIDTH_MM)
        : null;
    assert.equal(check, null, JSON.stringify(label));
    assert.equal(composeQArtVerdictParagraph(derived, check), null);
  }
});

test("a tampered, duplicate or free-text QArt verdict code leaves the letter byte-identical", () => {
  const message = "Already typed words about the print run.\n\nKeep this exactly.";
  for (const raw of [
    "qart:delayed",
    "qart:too small",
    "qart:Too-Small",
    "QArt:comfortable",
    "gart:comfortable",
    "putarenfe:comfortable",
    "bloxs:comfortable",
    "qart:comfortable:extra",
    "qart:my own label was fine",
    "qart:comfortable because it scanned",
    `qart:${"x".repeat(2000)}`,
  ]) {
    const result = insertVerdictIntoMessage(message, raw);
    assert.equal(result.message, message, raw);
    assert.equal(result.overflow, false, raw);
  }
  assert.equal(
    verdictCodeFromContactHash(
      "#contact?verdict=qart:comfortable&verdict=qart:tight",
    ),
    null,
  );
  assert.equal(
    insertVerdictIntoMessage(message, verdictCodeFromContactHash(
      "#contact?verdict=qart:comfortable&verdict=qart:tight",
    )).message,
    message,
  );
});

test("the verdict paragraph inserts exactly once and overflow leaves the letter unchanged", () => {
  const paragraph = verdictParagraphFor("putarenfe", "late");
  assert.ok(paragraph);
  const ownWords = "I want to ask about the measurement work.";
  const inserted = insertVerdictIntoMessage(ownWords, "putarenfe:late");
  assert.equal(inserted.overflow, false);
  assert.equal(inserted.message, `${ownWords}\n\n${paragraph}`);
  const reapplied = insertVerdictIntoMessage(inserted.message, "putarenfe:late");
  assert.deepEqual(reapplied, inserted);

  const continued = `${inserted.message} It was the morning train.`;
  assert.equal(
    insertVerdictIntoMessage(continued, "putarenfe:late").message,
    continued,
    "typing on after the sentence must not make a reload add it again",
  );

  const full = "x".repeat(CONTACT_MESSAGE_LIMIT);
  const overflow = insertVerdictIntoMessage(full, "putarenfe:late");
  assert.equal(overflow.message, full);
  assert.equal(overflow.overflow, true);
});

test("the contact fragment exposes exactly one valid verdict code and rejects malformed carriers", () => {
  assert.equal(
    verdictCodeFromContactHash(
      "#contact?interest=putarenfe&tried=putarenfe&brief=putarenfe&verdict=putarenfe:late",
    ),
    "putarenfe:late",
  );
  assert.equal(
    verdictCodeFromContactHash("#contact?verdict=putarenfe%3Aearly"),
    "putarenfe:early",
  );
  assert.equal(verdictCodeFromContactHash("#contact"), null);
  assert.equal(
    verdictCodeFromContactHash("#portfolio?verdict=putarenfe:late"),
    null,
  );
  for (const hash of [
    "#contact?verdict=",
    "#contact?verdict=putarenfe",
    "#contact?verdict=putarenfe:late:extra",
    "#contact?verdict=putarenfe:late%20because%20I%20said%20so",
    "#contact?verdict=putarenfe:late&verdict=putarenfe:late",
    `#contact?verdict=putarenfe:late${"x".repeat(51)}`,
  ]) {
    assert.equal(verdictCodeFromContactHash(hash), null, hash);
  }
});

test("the contact door preserves the brief fragment and carries only the verdict code", () => {
  const base = tryLetterBriefHref("putarenfe");
  assert.equal(
    base,
    "/#contact?interest=putarenfe&tried=putarenfe&brief=putarenfe",
  );
  assert.equal(
    verdictLetterHref(base, "putarenfe", "late"),
    `${base}&verdict=putarenfe:late`,
  );
  assert.equal(
    verdictLetterHref("/#contact", "putarenfe", "unknown"),
    "/#contact?verdict=putarenfe:unknown",
  );
  for (const baseHref of [null, "", "/portfolio/putarenfe", "#contact", "/#contactus"]) {
    assert.equal(
      verdictLetterHref(baseHref, "putarenfe", "late"),
      null,
      String(baseHref),
    );
  }
  assert.equal(
    verdictLetterHref(base, "putarenfe", "putarenfe:late with visitor words"),
    null,
  );
});

test("an invalid or absent verdict fragment leaves an existing letter byte-identical", () => {
  const message = "Already typed words.\n\nKeep this exactly.";
  for (const raw of [
    undefined,
    "",
    "putarenfe:late because I said so",
    "putarenfe:late:extra",
    `putarenfe:late${"x".repeat(51)}`,
  ]) {
    assert.equal(insertVerdictIntoMessage(message, raw).message, message);
  }
});

const TRIAIL_PARAGRAPHS = {
  separating:
    "I graded my own answers on the Triail page: the honest verdict was separating.",
  "not-separating":
    "I graded my own answers on the Triail page: the honest verdict was not separating.",
} as const;

test("every Triail verdict kind round-trips through the exact allowlisted code", () => {
  for (const [kind, paragraph] of Object.entries(TRIAIL_PARAGRAPHS)) {
    const code = verdictCodeFor("triail", kind);
    assert.equal(code, `triail:${kind}`);
    assert.ok((code ?? "").length <= 64);
    assert.deepEqual(parseVerdictCode(code), { productId: "triail", kind });
    assert.equal(verdictParagraphFor("triail", kind), paragraph);
  }
});

test("Triail verdict codes reject incomplete, malformed and free-text carriers", () => {
  const rejected = [
    "triail",
    "triail:",
    "triail:incomplete",
    "triail:delayed",
    "triail:separating:extra",
    "triail: separating",
    "triail:separating ",
    " Triail:separating",
    "triail:my own answers were fine",
    "triail:separating because it worked",
    "putarenfe:separating",
    "qart:separating",
  ];
  for (const raw of rejected) {
    assert.equal(parseVerdictCode(raw), null, raw);
  }
  for (const [productId, kind] of [
    ["triail", "incomplete"],
    ["triail", "delayed"],
    ["", "separating"],
    ["triail", ""],
  ]) {
    assert.equal(verdictCodeFor(productId, kind), null, `${productId}:${kind}`);
    assert.equal(
      verdictParagraphFor(productId, kind),
      null,
      `${productId}:${kind}`,
    );
  }
});

test("each Triail verdict paragraph is one bounded sentence with no marks, answer text or measurements", () => {
  const markValues = ["right", "wrong", "unsure"];
  const forbiddenFragments = [
    "€20",
    "€24",
    "€100",
    "€120",
    "VAT",
    "invoice",
    "net €100",
    "twenty per cent",
    "Answer A",
    "Answer B",
  ];
  for (const paragraph of Object.values(TRIAIL_PARAGRAPHS)) {
    assert.ok(paragraph.length <= 120, `${paragraph.length} must stay bounded`);
    assert.equal((paragraph.match(/[.!?]/g) ?? []).length, 1);
    assert.ok(paragraph.endsWith("."));
    assert.doesNotMatch(paragraph, /[\r\n]/);
    assert.doesNotMatch(paragraph, /\d/);
    for (const mark of markValues) {
      assert.ok(
        !paragraph.toLowerCase().includes(mark),
        `paragraph must not contain mark "${mark}"`,
      );
    }
    for (const fragment of forbiddenFragments) {
      assert.ok(
        !paragraph.includes(fragment),
        `paragraph must not contain "${fragment}"`,
      );
    }
    assert.doesNotMatch(paragraph, /station|scheduled|observed|minutes/i);
  }
});

test("the Triail verdict letter href preserves the brief carriers and the code round-trips", () => {
  const base = tryLetterBriefHref("triail");
  assert.equal(base, "/#contact?interest=triail&tried=triail&brief=triail");
  for (const kind of ["separating", "not-separating"] as const) {
    const href = verdictLetterHref(base, "triail", kind);
    assert.equal(href, `${base}&verdict=triail:${kind}`);
    assert.ok(href);
    assert.equal(
      verdictCodeFromContactHash(href.slice(href.indexOf("#"))),
      `triail:${kind}`,
    );
  }
  assert.equal(
    verdictCodeFromContactHash("#contact?verdict=triail%3Aseparating"),
    "triail:separating",
  );
  for (const hash of [
    "#contact?verdict=triail",
    "#contact?verdict=triail:",
    "#contact?verdict=triail:incomplete",
    "#contact?verdict=triail:separating:extra",
    "#contact?verdict=triail:my%20own%20answers",
    "#contact?verdict=triail:separating&verdict=triail:not-separating",
    "#contact?verdict=Triail:separating",
  ]) {
    assert.equal(verdictCodeFromContactHash(hash), null, hash);
  }
});

test("the Triail verdict appends once after typed words and overflow leaves the letter unchanged", () => {
  const paragraph = verdictParagraphFor("triail", "separating");
  assert.ok(paragraph);
  const ownWords = "I want to ask about the grading work.";
  const inserted = insertVerdictIntoMessage(ownWords, "triail:separating");
  assert.equal(inserted.overflow, false);
  assert.equal(inserted.message, `${ownWords}\n\n${paragraph}`);
  assert.deepEqual(
    insertVerdictIntoMessage(inserted.message, "triail:separating"),
    inserted,
  );

  const continued = `${inserted.message} It was for a model comparison.`;
  assert.equal(
    insertVerdictIntoMessage(continued, "triail:separating").message,
    continued,
  );

  const full = "x".repeat(CONTACT_MESSAGE_LIMIT);
  const overflow = insertVerdictIntoMessage(full, "triail:not-separating");
  assert.equal(overflow.message, full);
  assert.equal(overflow.overflow, true);
});

test("a bloxs verdict code round-trips and the paragraph names the piece, source and verdict", () => {
  const input = {
    piece: "Popover",
    source: "Radix Primitives",
    licence: "MIT",
    mechanics: "Anchoring a panel to its trigger.",
    notTaken: "The positioning engine.",
  };
  const check = checkBloxsOwnPiece(input);
  const kind = encodeBloxsVerdict(input, check);
  assert.ok(kind);
  const code = verdictCodeFor("bloxs", kind);
  assert.equal(code, `bloxs:${kind}`);
  assert.ok((code ?? "").length <= 1600);
  assert.deepEqual(parseVerdictCode(code), { productId: "bloxs", kind });
  const paragraph = verdictParagraphFor("bloxs", kind);
  assert.equal(paragraph, composeBloxsVerdictParagraph(input, check));
  assert.ok(paragraph?.includes("Popover"));
  assert.ok(paragraph?.includes("Radix Primitives"));
  assert.ok(paragraph?.includes("ready"));
});

test("a bloxs gaps verdict code round-trips every gap", () => {
  const input = {
    piece: "Popover",
    source: "",
    licence: "unknown",
    mechanics: "",
    notTaken: "",
  };
  const check = checkBloxsOwnPiece(input);
  const kind = encodeBloxsVerdict(input, check);
  assert.ok(kind);
  const code = verdictCodeFor("bloxs", kind);
  assert.ok(code);
  assert.deepEqual(parseVerdictCode(code), { productId: "bloxs", kind });
  const paragraph = verdictParagraphFor("bloxs", kind);
  assert.ok(paragraph?.includes("Named source is missing"));
  assert.ok(paragraph?.includes("Mechanics studied are missing"));
  assert.ok(paragraph?.includes("Deliberately not taken is missing"));
  assert.ok(!/ready — every field/i.test(paragraph ?? ""));
});

test("bloxs verdict codes reject malformed, oversized and tampered payloads", () => {
  const input = {
    piece: "Popover",
    source: "Radix Primitives",
    licence: "MIT",
    mechanics: "Anchoring a panel to its trigger.",
    notTaken: "The positioning engine.",
  };
  const kind = encodeBloxsVerdict(input, checkBloxsOwnPiece(input));
  assert.ok(kind);
  const tampered = kind.slice(0, -1) + (kind.endsWith("A") ? "B" : "A");
  const rejected = [
    "bloxs:",
    "bloxs:not-base64",
    "bloxs:%%%",
    `bloxs:${tampered}`,
    `bloxs:${"A".repeat(2000)}`,
    "bloxs:ready",
    "bloxs:gaps",
  ];
  for (const raw of rejected) {
    assert.equal(parseVerdictCode(raw), null, raw);
  }
  assert.equal(verdictCodeFor("bloxs", "not-base64"), null);
  assert.equal(verdictParagraphFor("bloxs", "not-base64"), null);
});

test("a bloxs verdict letter href carries the verdict carrier and inserts once", () => {
  const input = {
    piece: "Popover",
    source: "Radix Primitives",
    licence: "MIT",
    mechanics: "Anchoring a panel to its trigger.",
    notTaken: "The positioning engine.",
  };
  const check = checkBloxsOwnPiece(input);
  const kind = encodeBloxsVerdict(input, check);
  assert.ok(kind);
  const base = tryLetterBriefHref("bloxs");
  assert.equal(base, "/#contact?interest=bloxs&tried=bloxs&brief=bloxs");
  const href = verdictLetterHref(base, "bloxs", kind);
  assert.equal(href, `${base}&verdict=bloxs:${kind}`);
  assert.equal(
    verdictCodeFromContactHash(`#contact?interest=bloxs&tried=bloxs&brief=bloxs&verdict=bloxs:${kind}`),
    `bloxs:${kind}`,
  );
  const paragraph = verdictParagraphFor("bloxs", kind);
  assert.ok(paragraph);
  const inserted = insertVerdictIntoMessage("I need help with this piece.", `bloxs:${kind}`);
  assert.equal(inserted.overflow, false);
  assert.ok(inserted.message.includes(paragraph));
  const reapplied = insertVerdictIntoMessage(inserted.message, `bloxs:${kind}`);
  assert.deepEqual(reapplied, inserted);
});

test("an oversized bloxs paragraph is not inserted into a full letter", () => {
  const input = {
    piece: "Popover",
    source: "Radix Primitives",
    licence: "MIT",
    mechanics: "Anchoring a panel to its trigger.",
    notTaken: "The positioning engine.",
  };
  const check = checkBloxsOwnPiece(input);
  const kind = encodeBloxsVerdict(input, check);
  assert.ok(kind);
  const code = verdictCodeFor("bloxs", kind);
  assert.ok(code);
  const full = "x".repeat(CONTACT_MESSAGE_LIMIT);
  const overflow = insertVerdictIntoMessage(full, code);
  assert.equal(overflow.message, full);
  assert.equal(overflow.overflow, true);
});

test("a restored draft keeps the fitting Renfe brief and reports the rejected verdict", () => {
  const draft = "x".repeat(1800);
  const brief = briefFor("putarenfe");
  assert.ok(brief);
  const withBrief = insertBriefIntoMessage(draft, brief);
  assert.equal(withBrief.message, `${draft}\n\n${brief}`);
  assert.equal(withBrief.overflow, false);
  assert.deepEqual(insertVerdictIntoMessage(withBrief.message, "putarenfe:late"), {
    message: withBrief.message,
    overflow: true,
  });
});

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const componentSource = read("../src/components/portfolio/RenfeOwnTimes.tsx");

let moduleCounter = 0;

interface OwnTimesViewProps {
  state: {
    scheduled: string;
    observed: string;
    nextDay: boolean;
    source: "available" | "missing" | "unhealthy";
  };
  hydrated: boolean;
  result: ReturnType<typeof evaluateOwnArrival> | null;
  copyState: "idle" | "copied" | "manual";
  onScheduled: (value: string) => void;
  onObserved: (value: string) => void;
  onNextDay: (checked: boolean) => void;
  onSource: (source: "available" | "missing" | "unhealthy") => void;
  onSubmit: () => void;
  onCopyNote: () => void;
  onAddVerdictToLetter: () => void;
}

async function loadComponent(): Promise<{
  RenfeOwnTimesView: (props: OwnTimesViewProps) => React.ReactNode;
}> {
  const transpiled = transpileModule(componentSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "RenfeOwnTimes.tsx",
  }).outputText;
  moduleCounter += 1;
  const generated = fileURLToPath(
    new URL(`./.try-verdict-letter-${process.pid}-${moduleCounter}.mjs`, import.meta.url),
  );
  writeFileSync(generated, transpiled);
  try {
    return (await import(pathToFileURL(generated).href)) as {
      RenfeOwnTimesView: (props: OwnTimesViewProps) => React.ReactNode;
    };
  } finally {
    rmSync(generated, { force: true });
  }
}

function renderView(
  view: (props: OwnTimesViewProps) => React.ReactNode,
  props: Partial<OwnTimesViewProps> = {},
): string {
  return renderToStaticMarkup(
    createElement(view, {
      state: { scheduled: "09:00", observed: "09:12", nextDay: false, source: "available" },
      hydrated: true,
      result: null,
      copyState: "idle",
      onScheduled: () => {},
      onObserved: () => {},
      onNextDay: () => {},
      onSource: () => {},
      onSubmit: () => {},
      onCopyNote: () => {},
      onAddVerdictToLetter: () => {},
      ...props,
    }),
  );
}

test("a shown verdict renders the letter door with the brief and verdict code", async () => {
  const { RenfeOwnTimesView } = await loadComponent();
  const result = evaluateOwnArrival(KIND_INPUTS.late);
  const markup = renderView(RenfeOwnTimesView, { result });
  const anchors = [
    ...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ];
  assert.equal(anchors.length, 1);
  assert.equal(
    anchors[0]?.[1].replace(/&amp;/g, "&"),
    "/#contact?interest=putarenfe&tried=putarenfe&brief=putarenfe&verdict=putarenfe:late",
  );
  assert.match(
    (anchors[0]?.[2] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "),
    /Add this verdict to my letter/,
  );
});

test("no verdict means no letter door, and every verdict kind gets its exact code", async () => {
  const { RenfeOwnTimesView } = await loadComponent();
  assert.doesNotMatch(
    renderView(RenfeOwnTimesView),
    /Add this verdict to my letter/,
  );
  for (const [kind, input] of Object.entries(KIND_INPUTS)) {
    const markup = renderView(RenfeOwnTimesView, {
      result: evaluateOwnArrival(input),
    });
    assert.ok(
      markup.includes(`verdict=putarenfe:${kind}`),
      `${kind} must be carried by its exact code`,
    );
  }
});

test("the verdict door activation is catalogued with only product and kind", () => {
  assert.deepEqual(TRACKED_EVENTS.try_verdict_letter_open, ["product", "kind"]);
  assert.deepEqual(
    parseAnalyticsEventBody(
      JSON.stringify({
        name: "try_verdict_letter_open",
        data: { product: "qart", kind: "comfortable" },
      }),
    ),
    {
      ok: true,
      event: {
        name: "try_verdict_letter_open",
        data: { product: "qart", kind: "comfortable" },
      },
    },
  );
  for (const kind of [
    "QArt:comfortable",
    "qart:comfortable",
    "QÄrt 🙂",
    "my own label",
  ]) {
    assert.equal(
      parseAnalyticsEventBody(
        JSON.stringify({
          name: "try_verdict_letter_open",
          data: { product: "qart", kind },
        }),
      ).ok,
      false,
      kind,
    );
  }
});
