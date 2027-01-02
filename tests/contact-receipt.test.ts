import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const plasticHome = read("src/components/home/PlasticHome.tsx");
const serverActions = read("src/lib/server-actions.ts");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

const sentPanel = between(
  plasticHome,
  "function ContactSentPanel",
  "function ContactFields",
);
const submitBlock = between(
  plasticHome,
  "async function handleSubmit",
  "function writeAnother",
);
const writeAnotherBlock = between(
  plasticHome,
  "function writeAnother",
  "useEffect",
);

test("the action hands back the provider's reference and invents nothing", () => {
  assert.ok(
    serverActions.includes("messageId: result.reference"),
    "the action must carry the provider reference into data.messageId",
  );
  assert.equal(
    (serverActions.match(/messageId/g) ?? []).length,
    1,
    "the action must name the id in one place only",
  );
  assert.doesNotMatch(
    serverActions,
    /randomUUID|Math\.random|Date\.now/,
    "the action must never invent an id",
  );
});

test("the v1 contact reads the id out of the action's data", () => {
  assert.match(
    submitBlock,
    /result\.data/,
    "the contact must read result.data",
  );
  assert.match(plasticHome, /messageId/, "the contact must read messageId");
  assert.match(
    submitBlock,
    /setReceipt\((?!""\))/,
    "the contact must store the id the provider returned",
  );
});

test("the id is shown only when the provider returned a non-empty string", () => {
  const reader = between(
    plasticHome,
    "function readMessageId",
    "function ContactSentPanel",
  );
  assert.match(
    reader,
    /"messageId"/,
    "the reader must name the field the action returns",
  );
  assert.match(reader, /"string"/, "the reader must only accept a string");
  assert.match(reader, /trim\(\)/, "the reader must not keep an empty id");
});

test("the id is stored only after the provider acknowledged the message", () => {
  const guard = submitBlock.indexOf("if (!result.success)");
  assert.ok(guard >= 0, "the submit path must check the result");
  const stores = [...submitBlock.matchAll(/setReceipt\(/g)].map((m) => m.index);
  assert.ok(stores.length > 0, "the submit path must store the id");
  assert.ok(
    stores[stores.length - 1] > guard,
    "the id must be stored after the success check",
  );
});

test("a new submission clears the previous receipt before it starts", () => {
  const clear = submitBlock.indexOf('setReceipt("")');
  const send = submitBlock.indexOf("await submitContactForm");
  assert.ok(clear >= 0, "a new submission must clear the previous receipt");
  assert.ok(send >= 0, "the message must be sent through the action");
  assert.ok(
    clear < send,
    "the receipt must be cleared before the new message is sent",
  );
});

test("writing another message clears the receipt", () => {
  assert.ok(
    writeAnotherBlock.includes('setReceipt("")'),
    "Write another must clear the previous receipt",
  );
});

test("the sent panel is given the receipt", () => {
  assert.match(
    plasticHome,
    /<ContactSentPanel[\s\S]*?receipt=\{receipt\}/,
    "the panel must be handed the receipt",
  );
  assert.match(
    sentPanel,
    /receipt:\s*string/,
    "the panel must declare the receipt it takes",
  );
});

test("the sent panel prints the receipt only when the provider returned one", () => {
  assert.match(
    sentPanel,
    /\{receipt\s*(?:\?|&&)/,
    "the receipt must be printed behind a condition",
  );
  assert.match(sentPanel, /\{receipt\}/, "the receipt must be printed");
});

test("the sent panel keeps the canonical 48-hour promise", () => {
  assert.ok(
    sentPanel.includes("within 48 hours"),
    "the sent panel must state the 48-hour promise",
  );
});

test("the sent panel carries no hard-coded sample receipt", () => {
  const withoutKnownNumbers = sentPanel
    .replace(/tabIndex=\{-\d+\}/g, "")
    .replace(/\b48\b/g, "")
    .replace(/<\/?h2\b/g, "");
  assert.doesNotMatch(
    withoutKnownNumbers,
    /\d/,
    "the sent panel must not print a made-up receipt",
  );
});

test("a second submit in the same tick is ignored while one is in flight", () => {
  const contactSlide = between(
    plasticHome,
    "function ContactSlide",
    "async function handleSubmit",
  );
  assert.match(
    contactSlide,
    /useRef\(false\)/,
    "contact form must track in-flight submission with a ref",
  );

  const guard = submitBlock.indexOf("submittingRef.current");
  const clearReceipt = submitBlock.indexOf('setReceipt("")');
  const send = submitBlock.indexOf("await submitContactForm");
  const setTrue = submitBlock.indexOf("submittingRef.current = true");
  const finallyIndex = submitBlock.indexOf("finally");
  const setFalse = submitBlock.indexOf("submittingRef.current = false");

  assert.ok(guard >= 0, "handleSubmit must check the in-flight ref");
  assert.ok(clearReceipt >= 0, "submit clears receipt");
  assert.ok(
    guard < clearReceipt,
    "the in-flight guard must run before clearing state",
  );
  assert.ok(send >= 0, "handleSubmit must call submitContactForm");
  assert.ok(
    guard < send,
    "the in-flight guard must run before submitContactForm",
  );
  assert.ok(
    setTrue > 0 && setTrue < send,
    "ref must be set true before awaiting submitContactForm",
  );
  assert.ok(finallyIndex >= 0, "handleSubmit must reset the ref in finally");
  assert.ok(
    setFalse > finallyIndex,
    "ref must be reset to false in finally",
  );
});
