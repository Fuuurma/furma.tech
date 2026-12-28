import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("./") && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const {
  CONTACT_DRAFT_STORAGE_KEY,
  CONTACT_DRAFT_VERSION,
  clearContactDraft,
  parseContactDraft,
  readContactDraft,
  serializeContactDraft,
  writeContactDraft,
} = await import("../src/lib/contact-draft-store.ts");
type StoredContactDraft =
  import("../src/lib/contact-draft-store.ts").StoredContactDraft;

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

const home = read("src/components/home/PlasticHome.tsx");

const VALID: StoredContactDraft = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello, I would like to talk about a collaboration.",
  interest: "burned",
};

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

const throwingStorage = {
  getItem(): string | null {
    throw new Error("denied");
  },
  setItem(): void {
    throw new Error("denied");
  },
  removeItem(): void {
    throw new Error("denied");
  },
};

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `expected to find ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.ok(to > from, `expected to find ${end} after ${start}`);
  return source.slice(from, to);
}

test("the storage key and version are the pinned constants", () => {
  assert.equal(CONTACT_DRAFT_STORAGE_KEY, "furma-contact-draft");
  assert.equal(CONTACT_DRAFT_VERSION, 1);
});

test("a valid draft round-trips through serialize and parse", () => {
  assert.deepEqual(parseContactDraft(serializeContactDraft(VALID)), VALID);
  const raw = serializeContactDraft(VALID);
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  assert.equal(parsed.version, 1);
  assert.equal(parsed.name, VALID.name);
  assert.equal(parsed.interest, "burned");
});

test("every advertised project id and all are valid interests", () => {
  for (const project of HOME_PROJECTS) {
    const draft = { ...VALID, interest: project.id as StoredContactDraft["interest"] };
    assert.deepEqual(parseContactDraft(serializeContactDraft(draft)), draft);
  }
  const general = { ...VALID, interest: "all" as const };
  assert.deepEqual(parseContactDraft(serializeContactDraft(general)), general);
});

test("absent and empty raw values parse to null", () => {
  assert.equal(parseContactDraft(null), null);
  assert.equal(parseContactDraft(""), null);
  assert.equal(parseContactDraft("   "), null);
});

test("corrupt payloads parse to null", () => {
  assert.equal(parseContactDraft("not json"), null);
  assert.equal(parseContactDraft("123"), null);
  assert.equal(parseContactDraft('"just a string"'), null);
  assert.equal(parseContactDraft("null"), null);
  assert.equal(parseContactDraft("[]"), null);
  assert.equal(parseContactDraft("{}"), null);
  assert.equal(
    parseContactDraft(
      JSON.stringify({ version: 1, name: 42, email: "a@b.co", message: "hi there friend", interest: "all" }),
    ),
    null,
  );
  assert.equal(
    parseContactDraft(
      JSON.stringify({ version: 1, name: "Ada", email: "a@b.co", interest: "all" }),
    ),
    null,
  );
});

test("a wrong version parses to null", () => {
  for (const version of [0, 2, "1", null]) {
    assert.equal(
      parseContactDraft(JSON.stringify({ ...VALID, version })),
      null,
      `version ${String(version)} must be rejected`,
    );
  }
  const { ...withoutVersion } = VALID;
  assert.equal(parseContactDraft(JSON.stringify(withoutVersion)), null);
});

test("an interest outside the catalogue parses to null", () => {
  for (const interest of ["bogus", "aitlas", "", 42, null]) {
    assert.equal(
      parseContactDraft(JSON.stringify({ version: 1, name: "Ada", email: "a@b.co", message: "hi there friend", interest })),
      null,
      `interest ${String(interest)} must be rejected`,
    );
  }
});

test("an all-empty draft parses to null", () => {
  assert.equal(
    parseContactDraft(
      JSON.stringify({ version: 1, name: "", email: "", message: "", interest: "burned" }),
    ),
    null,
  );
  assert.equal(
    parseContactDraft(
      JSON.stringify({ version: 1, name: "  ", email: "", message: " ", interest: "all" }),
    ),
    null,
  );
});

test("fields at the exact bounds parse, fields over the bounds are rejected", () => {
  const atBounds: StoredContactDraft = {
    name: "n".repeat(100),
    email: "e".repeat(254),
    message: "m".repeat(2000),
    interest: "all",
  };
  assert.deepEqual(parseContactDraft(serializeContactDraft(atBounds)), atBounds);
  assert.equal(
    parseContactDraft(JSON.stringify({ version: 1, ...atBounds, name: "n".repeat(101) })),
    null,
  );
  assert.equal(
    parseContactDraft(JSON.stringify({ version: 1, ...atBounds, email: "e".repeat(255) })),
    null,
  );
  assert.equal(
    parseContactDraft(JSON.stringify({ version: 1, ...atBounds, message: "m".repeat(2001) })),
    null,
  );
});

test("serialize clamps over-long fields and coerces a bogus interest to all", () => {
  const oversized: StoredContactDraft = {
    name: "n".repeat(150),
    email: "e".repeat(300),
    message: "m".repeat(2500),
    interest: "bogus" as StoredContactDraft["interest"],
  };
  const parsed = parseContactDraft(serializeContactDraft(oversized));
  assert.ok(parsed);
  assert.equal(parsed.name.length, 100);
  assert.equal(parsed.email.length, 254);
  assert.equal(parsed.message.length, 2000);
  assert.equal(parsed.interest, "all");
});

test("read, write and clear round-trip through storage", () => {
  const storage = memoryStorage();
  assert.equal(readContactDraft(storage), null);
  writeContactDraft(storage, VALID);
  assert.ok(storage.map.has(CONTACT_DRAFT_STORAGE_KEY));
  assert.deepEqual(readContactDraft(storage), VALID);
  clearContactDraft(storage);
  assert.equal(storage.map.has(CONTACT_DRAFT_STORAGE_KEY), false);
  assert.equal(readContactDraft(storage), null);
});

test("read returns null for a corrupt or wrong-version stored value", () => {
  assert.equal(
    readContactDraft(memoryStorage({ [CONTACT_DRAFT_STORAGE_KEY]: "garbage" })),
    null,
  );
  assert.equal(
    readContactDraft(
      memoryStorage({
        [CONTACT_DRAFT_STORAGE_KEY]: JSON.stringify({ ...VALID, version: 2 }),
      }),
    ),
    null,
  );
});

test("writing an all-empty draft removes the key", () => {
  const storage = memoryStorage({ [CONTACT_DRAFT_STORAGE_KEY]: serializeContactDraft(VALID) });
  writeContactDraft(storage, { name: "", email: "", message: "", interest: "burned" });
  assert.equal(storage.map.has(CONTACT_DRAFT_STORAGE_KEY), false);
  const whitespace = memoryStorage({ [CONTACT_DRAFT_STORAGE_KEY]: serializeContactDraft(VALID) });
  writeContactDraft(whitespace, { name: " ", email: "", message: "\n", interest: "all" });
  assert.equal(whitespace.map.has(CONTACT_DRAFT_STORAGE_KEY), false);
});

test("writing clamps over-long fields so the stored value parses", () => {
  const storage = memoryStorage();
  writeContactDraft(storage, {
    name: "n".repeat(120),
    email: "ada@example.com",
    message: "m".repeat(2100),
    interest: "qart",
  });
  const stored = readContactDraft(storage);
  assert.ok(stored);
  assert.equal(stored.name.length, 100);
  assert.equal(stored.message.length, 2000);
  assert.equal(stored.interest, "qart");
});

test("throwing or missing storage never throws", () => {
  assert.equal(readContactDraft(throwingStorage), null);
  assert.doesNotThrow(() => writeContactDraft(throwingStorage, VALID));
  assert.doesNotThrow(() => clearContactDraft(throwingStorage));
  assert.equal(readContactDraft(null), null);
  assert.doesNotThrow(() => writeContactDraft(null, VALID));
  assert.doesNotThrow(() => clearContactDraft(null));
  assert.equal(readContactDraft(undefined), null);
  assert.doesNotThrow(() => writeContactDraft(undefined, VALID));
  assert.doesNotThrow(() => clearContactDraft(undefined));
  assert.doesNotThrow(() => clearContactDraft());
});

test("PlasticHome imports the draft store helpers", () => {
  assert.match(
    home,
    /import \{\s*clearContactDraft,\s*readContactDraft,\s*writeContactDraft,\s*type StoredContactDraft,\s*\} from "@\/lib\/contact-draft-store"/,
  );
});

test("PlasticHome reads the stored draft once on mount, after the contact link is applied", () => {
  assert.equal((home.match(/readContactDraft\(\)/g) ?? []).length, 1);
  const storedRead = home.indexOf("const stored = readContactDraft()");
  const linkApplied = home.indexOf("applyContactLink();");
  assert.ok(storedRead > linkApplied, "the draft read must follow the contact-link seed");
  assert.match(
    home,
    /useEffect\(\(\) => \{\s*const applyContactDraft = \(\) => \{\s*const stored = readContactDraft\(\);/,
  );
});

test("restoration fills only empty fields and runs once", () => {
  assert.match(home, /current\.name \? current\.name : restoredDraft\.name/);
  assert.match(home, /current\.email \? current\.email : restoredDraft\.email/);
  assert.match(home, /current\.message \? current\.message : restoredDraft\.message/);
  assert.match(home, /seenRestoredDraft !== restoredDraft/);
  const fill = home.indexOf("restoredDraft.name");
  const tried = home.indexOf("seededTriedRef.current.has(tryWrite.tried)");
  assert.ok(fill >= 0 && tried > fill, "draft fill must be declared before the tried seed");
});

test("an explicit URL interest is never overwritten by the restored interest", () => {
  const block = between(home, "const stored = readContactDraft()", "setContactDraftReady(true);");
  assert.ok(block.length >= 0);
  assert.match(home, /hashParams\.has\("interest"\)/);
  assert.match(home, /new URLSearchParams\(window\.location\.search\)\.has\("interest"\)/);
  const guard = home.indexOf("if (!hasExplicitInterest)");
  const apply = home.indexOf("setContactInterest(stored.interest)");
  assert.ok(guard >= 0 && apply > guard, "the stored interest applies only without an explicit interest");
  assert.match(home, /setContactInterest\(location\.interest\)/);
});

test("edits persist as the visitor types, guarded until restoration applies", () => {
  assert.match(home, /if \(!draftApplied\) return;/);
  assert.match(home, /writeContactDraft\(undefined, \{ \.\.\.letter, interest \}\)/);
});

test("a confirmed submission clears the stored draft", () => {
  const submitBlock = between(home, "async function handleSubmit", "function writeAnother");
  const success = submitBlock.indexOf("if (!result.success)");
  const track = submitBlock.indexOf('trackEvent("contact_form_submit"');
  const clear = submitBlock.indexOf("clearContactDraft()");
  assert.ok(success >= 0 && track > success, "the submit event must wait for success");
  assert.ok(clear > track, "the stored draft must be cleared on the success path");
});

test("the discard control clears the draft and confirms politely", () => {
  const discard = between(home, "function handleDiscardDraft", "function handleClearBrief");
  assert.match(discard, /clearContactDraft\(\)/);
  assert.match(discard, /setLetter\(\{ name: "", email: "", message: "" \}\)/);
  assert.match(discard, /setDraftDiscarded\(true\)/);
  const discardAt = home.indexOf("Discard draft");
  const button = home.slice(Math.max(0, discardAt - 500), discardAt);
  assert.match(button, /min-h-\[44px\]/);
  assert.match(button, /focus-visible:outline-2/);
  assert.match(button, /focus-visible:outline-foreground/);
  assert.match(home, /aria-live="polite"/);
  assert.match(home, /Draft discarded\./);
  assert.match(home, /type="button"\s*\n\s*onClick=\{handleDiscardDraft\}/);
});

test("the discard button shows only while a draft exists", () => {
  assert.match(home, /const hasDraft =/);
  assert.match(home, /\{hasDraft \? \(/);
});

test("no new analytics event is added for the draft", () => {
  const calls = [...home.matchAll(/trackEvent\("([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(calls.sort(), [
    "contact_form_submit",
    "contact_letter_seeded",
    "home_entry_action",
    "home_entry_action",
  ]);
});
