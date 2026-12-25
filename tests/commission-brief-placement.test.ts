import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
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

const { placeCommissionBrief } = await import(
  "../src/lib/commission-brief-placement.ts"
);

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

const multiParagraphBrief = [
  "I am making a planning tool for a small studio.",
  "",
  "Closest proof I looked at: Pond — capture a note (/portfolio/pond)",
  "Timing on my side: next month",
].join("\n");

test("a blank message becomes the brief", () => {
  for (const message of ["", "   \n\t  "]) {
    assert.deepEqual(placeCommissionBrief(message, multiParagraphBrief, null), {
      message: multiParagraphBrief,
      outcome: "placed",
    });
  }
});

test("a previous brief is replaced in place without losing the letter around it", () => {
  const previous = [
    "First version of the brief.",
    "",
    "It has several paragraphs.",
  ].join("\n");
  const next = "Replacement brief with a literal $& sign.\n\nSecond paragraph.";
  const message = `My own opening.\n\n${previous}\n\nMy own closing with a literal $& sign.`;
  assert.deepEqual(placeCommissionBrief(message, next, previous), {
    message: `My own opening.\n\n${next}\n\nMy own closing with a literal $& sign.`,
    outcome: "replaced",
  });
});

test("replacing a previous brief with the same text leaves the letter unchanged", () => {
  const message = `A sentence I typed.\n\n${multiParagraphBrief}\n\nA second sentence.`;
  assert.deepEqual(
    placeCommissionBrief(message, multiParagraphBrief, multiParagraphBrief),
    { message, outcome: "unchanged" },
  );
});

test("a repeated previous brief is ambiguous, so both copies stay and the new brief appends", () => {
  const previous = "Brief copy that appears twice.";
  const next = "The edited brief.";
  const message = `${previous}\n\nMy middle paragraph.\n\n${previous}`;
  assert.deepEqual(placeCommissionBrief(message, next, previous), {
    message: `${message}\n\n${next}`,
    outcome: "placed",
  });
});

test("an edited previous brief counts as the visitor's words and stays", () => {
  const previous = "Original brief wording.";
  const edited = "Original brief wording, edited by me.";
  const next = "A replacement brief.";
  const message = `My opening.\n\n${edited}\n\nMy closing.`;
  assert.deepEqual(placeCommissionBrief(message, next, previous), {
    message: `${message}\n\n${next}`,
    outcome: "placed",
  });
});

test("a carried shortlist remains untouched when the brief is appended", () => {
  const shortlist = [
    "Products I picked from the Furma.tech portfolio:",
    "- Pond (In Development): capture a note — /portfolio/pond",
    "- QArt (In Development): scan-check a code — /portfolio/qart",
  ].join("\n");
  const message = `I typed this first.\n\n${shortlist}`;
  assert.deepEqual(placeCommissionBrief(message, multiParagraphBrief, null), {
    message: `${message}\n\n${multiParagraphBrief}`,
    outcome: "placed",
  });
});

test("append results of exactly 2000 characters fit and 2001 characters overflow", () => {
  const message = "x".repeat(1000);
  const fitting = "y".repeat(998);
  const placed = placeCommissionBrief(message, fitting, null);
  assert.equal(placed.outcome, "placed");
  assert.equal(placed.message.length, 2000);
  assert.equal(placed.message, `${message}\n\n${fitting}`);

  const tooLong = "y".repeat(999);
  assert.deepEqual(placeCommissionBrief(message, tooLong, null), {
    message,
    outcome: "overflow",
  });
});

test("replacement overflow returns the original letter untouched", () => {
  const previous = "short brief";
  const message = `typed\n\n${previous}\n\nmore`;
  const tooLong = "z".repeat(2000);
  assert.deepEqual(placeCommissionBrief(message, tooLong, previous), {
    message,
    outcome: "overflow",
  });
});

test("blank brief text leaves the original message unchanged", () => {
  for (const text of ["", "  \n\t "]) {
    assert.deepEqual(placeCommissionBrief("Already typed.", text, null), {
      message: "Already typed.",
      outcome: "unchanged",
    });
    assert.deepEqual(placeCommissionBrief("", text, null), {
      message: "",
      outcome: "unchanged",
    });
  }
});

