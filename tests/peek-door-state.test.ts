import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const shell = read("src/components/peek/PeekPage.tsx");
const styles = read("src/components/peek/peek.css");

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
