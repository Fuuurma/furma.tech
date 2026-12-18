import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildGambitRuleSheet } from "../src/lib/gambit-rule-sheet.ts";
import { GAMBIT_CARDS } from "../src/lib/gambit-turn.ts";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

test("the rule sheet covers every card with its title, piece type and exact text", () => {
  const sheet = buildGambitRuleSheet();
  for (const card of GAMBIT_CARDS) {
    assert.ok(sheet.includes(card.title), `${card.id}: title`);
    assert.ok(sheet.includes(card.pieceType), `${card.id}: piece type`);
    assert.ok(sheet.includes(card.description), `${card.id}: description`);
  }
});

test("the rule sheet states the one-piece rule for a drawn card", () => {
  const sheet = buildGambitRuleSheet();
  assert.match(
    sheet,
    /A drawn card limits the whole turn to that one piece type/,
  );
});

test("the rule sheet leaves at least four numbered turn-log lines blank", () => {
  const sheet = buildGambitRuleSheet();
  const blankLines = sheet
    .split("\n")
    .filter((line) => /^\d+\.\s*_+$/.test(line));
  assert.ok(blankLines.length >= 4, `found ${blankLines.length} blank lines`);
});

test("the rule sheet names the Gambit Deck beta on its case page", () => {
  const sheet = buildGambitRuleSheet();
  assert.match(sheet, /Gambit Deck beta/);
  assert.match(sheet, /Gambit Deck case page/);
});

test("the rule sheet invents no URL the case page does not already carry", () => {
  const sheet = buildGambitRuleSheet();
  const page = read("../src/app/portfolio/gambit-deck/page.tsx");
  const urls = sheet.match(/https?:\/\/[^\s)]+/g) ?? [];
  for (const url of urls) {
    assert.ok(page.includes(url), `invented URL: ${url}`);
  }
});

test("the builder takes card copy from GAMBIT_CARDS instead of restating it", () => {
  const source = read("../src/lib/gambit-rule-sheet.ts");
  for (const card of GAMBIT_CARDS) {
    assert.equal(source.includes(card.title), false, `${card.id}: title`);
    assert.equal(source.includes(card.description), false, `${card.id}: text`);
  }
});

test("the case page mounts the sheet once, directly after the turn example", () => {
  const page = read("../src/app/portfolio/gambit-deck/page.tsx");
  assert.equal(page.match(/<GambitRuleSheet \/>/g)?.length, 1);
  assert.match(page, /<GambitTurn \/>\s*<GambitRuleSheet \/>/);
  assert.match(
    page,
    /import \{ GambitRuleSheet \} from "@\/components\/portfolio\/GambitRuleSheet";/,
  );
});

test("the download button builds the sheet into a Markdown blob and tracks it", () => {
  const component = read("../src/components/portfolio/GambitRuleSheet.tsx");
  assert.match(component, /new Blob\(\[buildGambitRuleSheet\(\)\]/);
  assert.match(component, /URL\.createObjectURL\(/);
  assert.match(component, /anchor\.download = GAMBIT_RULE_SHEET_FILENAME/);
  assert.match(
    component,
    /trackEvent\("gambit_rulesheet_download", \{ product: "gambit-deck" \}\)/,
  );
});