test("PlasticHome computes one placement outside the state updater and remembers it", () => {
  const source = read("../src/components/home/PlasticHome.tsx");
  assert.match(
    source,
    /import \{ placeCommissionBrief \} from "@\/lib\/commission-brief-placement"/,
  );
  assert.match(source, /const placedBriefText = useRef<string \| null>\(null\)/);

  const handleUse = between(
    source,
    "function handleUseBrief",
    "function handleClearBrief",
  );
  const placement = handleUse.indexOf("placeCommissionBrief(");
  const update = handleUse.indexOf("setLetter(");
  assert.ok(placement >= 0, "the placement must be computed in handleUseBrief");
  assert.ok(update > placement, "the placement must be computed before state updates");
  assert.doesNotMatch(
    handleUse.slice(update),
    /placeCommissionBrief\(/,
    "Strict Mode must not be able to place the brief twice inside an updater",
  );
  assert.match(handleUse, /placeCommissionBrief\(letter\.message, text, placedBriefText\.current\)/);
  assert.match(handleUse, /if \(placement\.outcome === "overflow"\) return placement\.outcome;/);
  assert.match(handleUse, /placedBriefText\.current = text;/);
  assert.match(handleUse, /onInterestChange\(briefInterest\)/);
  assert.match(handleUse, /clearFieldError\("message"\)/);
  assert.match(handleUse, /invalidateCopy\(\)/);
  assert.match(handleUse, /setFocusRequest\(\{ kind: "message" \}\)/);
  assert.match(handleUse, /return placement\.outcome;/);

  const overflow = handleUse.indexOf(
    'if (placement.outcome === "overflow") return placement.outcome;',
  );
  const topic = handleUse.indexOf("onInterestChange(briefInterest)");
  assert.ok(overflow >= 0 && topic > overflow, "overflow must return before changing the topic");

  const writeAnother = between(source, "function writeAnother", "useEffect");
  assert.match(writeAnother, /placedBriefText\.current = null;/);
});

test("CommissionBrief uses the returned outcome for tracking and blank previews do nothing", () => {
  const source = read("../src/components/home/CommissionBrief.tsx");
  assert.match(
    source,
    /import type \{ CommissionBriefPlacementOutcome \} from "@\/lib\/commission-brief-placement"/,
  );
  assert.match(
    source,
    /onUseBrief: \(text: string, interest: ContactInterest\) => CommissionBriefPlacementOutcome/,
  );

  const handleUse = between(source, "function handleUse()", "const useTopicLabel");
  assert.match(handleUse, /previewText\.trim\(\) === ""/);
  assert.match(handleUse, /const outcome = onUseBrief\(previewText, composed\.interest\)/);
  assert.match(handleUse, /outcome === "placed" \|\| outcome === "replaced"/);
  assert.match(handleUse, /trackEvent\("commission_brief_used", \{ interest: composed\.interest \}\)/);
  assert.match(handleUse, /setUseResult\(\{ outcome, interest: composed\.interest \}\)/);

  const blankGuard = handleUse.indexOf('previewText.trim() === ""');
  const callback = handleUse.indexOf("onUseBrief(previewText, composed.interest)");
  assert.ok(blankGuard >= 0 && callback > blankGuard, "the blank-preview guard must precede the callback");
  const tracking = handleUse.indexOf('trackEvent("commission_brief_used"');
  assert.ok(tracking > callback, "tracking must wait for the outcome");
});

test("CommissionBrief reports each placement outcome and start over clears it", () => {
  const source = read("../src/components/home/CommissionBrief.tsx");
  for (const sentence of [
    "Your brief is in the letter — edit it freely before sending.",
    "Your brief is updated in the letter — edit it freely before sending.",
    "This brief is already in your letter.",
    "There isn't room for this brief in a 2000-character letter. Make space, then add it again.",
  ]) {
    assert.ok(source.includes(sentence), `missing status copy: ${sentence}`);
  }
  assert.match(source, /role="status"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /useResult\.outcome !== "overflow"/);
  assert.match(source, /Topic: \$\{useTopicLabel\}\./);

  const startOver = between(
    source,
    "function handleStartOver()",
    "function handleExcerptGoal",
  );
  assert.match(startOver, /setUseResult\(null\)/);
});

test("the page keeps the existing brief mount point", () => {
  const source = read("../src/components/home/PlasticHome.tsx");
  assert.match(source, /<CommissionBrief onUseBrief=\{handleUseBrief\} \/>/);
  const sentIndex = source.indexOf('status === "sent"');
  const briefIndex = source.indexOf("<CommissionBrief onUseBrief={handleUseBrief} />");
  const formIndex = source.indexOf("<form", briefIndex);
  assert.ok(sentIndex >= 0 && briefIndex > sentIndex, "brief must sit in the non-sent branch");
  assert.ok(formIndex > briefIndex, "brief must render directly above the contact form");
});
