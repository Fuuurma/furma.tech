import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

test("CommissionBrief component is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(
        new URL("../src/components/home/CommissionBrief.tsx", import.meta.url),
      ),
    ),
    false,
  );
});

test("commission-brief lib is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(new URL("../src/lib/commission-brief.ts", import.meta.url)),
    ),
    false,
  );
});

test("CommissionExcerpts component is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(
        new URL("../src/components/home/CommissionExcerpts.tsx", import.meta.url),
      ),
    ),
    false,
  );
});

test("commission-excerpts lib is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(new URL("../src/lib/commission-excerpts.ts", import.meta.url)),
    ),
    false,
  );
});

test("PlasticHome mounts no CommissionBrief", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.doesNotMatch(source, /CommissionBrief/);
  assert.doesNotMatch(source, /handleUseBrief|placedBriefText/);
});

test("PlasticHome contact letter is still editable without the brief stack", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /<textarea/);
  assert.match(source, /id="contact-message"/);
  assert.match(source, /name="message"/);
  assert.match(source, /value=\{letter\.message\}/);
  assert.match(source, /onChange=\{\(e\) => onFieldChange\("message", e\.target\.value\)\}/);
});

test("track-event catalogue no longer declares commission_brief_used", () => {
  const source = read("src/lib/track-event.ts");
  assert.doesNotMatch(source, /commission_brief_used/);
});

test("contact letter state stays local to draft storage and hash parsing", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /readContactDraft/);
  assert.match(source, /parseContactLocation/);
  assert.doesNotMatch(source, /CommissionBrief/);
});

test("no source file imports the deleted brief modules", () => {
  const files = [
    "src/components/home/PlasticHome.tsx",
    "src/lib/track-event.ts",
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /commission-brief/);
    assert.doesNotMatch(source, /commission-excerpts/);
    assert.doesNotMatch(source, /CommissionBrief/);
    assert.doesNotMatch(source, /CommissionExcerpts/);
  }
});

test("contact form still renders in the non-sent branch without a brief composer", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.doesNotMatch(source, /<CommissionBrief/);
  assert.doesNotMatch(source, /<CommissionExcerpts/);
  const sentIndex = source.indexOf('status === "sent"');
  const formIndex = source.indexOf("<form", sentIndex);
  const fieldsIndex = source.indexOf("<ContactFields", formIndex);
  const messageIndex = source.indexOf('id="contact-message"');
  assert.ok(sentIndex >= 0 && formIndex > sentIndex);
  assert.ok(fieldsIndex > formIndex);
  assert.ok(messageIndex >= 0);
});
