import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  WEEK_DAY_COUNT,
  buildWeekPlanIcs,
  groupItemsByDay,
  moveWeekPlanItem,
  parseNoteLines,
  removeWeekPlanItem,
  type WeekPlanItem,
} from "../src/lib/pond-week-plan.ts";

const REFERENCE = new Date(2026, 11, 18, 9, 30, 15);

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

test("parses trimmed non-empty lines into ordered items with sequential ids", () => {
  const items = parseNoteLines("  First line  \n\nSecond line\t\n   \nThird line\r\n");
  assert.equal(items.length, 3);
  assert.deepEqual(
    items.map((item) => item.id),
    ["line-1", "line-2", "line-3"],
  );
  assert.deepEqual(
    items.map((item) => item.text),
    ["First line", "Second line", "Third line"],
  );
});

test("empty and blank input yields no items", () => {
  assert.deepEqual(parseNoteLines(""), []);
  assert.deepEqual(parseNoteLines("   \n\t\n  \n"), []);
  assert.deepEqual(parseNoteLines("\n\n\n"), []);
});

test("assigns initial day offsets across the week and wraps past day six", () => {
  const nine = Array.from({ length: 9 }, (_, index) => `note ${index + 1}`).join("\n");
  const all = parseNoteLines(nine, 9);
  assert.deepEqual(
    all.map((item) => item.dayOffset),
    [0, 1, 2, 3, 4, 5, 6, 0, 1],
  );
  const week = parseNoteLines(nine);
  assert.equal(week.length, WEEK_DAY_COUNT);
  assert.deepEqual(
    week.map((item) => item.dayOffset),
    [0, 1, 2, 3, 4, 5, 6],
  );
});

test("caps the parsed list at maxItems and collapses inner whitespace", () => {
  const lines = Array.from({ length: 10 }, (_, index) => `note ${index + 1}`).join("\n");
  assert.equal(parseNoteLines(lines).length, WEEK_DAY_COUNT);
  assert.equal(parseNoteLines(lines, 3).length, 3);
  assert.equal(parseNoteLines(lines, 0).length, 0);
  assert.equal(parseNoteLines(lines, -4).length, 0);
  const [collapsed] = parseNoteLines("alpha   beta\t\tgamma");
  assert.equal(collapsed.text, "alpha beta gamma");
});

test("caps a single overlong line instead of emitting an unbounded event", () => {
  const [item] = parseNoteLines(`  ${"x".repeat(900)}  `);
  assert.ok(item.text.length <= 500);
  assert.equal(item.text, "x".repeat(500));
});

test("moveWeekPlanItem reassigns the day without mutating the input", () => {
  const items = parseNoteLines("alpha\nbeta\ngamma");
  const moved = moveWeekPlanItem(items, "line-2", 5);
  assert.equal(moved[1].dayOffset, 5);
  assert.equal(moved[1].text, "beta");
  assert.equal(items[1].dayOffset, 1);
  assert.deepEqual(
    moved.map((item) => item.id),
    ["line-1", "line-2", "line-3"],
  );
});

test("moveWeekPlanItem wraps out-of-range offsets and ignores unknown ids", () => {
  const items = parseNoteLines("alpha\nbeta");
  assert.equal(moveWeekPlanItem(items, "line-1", 8)[0].dayOffset, 1);
  assert.equal(moveWeekPlanItem(items, "line-1", -1)[0].dayOffset, 6);
  assert.equal(moveWeekPlanItem(items, "missing", 3).length, 2);
  assert.equal(moveWeekPlanItem(items, "missing", 3)[0].dayOffset, 0);
});

test("removeWeekPlanItem drops the matching id and keeps order", () => {
  const items = parseNoteLines("alpha\nbeta\ngamma");
  const next = removeWeekPlanItem(items, "line-2");
  assert.deepEqual(
    next.map((item) => item.id),
    ["line-1", "line-3"],
  );
  assert.equal(removeWeekPlanItem(items, "missing").length, 3);
  assert.equal(removeWeekPlanItem(items, "line-1").length, 2);
});

test("groupItemsByDay returns one ordered bucket per week day", () => {
  const items = parseNoteLines(
    "a\nb\nc\nd\ne\nf\ng\nh\ni",
    9,
  );
  const days = groupItemsByDay(items);
  assert.equal(days.length, WEEK_DAY_COUNT);
  assert.deepEqual(
    days.map((day) => day.length),
    [2, 2, 1, 1, 1, 1, 1],
  );
  assert.deepEqual(
    days[0].map((item) => item.text),
    ["a", "h"],
  );
  assert.deepEqual(
    days[1].map((item) => item.text),
    ["b", "i"],
  );
  assert.deepEqual(groupItemsByDay([]).map((day) => day.length), [0, 0, 0, 0, 0, 0, 0]);
});

