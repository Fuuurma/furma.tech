import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BYTE_MODE_EC_M_CAPACITY,
  deriveOwnTextVersion,
  minimumVersionForBytes,
  utf8ByteLength,
  versionModulesFor,
} from "../src/lib/qart-own-text.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

function versionOf(text: string): number | "empty" | "too-long" {
  const derived = deriveOwnTextVersion(text);
  return derived.kind === "version" ? derived.version : derived.kind;
}

test("the pinned byte-mode EC-M capacity table covers versions 1 through 10", () => {
  assert.deepEqual(
    [...BYTE_MODE_EC_M_CAPACITY],
    [14, 26, 42, 62, 84, 106, 122, 152, 180, 213],
  );
  assert.equal(BYTE_MODE_EC_M_CAPACITY.length, 10);
});

test("each capacity boundary picks its version and one byte more moves up", () => {
  for (const [index, capacity] of BYTE_MODE_EC_M_CAPACITY.entries()) {
    assert.deepEqual(
      minimumVersionForBytes(capacity),
      { kind: "version", version: index + 1 },
      `${capacity} bytes must fit version ${index + 1}`,
    );
    if (index < BYTE_MODE_EC_M_CAPACITY.length - 1) {
      assert.deepEqual(
        minimumVersionForBytes(capacity + 1),
        { kind: "version", version: index + 2 },
        `${capacity + 1} bytes must move up to version ${index + 2}`,
      );
    }
  }
  assert.deepEqual(minimumVersionForBytes(1), { kind: "version", version: 1 });
  assert.deepEqual(minimumVersionForBytes(214), { kind: "too-long" });
  assert.deepEqual(minimumVersionForBytes(1000), { kind: "too-long" });
});

test("the exact boundary texts derive 1, 2, 10, then too long", () => {
  assert.equal(versionOf("x".repeat(14)), 1);
  assert.equal(versionOf("x".repeat(15)), 2);
  assert.equal(versionOf("x".repeat(213)), 10);
  assert.equal(versionOf("x".repeat(214)), "too-long");
});

test("capacity is measured in UTF-8 bytes, so multibyte text can push the version up", () => {
  const seven = "õ".repeat(7);
  assert.equal(seven.length, 7);
  assert.equal(utf8ByteLength(seven), 14);
  assert.equal(versionOf(seven), 1);

  const eight = "õ".repeat(8);
  assert.equal(eight.length, 8);
  assert.equal(utf8ByteLength(eight), 16);
  assert.equal(versionOf("x".repeat(8)), 1);
  assert.equal(versionOf(eight), 2);

  assert.equal(utf8ByteLength("QArt"), 4);
  assert.equal(utf8ByteLength("🙂"), 4);
  assert.equal(utf8ByteLength(""), 0);
});

test("a version result carries the pinned capacity and module count", () => {
  assert.deepEqual(deriveOwnTextVersion("x".repeat(14)), {
    kind: "version",
    version: 1,
    versionModules: 21,
    bytes: 14,
    capacity: 14,
  });
  assert.deepEqual(deriveOwnTextVersion("x".repeat(213)), {
    kind: "version",
    version: 10,
    versionModules: 57,
    bytes: 213,
    capacity: 213,
  });
  assert.deepEqual(deriveOwnTextVersion("x".repeat(214)), {
    kind: "too-long",
    bytes: 214,
    maxBytes: 213,
  });
});

test("version modules follow 17 + 4 x version and reach the manual check's list", () => {
  assert.equal(versionModulesFor(1), 21);
  assert.equal(versionModulesFor(5), 37);
  assert.equal(versionModulesFor(10), 57);
});

test("empty and whitespace-only text is its own result, never version 1", () => {
  assert.deepEqual(deriveOwnTextVersion(""), { kind: "empty" });
  assert.deepEqual(deriveOwnTextVersion("   "), { kind: "empty" });
  assert.deepEqual(deriveOwnTextVersion("\n\t "), { kind: "empty" });
});

test("the component fires the BYO event through the shared scan-check path", () => {
  const component = read("../src/components/portfolio/QArtOwnText.tsx");
  assert.ok(
    component.includes(
      'trackEvent("byo_qart_text_checked", { product: "qart", version })',
    ),
  );
  assert.match(component, /from "@\/lib\/qart-own-text"/);
  assert.match(component, /evaluateScanCheck\(/);
  assert.match(component, /from "@\/lib\/qart-scan-check"/);
  assert.doesNotMatch(component, /localStorage|sessionStorage/);
  assert.doesNotMatch(component, /fetch\(|XMLHttpRequest|sendBeacon/);
});

test("the QArt page mounts the own-text check beside the manual check", () => {
  const page = read("../src/app/portfolio/qart/page.tsx");
  assert.match(
    page,
    /import \{ QArtOwnText \} from "@\/components\/portfolio\/QArtOwnText";/,
  );
  const manualAt = page.indexOf("<QArtScanCheck />");
  const ownAt = page.indexOf("<QArtOwnText />");
  assert.ok(manualAt !== -1 && ownAt !== -1);
  assert.ok(manualAt < ownAt);
});
