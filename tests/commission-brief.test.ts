import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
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

interface Brief {
  text: string;
  interest: string;
}

interface BriefLib {
  composeCommissionBrief: (input: {
    goal: string;
    proofId?: string | null;
    timing?: string;
  }) => Brief | null;
  portfolioExampleFor: (
    projectId: string,
  ) =>
    | { projectName: string; action: string; href: string }
    | undefined;
}

let moduleCounter = 0;
let loaded: Promise<BriefLib> | undefined;

async function loadBrief(): Promise<BriefLib> {
  const suffix = `${process.pid}-${++moduleCounter}`;
  const depName = `.commission-dep-${suffix}.mjs`;
  const briefName = `.commission-brief-${suffix}.mjs`;
  const depFile = fileURLToPath(new URL(`./${depName}`, import.meta.url));
  const briefFile = fileURLToPath(new URL(`./${briefName}`, import.meta.url));
  const depSource = read("../src/lib/portfolio-examples.ts").replace(
    /from\s+"\.\/home-projects"/,
    'from "../src/lib/home-projects.ts"',
  );
  const depTranspiled = transpileModule(depSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "portfolio-examples.ts",
  }).outputText;
  writeFileSync(depFile, depTranspiled);
  const briefSource = read("../src/lib/commission-brief.ts")
    .replace(/from\s+"@\/lib\/portfolio-examples"/, `from "./${depName}"`)
    .replace(/from\s+"@\/lib\/contact-link"/, `from "./${depName}"`);
  const briefTranspiled = transpileModule(briefSource, {
    compilerOptions: {
      jsx: JsxEmit.ReactJSX,
      module: ModuleKind.ES2022,
      target: ScriptTarget.ES2022,
    },
    fileName: "commission-brief.ts",
  }).outputText;
  writeFileSync(briefFile, briefTranspiled);
  try {
    const brief = (await import(pathToFileURL(briefFile).href)) as BriefLib;
    const dep = (await import(pathToFileURL(depFile).href)) as BriefLib;
    return { ...brief, portfolioExampleFor: dep.portfolioExampleFor };
  } finally {
    rmSync(depFile, { force: true });
    rmSync(briefFile, { force: true });
  }
}

function lib(): Promise<BriefLib> {
  loaded ??= loadBrief();
  return loaded;
}

test("blank goal returns null", async () => {
  const { composeCommissionBrief } = await lib();
  assert.equal(composeCommissionBrief({ goal: "" }), null);
  assert.equal(composeCommissionBrief({ goal: "   \n\t  " }), null);
});

test("valid proofId sets interest and adds the closest proof line", async () => {
  const { composeCommissionBrief, portfolioExampleFor } = await lib();
  const pondProject = HOME_PROJECTS.find((p) => p.id === "pond");
  assert.ok(pondProject);
  const example = portfolioExampleFor("pond");
  assert.ok(example);
  const brief = composeCommissionBrief({
    goal: "I am building a planner for our studio.",
    proofId: "pond",
  });
  assert.ok(brief);
  assert.equal(brief.interest, "pond");
  const line = `Closest proof I looked at: ${example.projectName} — ${example.action} (${example.href})`;
  assert.ok(brief.text.includes(line), `missing proof line in: ${brief.text}`);
  assert.ok(brief.text.startsWith("I am building a planner"));
});

test("missing or invalid proofId falls back to all with no proof line", async () => {
  const { composeCommissionBrief } = await lib();
  for (const proofId of [undefined, null, "not-a-proof"] as const) {
    const brief = composeCommissionBrief({
      goal: "I need a custom dashboard.",
      proofId,
    });
    assert.ok(brief);
    assert.equal(brief.interest, "all");
    assert.doesNotMatch(brief.text, /Closest proof I looked at:/);
  }
});

