import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SRC_DIR = fileURLToPath(new URL("../src", import.meta.url));

const REMOVED_FILES = [
  "src/components/portfolio/TryPacket.tsx",
  "src/components/portfolio/TryShortlistLink.tsx",
  "src/components/portfolio/EvaluationRoomResume.tsx",
  "src/lib/try-packet.ts",
  "src/lib/evaluation-room-store.ts",
];

const REMOVED_PATTERN =
  /TryPacket|TryShortlistLink|EvaluationRoomResume|try-packet|evaluation-room-store/;

const CHROME_FILES = [
  "src/components/portfolio/PortfolioListView.tsx",
  "src/components/studio/StudioChrome.tsx",
];

function fileUrl(path: string): string {
  return fileURLToPath(new URL(`../${path}`, import.meta.url));
}

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

test("the unmounted portfolio tools and their exclusive libs are gone", () => {
  for (const path of REMOVED_FILES) {
    assert.ok(!existsSync(fileUrl(path)), `${path} must not exist`);
  }
});

test("no source file names or imports the removed tools", () => {
  const offenders: string[] = [];
  for (const file of sourceFiles(SRC_DIR)) {
    const source = readFileSync(file, "utf8");
    if (REMOVED_PATTERN.test(source)) {
      offenders.push(relative(SRC_DIR, file));
    }
  }
  assert.deepEqual(offenders, []);
});

test("the list view and studio chrome carry no reference to them", () => {
  for (const path of CHROME_FILES) {
    const source = readFileSync(fileUrl(path), "utf8");
    assert.doesNotMatch(source, REMOVED_PATTERN, path);
    assert.ok(existsSync(fileUrl(path)), `${path} must exist`);
  }
});

test("the live shortlist-to-letter seeding path stays", () => {
  for (const path of [
    "src/lib/try-shortlist.ts",
    "src/lib/try-shortlist-letter.ts",
    "src/lib/try-link.ts",
  ]) {
    assert.ok(existsSync(fileUrl(path)), `${path} must exist`);
  }
  const home = readFileSync(
    fileUrl("src/components/home/PlasticHome.tsx"),
    "utf8",
  );
  assert.match(home, /from "@\/lib\/try-shortlist-letter"/);
  assert.match(home, /composeShortlistLetter/);
  assert.match(home, /shortlistIdsFromContactHash/);
  const room = readFileSync(
    fileUrl("src/components/portfolio/EvaluationRoom.tsx"),
    "utf8",
  );
  assert.match(room, /from "@\/lib\/try-shortlist-letter"/);
  assert.match(room, /shortlistLetterHref/);
});
