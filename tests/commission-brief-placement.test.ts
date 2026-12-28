import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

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

test("PlasticHome no longer imports or calls the brief placement seam", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.doesNotMatch(source, /commission-brief-placement/);
  assert.doesNotMatch(source, /placeCommissionBrief/);
  assert.doesNotMatch(source, /placedBriefText/);
  assert.doesNotMatch(source, /handleUseBrief/);
  assert.doesNotMatch(source, /CommissionBrief/);
});

test("PlasticHome keeps the contact draft editable without the placement seam", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /id="contact-message"/);
  assert.match(source, /name="message"/);
  assert.match(source, /value=\{letter\.message\}/);
  assert.match(source, /onChange=\{\(e\) => onFieldChange\("message", e\.target\.value\)\}/);
  assert.match(source, /updateContactLetter/);
});

test("track-event no longer references commission brief placement outcomes", () => {
  const source = read("src/lib/track-event.ts");
  assert.doesNotMatch(source, /commission_brief_used/);
  assert.doesNotMatch(source, /CommissionBrief/);
});

test("contact letter form still sits in the non-sent branch", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  const sentIndex = source.indexOf('status === "sent"');
  const formIndex = source.indexOf("<form", sentIndex);
  assert.ok(sentIndex >= 0);
  assert.ok(formIndex > sentIndex);
});

test("contact draft store and contact link remain the live letter path", () => {
  const home = read("src/components/home/PlasticHome.tsx");
  assert.match(home, /readContactDraft/);
  assert.match(home, /writeContactDraft/);
  assert.match(home, /clearContactDraft/);
  assert.match(home, /contactDraftMailto/);
});

test("contact letter still carries interest and tried context without brief state", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /ContactTopic/);
  assert.match(source, /interest=/);
  assert.match(source, /triedLine/);
  assert.match(source, /contactLetterDraft/);
});

test("PlasticHome does not render a brief status copy block", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.doesNotMatch(source, /Your brief is in the letter/);
  assert.doesNotMatch(source, /This brief is already in your letter/);
  assert.doesNotMatch(source, /There isn't room for this brief/);
});

test("no source file imports the placement seam", () => {
  const files = [
    "src/components/home/PlasticHome.tsx",
    "src/lib/track-event.ts",
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /commission-brief-placement/);
    assert.doesNotMatch(source, /CommissionBriefPlacement/);
  }
});

test("contact topic choice remains present in the letter form", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /<ContactTopic/);
  assert.match(source, /interest=\{interest\}/);
  assert.match(source, /onInterestChange=\{onInterestChange\}/);
});

test("contact message field remains the editable letter without the brief stack", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /id="contact-message"/);
  assert.match(source, /name="message"/);
  assert.doesNotMatch(source, /commission-brief/);
});

test("contact form still submits through the real send action without a brief composer", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /submitContactForm/);
  assert.match(source, /trackEvent\("contact_form_submit"/);
  assert.doesNotMatch(source, /CommissionBrief/);
  assert.doesNotMatch(source, /composeCommissionBrief/);
});

test("contact success state still clears the draft without the brief stack", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /clearContactDraft\(\)/);
  assert.match(source, /setStatus\("sent"\)/);
  assert.doesNotMatch(source, /placedBriefText/);
});
