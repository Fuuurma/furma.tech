import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../src/components/home/PortfolioNavDropdown.tsx", import.meta.url),
  "utf8",
);

const css = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);

function tagAround(needle: string): string {
  const at = source.indexOf(needle);
  assert.notEqual(at, -1, `the component must still contain ${needle}`);
  const start = source.lastIndexOf("<", at);
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (ch === ">" && depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`no JSX tag closes around ${needle}`);
}

function attributeValue(tag: string, name: string): string | null {
  const quoted = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  if (quoted) return quoted[1];
  const braced = new RegExp(`\\s${name}=\\{([^}]*)\\}`).exec(tag);
  return braced ? braced[1].trim() : null;
}

function resolveId(expression: string): string | null {
  const quoted = /"([^"]+)"/.exec(expression);
  if (quoted) return quoted[1];
  const identifiers = [...expression.matchAll(/([A-Za-z_][A-Za-z0-9_]*)/g)].map(
    (match) => match[1],
  );
  for (const name of identifiers) {
    const declared = new RegExp(`const ${name} = "([^"]*)"`).exec(source);
    if (declared) return declared[1];
  }
  return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(expression) ? expression : null;
}

const trigger = tagAround("ref={triggerRef}");
const panel = tagAround('role="menu"');

test("the closed trigger names no controls target that is absent from the page", () => {
  const controls = attributeValue(trigger, "aria-controls");
  assert.ok(controls, "the trigger must declare a controls relationship");
  const panelMountedOnlyWhileOpen = /\{open\s*&&\s*\(/.test(source);
  const namesTargetOnlyWhileOpen = /\bopen\b/.test(controls);
  if (panelMountedOnlyWhileOpen) {
    assert.ok(
      namesTargetOnlyWhileOpen,
      `the panel is rendered only while the menu is open, so the trigger must name it only while open — it names "${controls}" unconditionally`,
    );
  } else {
    assert.ok(
      !namesTargetOnlyWhileOpen,
      "the panel is always on the page, so the trigger must name it unconditionally",
    );
  }
});

test("the open trigger and the panel keep a matching relationship", () => {
  const controls = attributeValue(trigger, "aria-controls");
  const panelId = attributeValue(panel, "id");
  assert.ok(controls, "the trigger must declare a controls relationship");
  assert.ok(panelId, "the panel must carry an id");
  assert.equal(
    resolveId(controls),
    resolveId(panelId),
    "the trigger's controls target must be the panel's id",
  );
  assert.match(panel, /role="menu"/, "the panel must carry the menu role");
  assert.match(
    panel,
    /aria-label="Portfolio projects"/,
    "the panel must name itself for assistive technology",
  );
});

test("the trigger still reports its open state and its popup type", () => {
  assert.match(
    trigger,
    /aria-expanded=\{open\}/,
    "aria-expanded must follow the open state",
  );
  assert.match(
    trigger,
    /aria-haspopup="menu"/,
    "aria-haspopup must name the menu popup",
  );
});

test("ArrowDown opens the menu and moves focus to its first item", () => {
  assert.match(trigger, /"ArrowDown"/, "the trigger must listen for ArrowDown");
  assert.match(trigger, /handleOpen\(\)/, "ArrowDown must open the menu");
  assert.match(
    trigger,
    /focusMenuItem\(0\)/,
    "ArrowDown must focus the first menu item",
  );
  assert.match(
    trigger,
    /e\.preventDefault\(\)/,
    "ArrowDown must not scroll the page",
  );
});

test("Escape closes the menu and returns focus to the trigger", () => {
  assert.match(source, /"Escape"/, "the menu must listen for Escape");
  assert.match(source, /closeMenuEvent\(\)/, "Escape must close the menu");
  assert.match(
    source,
    /triggerRef\.current\?\.focus\(\)/,
    "Escape must return focus to the trigger",
  );
});

test("the menu keeps the catalogue links, both columns and the direct index route", () => {
  assert.match(source, /role="menuitem"/, "the menu items must be menu items");
  assert.match(
    source,
    /href=\{project\.href\}/,
    "each project must link to its own page",
  );
  assert.match(source, /firstColumn\.map\(/, "the first column must render");
  assert.match(source, /secondColumn\.map\(/, "the second column must render");
  assert.match(
    source,
    /href="\/#projects"/,
    "the trigger must keep the direct route to the index",
  );
});

test("a touch screen opens the menu on the first tap and follows the link on the second", () => {
  assert.match(
    trigger,
    /matchMedia\("\(hover: none\)"\)/,
    "the trigger must branch on a touch screen",
  );
  assert.match(
    trigger,
    /if \(!open\)[\s\S]{0,160}e\.preventDefault\(\);[\s\S]{0,160}handleOpen\(\);/,
    "the first tap must open the menu instead of following the link",
  );
  assert.match(
    trigger,
    /else \{[\s\S]{0,80}closeMenu\(\);/,
    "the second tap must close the menu and let the link follow",
  );
});

test("Escape's return to the trigger does not reopen the menu", () => {
  assert.match(
    source,
    /const refocusGuard = useRef\(false\);/,
    "the component must carry a refocus guard ref",
  );

  const openBody = source.slice(
    source.indexOf("const handleOpen"),
    source.indexOf("const handlePanelKeyDown"),
  );
  assert.match(
    openBody,
    /if \(refocusGuard\.current\) return;/,
    "handleOpen must return early while the refocus guard is set",
  );
  const guardAt = openBody.indexOf("refocusGuard.current");
  const setOpenAt = openBody.indexOf("setOpen(true)");
  assert.ok(
    guardAt !== -1 && setOpenAt !== -1 && guardAt < setOpenAt,
    "the refocus guard must run before the menu opens",
  );

  const focusAt = source.indexOf("triggerRef.current?.focus()");
  assert.notEqual(focusAt, -1, "Escape must return focus to the trigger");
  const beforeFocus = source.slice(0, focusAt);
  const closeAt = beforeFocus.lastIndexOf("closeMenuEvent();");
  const raiseAt = beforeFocus.lastIndexOf("refocusGuard.current = true;");
  assert.ok(
    closeAt !== -1 && raiseAt > closeAt,
    "the Escape handler must raise the refocus guard between closing and refocusing",
  );
  assert.match(
    source.slice(focusAt),
    /^triggerRef\.current\?\.focus\(\);\s*\n\s*refocusGuard\.current = false;/,
    "the Escape handler must lower the refocus guard on the line after focus()",
  );
});

test("hover and focus still open the menu and leaving still closes it", () => {
  assert.match(source, /onMouseEnter=\{handleOpen\}/, "hover must open the menu");
  assert.match(source, /onFocus=\{handleOpen\}/, "focus must open the menu");
  assert.match(
    source,
    /onMouseLeave=\{scheduleClose\}/,
    "leaving must schedule the close",
  );
});

test("the menu cells carry no decorative index numeral", () => {
  assert.ok(
    !source.includes("studio-portfolio-panel__index"),
    "the zero-padded index column must be gone from the menu cells",
  );
  assert.ok(
    !source.includes("padStart"),
    "no padded catalogue number may be rendered in the menu",
  );
});

test("the status label is set in the body face in sentence case", () => {
  const body = /^\.studio-portfolio-panel__meta\s*\{([^}]*)\}/m.exec(css)?.[1];
  assert.ok(body, "the panel meta rule must exist");
  assert.match(
    body,
    /font-family:\s*var\(--font-sans\)/,
    "the status label must use the body face",
  );
  assert.doesNotMatch(
    body,
    /text-transform:\s*uppercase/,
    "the status label must stay sentence case",
  );
});

test("no stylesheet rule still styles the removed index column", () => {
  assert.ok(
    !css.includes("studio-portfolio-panel__index"),
    "the index column's styles must leave globals.css with the markup",
  );
});
