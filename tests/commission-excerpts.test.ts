import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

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

test("commission-brief-placement lib is deleted", () => {
  assert.equal(
    existsSync(
      fileURLToPath(
        new URL("../src/lib/commission-brief-placement.ts", import.meta.url),
      ),
    ),
    false,
  );
});

test("PlasticHome mounts no CommissionExcerpts", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.doesNotMatch(source, /CommissionExcerpts/);
  assert.doesNotMatch(source, /commission-excerpts/);
});

test("PlasticHome mounts no CommissionBrief", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.doesNotMatch(source, /CommissionBrief/);
  assert.doesNotMatch(source, /commission-brief/);
});

test("contact letter remains editable without excerpt picking", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /<textarea/);
  assert.match(source, /id="contact-message"/);
  assert.match(source, /name="message"/);
  assert.match(source, /onChange=\{\(e\) => onFieldChange\("message", e\.target\.value\)\}/);
});

test("contact letter still has its draft store wiring", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /readContactDraft/);
  assert.match(source, /writeContactDraft/);
  assert.match(source, /clearContactDraft/);
});

test("contact letter still has topic choice and interest handling", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /ContactTopic/);
  assert.match(source, /interest=/);
  assert.match(source, /contactInterest/);
});

test("no source file imports commission-excerpts", () => {
  const files = [
    "src/components/home/PlasticHome.tsx",
    "src/lib/track-event.ts",
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /commission-excerpts/);
    assert.doesNotMatch(source, /CommissionExcerpts/);
  }
});

test("no source file imports commission-brief", () => {
  const files = [
    "src/components/home/PlasticHome.tsx",
    "src/lib/track-event.ts",
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /commission-brief/);
    assert.doesNotMatch(source, /CommissionBrief/);
  }
});

test("track-event catalogue no longer declares commission_brief_used", () => {
  const source = read("src/lib/track-event.ts");
  assert.doesNotMatch(source, /commission_brief_used/);
});

test("contact form still renders the message field in the non-sent branch", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  const sentIndex = source.indexOf('status === "sent"');
  const formIndex = source.indexOf("<form", sentIndex);
  const fieldsIndex = source.indexOf("<ContactFields", formIndex);
  const messageIndex = source.indexOf('id="contact-message"');
  assert.ok(sentIndex >= 0);
  assert.ok(formIndex > sentIndex);
  assert.ok(fieldsIndex > formIndex);
  assert.ok(messageIndex >= 0);
});

test("contact message field remains a plain editable letter without the brief stack", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /id="contact-message"/);
  assert.match(source, /name="message"/);
  assert.match(source, /value=\{letter\.message\}/);
  assert.doesNotMatch(source, /placeCommissionBrief/);
  assert.doesNotMatch(source, /use this in my letter/i);
});
