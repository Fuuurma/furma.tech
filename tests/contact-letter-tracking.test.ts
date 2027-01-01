import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const home = read("src/components/home/PlasticHome.tsx");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

function payloadKeys(payload: string): string[] {
  const keys = [...payload.matchAll(/(\w+):/g)].map((match) => match[1] ?? "");
  for (const entry of payload.split(",")) {
    const shorthand = entry.replace(/[{}]/g, "").trim().match(/^(\w+)$/);
    if (shorthand) keys.push(shorthand[1] ?? "");
  }
  return keys.sort();
}

function eventCalls(source: string): string[] {
  const calls: string[] = [];
  const pattern = /trackEvent\(/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const end = source.indexOf(");", match.index);
    assert.ok(end > match.index, "every trackEvent call must close");
    calls.push(source.slice(match.index, end + 2));
  }
  return calls;
}

const seedBlock = between(home, "const applyContactLink", "applyContactLink();");
const submitBlock = between(
  home,
  "async function handleSubmit",
  "function writeAnother",
);
const seedEvent = between(
  seedBlock,
  'trackEvent("contact_letter_seeded"',
  "});",
);
const submitEvent = between(
  submitBlock,
  'trackEvent("contact_form_submit"',
  "});",
);

test("the home letter imports the shared event helper", () => {
  assert.match(home, /import \{ trackEvent \} from "@\/lib\/track-event"/);
});

test("the seed event is counted once per distinct location", () => {
  assert.match(
    home,
    /const seededContactLocations = useRef<Set<string>>\(new Set\(\)\)/,
  );
  const guard = seedBlock.indexOf(
    "if (!seededContactLocations.current.has(seededAt))",
  );
  const mark = seedBlock.indexOf(
    "seededContactLocations.current.add(seededAt)",
  );
  const track = seedBlock.indexOf('trackEvent("contact_letter_seeded"');
  assert.ok(guard >= 0, "the seed event must be guarded by the location ref");
  assert.ok(mark > guard, "the guard must remember the location it counted");
  assert.ok(track > mark, "the event must fire after the location is marked");
});

test("the guard keys the applied letter, not the raw param order", () => {
  const key = between(
    seedBlock,
    "const search = new URLSearchParams(window.location.search)",
    "if (!seededContactLocations",
  );
  assert.match(key, /window\.location\.pathname/);
  assert.match(key, /search\.delete\("interest"\)/);
  assert.match(key, /location\.interest/);
  assert.match(key, /tried \?\? ""/);
  assert.match(key, /tryLetterBriefIdFromHash\(window\.location\.hash\) \?\? ""/);
  assert.match(key, /shortlistIdsFromContactHash\(window\.location\.hash\)/);
});

test("a plain contact visit still counts once with no carrier params", () => {
  const mark = seedBlock.indexOf(
    "seededContactLocations.current.add(seededAt)",
  );
  const track = seedBlock.indexOf('trackEvent("contact_letter_seeded"');
  assert.doesNotMatch(
    seedBlock.slice(mark, track),
    /\bif\s*\(/,
    "carrier presence must not gate the event",
  );
});

test("a non-contact location counts nothing", () => {
  const nonContact = seedBlock.indexOf("if (!location.contact)");
  const earlyReturn = seedBlock.indexOf("return;", nonContact);
  const track = seedBlock.indexOf('trackEvent("contact_letter_seeded"');
  assert.ok(nonContact >= 0, "the seed path must test for a contact location");
  assert.ok(earlyReturn > nonContact, "a non-contact location must return");
  assert.ok(track > earlyReturn, "the event must fire only for contact");
});

test("the seed event follows the applied seed and reports raw carriers", () => {
  const seeds = [
    "setContactInterest(location.interest)",
    "setContactTryWrite(write)",
    "setContactBriefId(tryLetterBriefIdFromHash",
    "setContactShortlist(shortlistIdsFromContactHash",
  ].map((needle) => seedBlock.indexOf(needle));
  const track = seedBlock.indexOf('trackEvent("contact_letter_seeded"');
  for (const seed of seeds) {
    assert.ok(seed >= 0, "every seed must be applied");
    assert.ok(track > seed, "the event must fire after the seed is applied");
  }
});

test("the seed payload carries only the interest and its flags", () => {
  assert.deepEqual(payloadKeys(seedEvent), [
    "hasBrief",
    "hasShortlist",
    "hasTried",
    "hasVerdict",
    "interest",
  ]);
  assert.match(seedEvent, /interest: location\.interest/);
  assert.match(seedEvent, /hasTried: carriers\.has\("tried"\)/);
  assert.match(seedEvent, /hasBrief: carriers\.has\("brief"\)/);
  assert.match(seedEvent, /hasShortlist: carriers\.has\("shortlist"\)/);
  assert.match(
    seedEvent,
    /hasVerdict: verdictCodeFromContactHash\(hash\) !== null/,
  );
  const hash = seedBlock.indexOf("const hash = window.location.hash");
  const carriers = seedBlock.indexOf("const carriers = new URLSearchParams");
  assert.ok(hash >= 0, "the carriers must come from the raw location");
  assert.ok(carriers > hash, "the carrier params are read from the fragment");
});

test("the submit event waits for the provider's success", () => {
  assert.equal(
    (home.match(/trackEvent\("contact_form_submit"/g) ?? []).length,
    1,
  );
  const guard = submitBlock.indexOf("if (!result.success)");
  const rejected = submitBlock.indexOf("return;", guard);
  const track = submitBlock.indexOf('trackEvent("contact_form_submit"');
  assert.ok(guard >= 0, "the submit path must check the provider result");
  assert.ok(rejected > guard, "a failed submit must return before counting");
  assert.ok(track > rejected, "the event must fire only on success");
});

test("the submit payload carries only the interest and its flags", () => {
  assert.deepEqual(payloadKeys(submitEvent), [
    "hasBrief",
    "hasShortlist",
    "hasTried",
    "hasVerdict",
    "interest",
  ]);
  assert.match(submitEvent, /interest,/);
  assert.match(submitEvent, /hasTried: Boolean\(tryWrite\)/);
  assert.match(submitEvent, /hasBrief: Boolean\(briefId\)/);
  assert.match(submitEvent, /hasShortlist: shortlist\.length > 0/);
  assert.match(submitEvent, /hasVerdict: verdictCode !== undefined/);
});

test("no event carries the letter's text, address or provider receipt", () => {
  const calls = eventCalls(home);
  assert.deepEqual(
    calls
      .map((call) => call.match(/trackEvent\("([^"]+)"/)?.[1] ?? "")
      .sort(),
    [
      "contact_form_submit",
      "contact_letter_seeded",
      "home_entry_action",
      "home_entry_action",
      "home_product_open",
    ],
  );
  for (const call of calls) {
    assert.doesNotMatch(
      call,
      /\b(name|email|message|receipt|reference|messageId)\b/,
    );
  }
});