test("timing line appears only when timing is nonblank", async () => {
  const { composeCommissionBrief } = await lib();
  const withTiming = composeCommissionBrief({
    goal: "I am making a booking tool.",
    timing: "next month",
  });
  assert.ok(withTiming);
  assert.ok(withTiming.text.includes("Timing on my side: next month"));

  const blankTiming = composeCommissionBrief({
    goal: "I am making a booking tool.",
    timing: "   ",
  });
  assert.ok(blankTiming);
  assert.doesNotMatch(blankTiming.text, /Timing on my side:/);

  const noTiming = composeCommissionBrief({ goal: "I am making a booking tool." });
  assert.ok(noTiming);
  assert.doesNotMatch(noTiming.text, /Timing on my side:/);
});

test("goal and timing whitespace is trimmed and collapsed", async () => {
  const { composeCommissionBrief } = await lib();
  const brief = composeCommissionBrief({
    goal: "  I   am\n\tmaking   something  ",
    timing: "  sometime   soon ",
  });
  assert.ok(brief);
  assert.ok(brief.text.startsWith("I am making something"));
  assert.ok(brief.text.includes("Timing on my side: sometime soon"));
  assert.doesNotMatch(brief.text, / {2,}|\t/);
});

test("over-2000 goal or composed text returns null", async () => {
  const { composeCommissionBrief } = await lib();
  assert.equal(composeCommissionBrief({ goal: "a".repeat(2001) }), null);
  const goal = "a".repeat(1990);
  assert.equal(
    composeCommissionBrief({ goal, timing: "b".repeat(50), proofId: "pond" }),
    null,
  );
  const ok = composeCommissionBrief({ goal: "a".repeat(1500) });
  assert.ok(ok);
  assert.ok(ok.text.length <= 2000);
});

test("composed text invents no price, duration or promise", async () => {
  const { composeCommissionBrief } = await lib();
  const brief = composeCommissionBrief({
    goal: "I am building a tool for my team.",
    proofId: "bloxs",
    timing: "when ready",
  });
  assert.ok(brief);
  assert.doesNotMatch(brief.text, /we can deliver/i);
  assert.doesNotMatch(brief.text, /[€$£]/);
  assert.doesNotMatch(brief.text, /\b\d+\s*(weeks?|days?|months?)\b/i);
  assert.doesNotMatch(brief.text, /\b(EUR|USD|GBP)\b/);
  assert.doesNotMatch(brief.text, /\bprice\b/i);
});

test("CommissionBrief component wires tracking, preview edit lock and start over", () => {
  const source = read("../src/components/home/CommissionBrief.tsx");
  assert.match(source, /trackEvent\(["']commission_brief_used["']/);
  assert.match(source, /onUseBrief/);
  assert.match(source, /Use this in my letter/);
  assert.match(source, /Start over/);
  assert.match(source, /None \/ general/);
  assert.match(source, /PORTFOLIO_EXAMPLES/);
  assert.match(source, /disabled=\{!composed\}/);
  assert.match(source, /Your brief is in the letter — edit it freely before sending\./);
  assert.match(source, /manuallyEdited/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|fetch\(/);
});

test("PlasticHome renders the brief above the form only when not sent and wires onUseBrief", () => {
  const source = read("../src/components/home/PlasticHome.tsx");
  assert.match(source, /<CommissionBrief onUseBrief=\{handleUseBrief\} \/>/);
  const sentIndex = source.indexOf('status === "sent"');
  const briefIndex = source.indexOf("<CommissionBrief onUseBrief={handleUseBrief} />");
  const formIndex = source.indexOf("<form", briefIndex);
  assert.ok(sentIndex >= 0 && briefIndex > sentIndex, "brief must sit in the non-sent branch");
  assert.ok(formIndex > briefIndex, "brief must render directly above the contact form");
  assert.match(source, /placeCommissionBrief\(letter\.message, text, placedBriefText\.current\)/);
  assert.match(source, /onInterestChange\(briefInterest\)/);
  assert.match(source, /clearFieldError\("message"\)/);
  assert.match(source, /contact-message/);
});
