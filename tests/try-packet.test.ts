import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const REMOVED_FILES = [
  "src/components/portfolio/TryPacket.tsx",
  "src/components/portfolio/TryShortlistLink.tsx",
  "src/components/portfolio/EvaluationRoomResume.tsx",
  "src/lib/try-packet.ts",
  "src/lib/evaluation-room-store.ts",
] as const;

const REMOVED_MODULES = [
  "@/components/portfolio/TryPacket",
  "@/components/portfolio/TryShortlistLink",
  "@/components/portfolio/EvaluationRoomResume",
  "@/lib/try-packet",
  "@/lib/evaluation-room-store",
] as const;

const REMOVED_COMPONENTS = [
  "TryPacket",
  "TryShortlistLink",
  "EvaluationRoomResume",
] as const;

const SURFACES = [
  "src/components/portfolio/PortfolioListView.tsx",
  "src/components/studio/StudioChrome.tsx",
] as const;

function repoFile(path: string): URL {
  return new URL(`../${path}`, import.meta.url);
}

function read(path: string): string {
  return readFileSync(repoFile(path), "utf8");
}

test("the unmounted portfolio-only tools and their exclusive libs are deleted", () => {
  assert.deepEqual(
    REMOVED_FILES.filter((path) => existsSync(repoFile(path))),
    [],
  );
});

test("the portfolio list and studio chrome do not import or mount them", () => {
  for (const surface of SURFACES) {
    const source = read(surface);
    for (const modulePath of REMOVED_MODULES) {
      assert.ok(
        !source.includes(modulePath),
        `${surface} must not import ${modulePath}`,
      );
    }
    for (const component of REMOVED_COMPONENTS) {
      assert.doesNotMatch(
        source,
        new RegExp(`<${component}\\b`),
        `${surface} must not mount ${component}`,
      );
    }
  }
});

test("the live shortlist-letter seeding path remains", () => {
  assert.equal(
    existsSync(repoFile("src/lib/try-shortlist-letter.ts")),
    true,
    "src/lib/try-shortlist-letter.ts is the live seeding path",
  );
});