test("buildWeekPlanIcs emits a CRLF VCALENDAR with the Pond week plan PRODID", () => {
  const items = parseNoteLines("Read the paper\nDraft the notes", 2);
  const ics = buildWeekPlanIcs(items, REFERENCE);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.match(ics, /\r\nVERSION:2\.0\r\n/);
  assert.match(ics, /\r\nPRODID:-\/\/Furma\.tech\/\/Pond week plan\/\/EN\r\n/);
  const bare = ics.replace(/\r\n/g, "");
  assert.ok(!bare.includes("\n"), "payload must not contain a bare LF");
  assert.ok(!bare.includes("\r"), "payload must not contain a bare CR");
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
  assert.equal(ics.match(/END:VEVENT/g)?.length, 2);
});

test("buildWeekPlanIcs escapes backslashes, semicolons, commas and newlines", () => {
  const items: WeekPlanItem[] = [
    {
      id: "escape-1",
      text: "back\\slash; semi, comma: and\nnewline",
      dayOffset: 0,
    },
  ];
  const ics = buildWeekPlanIcs(items, REFERENCE);
  assert.match(
    ics,
    /SUMMARY:back\\\\slash\\; semi\\, comma: and\\nnewline/,
  );
  const summaryLine = ics
    .split("\r\n")
    .find((line) => line.startsWith("SUMMARY:"));
  assert.ok(summaryLine !== undefined);
  assert.ok(!summaryLine.includes("\n"));
  assert.match(ics, /DESCRIPTION:Pond week plan day 1 of 7/);
});

test("buildWeekPlanIcs offsets all-day DTSTART by dayOffset across month end", () => {
  const items = parseNoteLines("a\nb\nc\nd\ne\nf\ng", 7);
  const ics = buildWeekPlanIcs(items, new Date(2026, 0, 30, 12, 0));
  const starts = [...ics.matchAll(/DTSTART;VALUE=DATE:(\d{8})/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(starts, [
    "20260130",
    "20260131",
    "20260201",
    "20260202",
    "20260203",
    "20260204",
    "20260205",
  ]);
});

test("buildWeekPlanIcs writes a UTC DTSTAMP and stable unique UIDs", () => {
  const items = parseNoteLines("alpha\nbeta\ngamma", 3);
  const first = buildWeekPlanIcs(items, REFERENCE);
  const second = buildWeekPlanIcs(items, REFERENCE);
  assert.equal(first, second);
  const expected = REFERENCE.toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  assert.ok(first.includes(`DTSTAMP:${expected}`));
  const uids = [...first.matchAll(/UID:(\S+)/g)].map((match) => match[1]);
  assert.equal(uids.length, 3);
  assert.equal(new Set(uids).size, uids.length);
  assert.match(uids[0], /^pond-week-line-1@furma\.tech$/);
});

test("buildWeekPlanIcs returns a valid empty calendar when there are no items", () => {
  const ics = buildWeekPlanIcs([], REFERENCE);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.match(ics, /\r\nVERSION:2\.0\r\n/);
  assert.match(ics, /\r\nPRODID:-\/\/Furma\.tech\/\/Pond week plan\/\/EN\r\n/);
  assert.equal(ics.includes("BEGIN:VEVENT"), false);
});

test("the week-plan library stays self-contained so node --test loads it", () => {
  const lib = read("../src/lib/pond-week-plan.ts");
  assert.doesNotMatch(lib, /from\s+["']@\//);
  assert.doesNotMatch(lib, /import\s*\(/);
  assert.doesNotMatch(lib, /require\s*\(/);
});

test("the case page mounts the week-plan panel inside the example section", () => {
  const page = read("../src/app/portfolio/pond/page.tsx");
  assert.match(
    page,
    /import \{ PondWeekPlan \} from "@\/components\/portfolio\/PondWeekPlan";/,
  );
  const exampleAt = page.indexOf('<ProjectSection id="example"');
  const weekAt = page.indexOf("<PondWeekPlan />");
  const continuationAt = page.indexOf("<PortfolioExampleContinuation");
  assert.ok(exampleAt !== -1 && weekAt !== -1 && continuationAt !== -1);
  assert.ok(exampleAt < weekAt && weekAt < continuationAt);
});

test("the week-plan panel wires parse, move, remove and download without persisting", () => {
  const component = read("../src/components/portfolio/PondWeekPlan.tsx");
  assert.match(component, /^"use client";/m);
  assert.match(component, /from "@\/lib\/pond-week-plan"/);
  assert.match(component, /parseNoteLines\(/);
  assert.match(component, /moveWeekPlanItem\(/);
  assert.match(component, /removeWeekPlanItem\(/);
  assert.match(component, /groupItemsByDay\(/);
  assert.match(component, /buildWeekPlanIcs\(items, new Date\(\)\)/);
  assert.match(component, /createObjectURL/);
  assert.match(component, /revokeObjectURL/);
  assert.match(component, /Load lines/);
  assert.match(component, /Download \.ics/);
  assert.match(component, /illustrative/);
  assert.match(component, /disabled=\{items\.length === 0\}/);
  assert.doesNotMatch(component, /trackEvent/);
  assert.doesNotMatch(component, /localStorage|sessionStorage|document\.cookie/);
  assert.doesNotMatch(component, /console\.log/);
  assert.doesNotMatch(component, /fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(component, /style=\{\{/);
  assert.doesNotMatch(component, /#[0-9a-fA-F]{3}\b/);
});
