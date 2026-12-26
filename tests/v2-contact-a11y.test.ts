import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  V2_CONTACT_FIELD_IDS,
  V2_CONTACT_FIELD_ORDER,
  describedByFor,
  firstInvalidV2Field,
} from "../src/lib/v2-contact-a11y.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const v2Contact = read("src/components/v2/V2Contact.tsx");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

test("the field order and id map pin the three contact controls", () => {
  assert.deepEqual([...V2_CONTACT_FIELD_ORDER], ["name", "email", "message"]);
  assert.deepEqual(V2_CONTACT_FIELD_IDS, {
    name: { input: "v2-name", error: "v2-name-error" },
    email: { input: "v2-email", error: "v2-email-error" },
    message: { input: "v2-message", error: "v2-message-error" },
  });
});

test("firstInvalidV2Field returns the earliest errored field in form order", () => {
  assert.equal(firstInvalidV2Field({ message: "m", name: "n" }), "name");
  assert.equal(firstInvalidV2Field({ message: "m", email: "e" }), "email");
  assert.equal(firstInvalidV2Field({ email: "e", name: "n" }), "name");
  assert.equal(firstInvalidV2Field({ message: "m" }), "message");
});

test("firstInvalidV2Field is null when the form is valid or errors are unrelated", () => {
  assert.equal(firstInvalidV2Field(undefined), null);
  assert.equal(firstInvalidV2Field({}), null);
  assert.equal(firstInvalidV2Field({ interest: "General" }), null);
});

test("describedByFor names only the errored field's error id", () => {
  const errors = { email: "Enter a valid email address" };
  assert.equal(describedByFor("email", errors), "v2-email-error");
  assert.equal(describedByFor("name", errors), undefined);
  assert.equal(describedByFor("message", errors), undefined);
  assert.equal(describedByFor("name", undefined), undefined);
  assert.equal(describedByFor("name", {}), undefined);
});

test("every field marks itself invalid and points at its error message", () => {
  for (const field of V2_CONTACT_FIELD_ORDER) {
    const block = between(
      v2Contact,
      `id="v2-${field}"`,
      field === "message" ? "{state.error ? (" : `id="v2-${nextField(field)}"`,
    );
    assert.match(
      block,
      /aria-invalid=\{state\.fieldErrors\?\.\w+ \? true : undefined\}/,
      `${field} must expose aria-invalid when the server rejects it`,
    );
    assert.match(
      block,
      new RegExp(
        `aria-describedby=\\{describedByFor\\(\\s*"${field}"`,
      ),
      `${field} must describe itself by its error id`,
    );
    assert.match(
      block,
      new RegExp(`V2_CONTACT_FIELD_IDS\\.${field}\\.error`),
      `${field} error must carry the matching id`,
    );
    assert.match(
      block,
      /role="alert"/,
      `${field} error must announce assertively`,
    );
  }
});

function nextField(field: (typeof V2_CONTACT_FIELD_ORDER)[number]) {
  const index = V2_CONTACT_FIELD_ORDER.indexOf(field);
  return V2_CONTACT_FIELD_ORDER[index + 1];
}

test("the email input hints mobile keyboards with inputMode", () => {
  const emailBlock = between(v2Contact, 'id="v2-email"', 'id="v2-message"');
  assert.match(emailBlock, /type="email"/);
  assert.match(emailBlock, /inputMode="email"/);
});

test("a successful submit focuses the success panel after render", () => {
  const successPanel = between(v2Contact, "state.success ? (", ") : (");
  assert.match(successPanel, /ref=\{successRef\}/);
  assert.match(successPanel, /tabIndex=\{-1\}/);
});

test("a failed submit focuses the first invalid field, else the alert", () => {
  const focusEffect = between(v2Contact, "useEffect(() => {", "}, [state])");
  const successAt = focusEffect.indexOf("successRef.current?.focus()");
  const fieldAt = focusEffect.indexOf("firstInvalidV2Field(state.fieldErrors)");
  const inputAt = focusEffect.indexOf("V2_CONTACT_FIELD_IDS[invalidField].input");
  const alertAt = focusEffect.indexOf("errorAlertRef.current?.focus()");
  assert.ok(successAt >= 0, "success must focus the panel");
  assert.ok(fieldAt > successAt, "field errors are checked after success");
  assert.ok(inputAt > fieldAt, "the invalid field input receives focus");
  assert.ok(alertAt > inputAt, "a bare failure focuses the alert last");
});

test("the failure alert is focusable and announced", () => {
  const alert = between(v2Contact, "{state.error ? (", 'role="group"');
  assert.match(alert, /ref=\{errorAlertRef\}/);
  assert.match(alert, /role="alert"/);
  assert.match(alert, /tabIndex=\{-1\}/);
});

test("focus moves only inside the post-render state effect", () => {
  const all = v2Contact.match(/\.focus\(/g) ?? [];
  const focusEffect = between(v2Contact, "useEffect(() => {", "}, [state])");
  const inside = focusEffect.match(/\.focus\(/g) ?? [];
  assert.ok(all.length > 0, "the component must move focus somewhere");
  assert.equal(
    all.length,
    inside.length,
    "no handler or action may call focus outside the post-render effect",
  );
});
