import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const RETIRED_FILES = [
  "src/components/portfolio/TryPacket.tsx",
  "src/components/portfolio/TryShortlistLink.tsx",
  "src/components/portfolio/EvaluationRoomResume.tsx",
  "src/lib/try-packet.ts",
  "src/lib/evaluation-room-store.ts",
];

const RETIRED_SPECIFIER =
  /["'](?:@\/|\.{1,2}\/)[^"']*\/?(?:try-packet|evaluation-room-store|TryPacket|TryShortlistLink|EvaluationRoomResume)["']/;

const RETIRED_NAME =
  /TryPacket|TryShortlistLink|EvaluationRoomResume|try-packet|evaluation-room-store/;

const LIVE_SEEDING_LIBS = [
  "src/lib/try-shortlist.ts",
  "src/lib/try-shortlist-letter.ts",
  "src/lib/try-link.ts",
];

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

test("the retired portfolio tools and their exclusive libs are gone", () => {
  for (const path of RETIRED_FILES) {
    assert.ok(
      !existsSync(new URL(`../${path}`, import.meta.url)),
      `${path} must stay deleted`,
    );
  }
});

test("no module under src imports the retired tools", () => {
  const srcDir = fileURLToPath(new URL("../src/", import.meta.url));
  const offenders = sourceFiles(srcDir).filter((file) =>
    RETIRED_SPECIFIER.test(readFileSync(file, "utf8")),
  );
  assert.deepEqual(offenders, [], "a live importer of a retired tool remains");
});

test("PortfolioListView and StudioChrome never reference the retired tools", () => {
  for (const path of [
    "src/components/portfolio/PortfolioListView.tsx",
    "src/components/studio/StudioChrome.tsx",
  ]) {
    assert.doesNotMatch(read(path), RETIRED_NAME, `${path} references a retired tool`);
  }
});

test("the live shortlist-to-letter seeding libs still exist", () => {
  for (const path of LIVE_SEEDING_LIBS) {
    assert.ok(
      existsSync(new URL(`../${path}`, import.meta.url)),
      `${path} must exist`,
    );
  }
});
