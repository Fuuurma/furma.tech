import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const ROOM_PATH = "../src/components/portfolio/EvaluationRoom.tsx";
const PAGE_PATH = "../src/app/portfolio/page.tsx";
const ROOM_FILE = fileURLToPath(new URL(ROOM_PATH, import.meta.url));
const PAGE_FILE = fileURLToPath(new URL(PAGE_PATH, import.meta.url));

test("the portfolio page renders the portfolio list without the evaluation room", () => {
  assert.ok(existsSync(ROOM_FILE), "src/components/portfolio/EvaluationRoom.tsx must exist");
  assert.ok(existsSync(PAGE_FILE), "src/app/portfolio/page.tsx must exist");
  const room = read(ROOM_PATH);
  const page = read(PAGE_PATH);
  assert.match(room, /^"use client";/m);
  assert.match(
    page,
    /import\s*\{\s*PortfolioListView\s*\}\s*from\s*["']@\/components\/portfolio\/PortfolioListView["']/,
  );
  assert.match(page, /<PortfolioListView\s*\/>/);
  assert.doesNotMatch(
    page,
    /import\s*\{?\s*EvaluationRoom\s*\}?\s*from\s*["']@\/components\/portfolio\/EvaluationRoom["']/,
  );
  assert.doesNotMatch(page, /<EvaluationRoom\b/);
});

test("the room opens only through decodeEvaluationRoom on the location hash", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(
    room,
    /import\s*\{[^}]*\bdecodeEvaluationRoom\b[^}]*\}\s*from\s*["']@\/lib\/evaluation-room["']/,
  );
  assert.match(room, /window\.location\.hash/);
  assert.match(room, /decodeEvaluationRoom\(/);
  assert.match(room, /hashchange/);
});

test("no or invalid hash renders the honest empty state, never a verdict", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(room, /No shared evaluation in this link yet/);
  assert.match(room, /could not be read/);
  assert.doesNotMatch(room, /evaluation_room_open"[^)]*\)\s*;\s*\}[^}]*No shared evaluation/);
});

test("cards reuse catalogue fields and existing verdict wording, with no invented claims", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(room, /HOME_PROJECTS/);
  assert.match(room, /project\.name/);
  assert.match(room, /project\.status/);
  assert.match(room, /project\.description/);
  assert.match(room, /from\s*["']@\/lib\/renfe-own-times["']/);
  assert.match(room, /OWN_ARRIVAL_FOOTER/);
  assert.match(room, /budgetMinutes/);
  assert.match(room, /minute delay budget/);
  assert.match(room, /from.*to|renfe\.from|room\.renfe\.from/);
  assert.match(room, /pond\.title|room\.pond\.title/);
  assert.match(room, /pond\.day|room\.pond\.day/);
  assert.match(room, /Planned for today/);
  assert.match(room, /Planned for tomorrow/);
  assert.match(room, /Captured:/);
  assert.match(room, /from\s*["']@\/lib\/qart-scan-check["']/);
  assert.match(room, /evaluateScanCheck/);
  assert.match(room, /versionModulesFor/);
  assert.match(room, /qart\.label|room\.qart\.label/);
  assert.match(room, /qart\.version|room\.qart\.version/);
  assert.match(room, /gambitNote/);
  assert.doesNotMatch(room, /€|\bEUR\b|\$\d|guaranteed|will deliver|real-time|live delay|on-time performance of \d/);
  assert.doesNotMatch(room, /localStorage|sessionStorage|fetch\(/);
});

test("unknown product ids never reach a card", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(room, /HOME_PROJECTS\.find\(/);
  assert.match(room, /\.filter\(|\.flatMap\(/);
  assert.match(room, /productIds/);
});

test("copy-link encodes via the codec, cannot overlap, and acknowledges only on completion", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(
    room,
    /import\s*\{[^}]*\bencodeEvaluationRoom\b[^}]*\}\s*from\s*["']@\/lib\/evaluation-room["']/,
  );
  assert.match(room, /encodeEvaluationRoom\(/);
  assert.match(room, /createTryLinkCopyHandoff/);
  assert.match(room, /disabled=\{copyPending/);
  assert.match(room, /outcome\.kind === "copied"/);
  assert.match(room, /Room link copied\./);
  assert.match(room, /Copy failed\./);
  assert.match(room, /aria-live="polite"/);
  const ackAt = room.indexOf('outcome.kind === "copied"');
  const copyTrackAt = room.indexOf('trackEvent("evaluation_room_copy"');
  assert.ok(ackAt >= 0, "copied outcome branch must exist");
  assert.ok(copyTrackAt > ackAt, "copy event must fire only inside the completed-copy branch");
});

test("add-to-letter seeds through the landed shortlist letter carrier", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(
    room,
    /import\s*\{[^}]*\bshortlistLetterHref\b[^}]*\}\s*from\s*["']@\/lib\/try-shortlist-letter["']/,
  );
  assert.match(room, /shortlistLetterHref\(/);
  assert.match(room, /Add this evaluation to my letter/);
});

test("the three room events fire with the product count on the real gestures only", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(room, /trackEvent\("evaluation_room_open",\s*\{\s*products:/);
  assert.match(room, /trackEvent\("evaluation_room_copy",\s*\{\s*products:/);
  assert.match(room, /trackEvent\("evaluation_room_letter_seed",\s*\{\s*products:/);
  assert.equal((room.match(/trackEvent\("evaluation_room_/g) ?? []).length, 3);
});

test("controls are keyboard-operable with visible focus and roomy targets", () => {
  assert.ok(existsSync(ROOM_FILE));
  const room = read(ROOM_PATH);
  assert.match(room, /focus-visible:outline-2/);
  assert.match(room, /focus-visible:outline-foreground/);
  assert.match(room, /min-h-\[44px\]/);
  assert.match(room, /<button/);
  assert.match(room, /<a\s/);
});
