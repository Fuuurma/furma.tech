import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const shell = read("src/components/peek/PeekPage.tsx");
const styles = read("src/components/peek/peek.css");

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const mediaBlock = (source: string, prelude: string) => {
  const start = source.indexOf(prelude);
  if (start === -1) return "";
  const open = source.indexOf("{", start);
  if (open === -1) return "";
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, index);
    }
  }
  return "";
};

const ruleBody = (source: string, selector: string) => {
  const pattern = new RegExp(
    `(?:^|})\\s*${escapeRegExp(selector)}\\s*\\{([^}]*)`,
    "m",
  );
  return source.match(pattern)?.[1] ?? "";
};

const declarationValues = (body: string, property: string, unit: string) => {
  const declaration = body.match(
    new RegExp(`(?:^|;)\\s*${property}\\s*:([^;]+)`),
  )?.[1];
  if (!declaration) return [];
  return [...declaration.matchAll(/(\d+(?:\.\d+)?)([a-z%]*)/g)]
    .filter(
      (match) =>
        match[2] === unit || (match[2] === "" && Number(match[1]) === 0),
    )
    .map((match) => Number(match[1]));
};

const firstValue = (body: string, property: string, unit: string) =>
  declarationValues(body, property, unit)[0];

test("the state sentence renders inside the first screen, inside the door area, once", () => {
  const stageOpen = shell.indexOf('<section id="example"');
  const stageClose = shell.indexOf("</section>", stageOpen);
  const doorOpen = shell.indexOf('className="peek-door"');
  const doorClose = shell.indexOf("</div>", doorOpen);
  const peekScreen = shell.indexOf("<PeekScreen");
  const stateAt = shell.indexOf('className="peek-state"');

  assert.ok(stageOpen !== -1 && stageClose > stageOpen);
  assert.ok(doorOpen > stageOpen && doorOpen < stageClose);
  assert.ok(stateAt > doorOpen && stateAt < doorClose);
  assert.ok(peekScreen === -1 || stateAt < peekScreen);
  assert.equal(shell.split("peek-state").length - 1, 1);
});

test("the door still opens live products and letters the rest", () => {
  assert.match(shell, /href=\{project\.live\}/);
  assert.match(shell, /target="_blank"/);
  assert.match(shell, /rel="noopener noreferrer"/);
  assert.match(shell, /\/#contact\?interest=\$\{project\.id\}/);
});

test("the in-stage state keeps note scale", () => {
  const rule = styles.match(/\.peek-state\s*\{([^}]*)\}/);
  assert.ok(rule, "peek.css has a .peek-state rule");
  assert.match(rule[1], /font-size:\s*14px/);
});

test("no peek tap target sits under the 44px floor", () => {
  const offenders: string[] = [];
  for (const rule of styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = rule[1].replace(/\s+/g, " ").trim();
    for (const decl of rule[2].matchAll(/min-height:\s*(\d+(?:\.\d+)?)px/g)) {
      const px = Number(decl[1]);
      if (px > 0 && px < 44) {
        offenders.push(`${selector} { min-height: ${decl[1]}px }`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test("compact phones recover vertical space without weakening the door", () => {
  const compact = mediaBlock(
    styles,
    "@media (max-width: 860px) and (max-height: 750px)",
  );
  assert.notEqual(compact, "", "a compact phone block exists");

  const stage = ruleBody(compact, ".peek .peek-stage");
  assert.ok(firstValue(stage, "row-gap", "px") <= 8, "stage row gap");
  assert.ok(firstValue(stage, "padding-block", "px") <= 8, "stage padding");

  const line = ruleBody(compact, ".peek .peek-line");
  assert.ok(firstValue(line, "margin-top", "px") <= 4, "idea margin");
  assert.ok(firstValue(line, "font-size", "px") <= 18, "idea size");

  const action = ruleBody(compact, ".peek .peek-button");
  const actionHeight = firstValue(action, "min-height", "px");
  assert.ok(actionHeight >= 44 && actionHeight <= 48, "primary action height");
  assert.ok(
    firstValue(ruleBody(compact, ".peek .peek-state"), "margin-top", "px") <= 4,
    "availability margin",
  );
  assert.ok(
    firstValue(ruleBody(compact, ".peek .peek-copy"), "margin-top", "px") <= 2,
    "copy margin",
  );
  assert.ok(
    firstValue(ruleBody(compact, ".peek .peek-say"), "margin-top", "px") <= 6,
    "scene reply margin",
  );
});

test("compact phone scenes use bounded dimensions instead of pushing the door down", () => {
  const compact = mediaBlock(
    styles,
    "@media (max-width: 860px) and (max-height: 750px)",
  );
  assert.notEqual(compact, "", "a compact phone block exists");

  const bounded: readonly [string, string, string, number][] = [
    [".peek--tic-tac-toe .vanish", "width", "svh", 35],
    [".peek--gambit-deck .gambit__board", "width", "px", 200],
    [".peek--gambit-deck .gambit__card", "width", "svh", 9],
    [".peek--benxer .weigh__row", "height", "px", 28],
    [".peek--triail .judge__answer", "min-height", "px", 112],
    [".peek--qart .paint__code", "width", "svh", 34],
    [".peek--bloxs .stack", "gap", "px", 8],
    [".peek--linkup .meet__talk", "margin-top", "px", 10],
    [".peek--putarenfe .rail__map", "width", "svh", 25],
  ];

  for (const [selector, property, unit, ceiling] of bounded) {
    const value = firstValue(ruleBody(compact, selector), property, unit);
    assert.ok(value > 0, `${selector} sets ${property}`);
    assert.ok(value <= ceiling, `${selector} ${property} stays within ${ceiling}${unit}`);
  }
});

test("compact phone control groups keep predictable rows", () => {
  const compact = mediaBlock(
    styles,
    "@media (max-width: 860px) and (max-height: 750px)",
  );
  assert.notEqual(compact, "", "a compact phone block exists");

  const needs = ruleBody(compact, ".peek--benxer .weigh__needs");
  assert.match(needs, /flex-wrap:\s*nowrap/);
  assert.ok(firstValue(needs, "gap", "px") >= 8, "Benxer need gap");
  assert.ok(
    firstValue(ruleBody(compact, ".peek--benxer .weigh__need"), "padding-inline", "px") <= 4,
    "Benxer need inline padding",
  );

  const cities = ruleBody(compact, ".peek--putarenfe .rail__cities");
  assert.match(cities, /display:\s*grid/);
  assert.match(cities, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.ok(firstValue(cities, "gap", "px") >= 8, "city gap");
});
