import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { contactFormSchema, validateForm } from "../src/lib/schemas.ts";
import { HOME_PROJECTS, ARCHIVED_PROJECTS } from "../src/lib/home-projects.ts";
import {
  contactInterestField,
  validateContactFormClient,
} from "../src/lib/contact-client-validation.ts";

const root = (path: string) =>
  fileURLToPath(new URL(`../${path}`, import.meta.url));

const read = (path: string) => readFileSync(root(path), "utf8");

const VALID_CONTACT = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello — I would like to talk about a collaboration.",
};

test("PlasticHome carries a validated interest into the contact form", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.match(source, /window\.location\.search/);
  assert.match(source, /window\.location\.hash/);
  assert.match(source, /URLSearchParams/);
  assert.match(source, /<input[^>]*type="hidden"[^>]*name="interest"/);
  assert.match(source, /<ContactTopic\b/);
});

test("every advertised project id parses as interest", () => {
  for (const project of HOME_PROJECTS) {
    const result = contactFormSchema.safeParse({
      ...VALID_CONTACT,
      interest: project.id,
    });
    assert.equal(result.success, true, `${project.id} must parse`);
  }
});

test("archived and unknown interest values are rejected", () => {
  for (const project of ARCHIVED_PROJECTS) {
    const result = contactFormSchema.safeParse({
      ...VALID_CONTACT,
      interest: project.id,
    });
    assert.equal(result.success, false, `${project.id} must not parse`);
  }
  assert.equal(
    contactFormSchema.safeParse({ ...VALID_CONTACT, interest: "bogus" })
      .success,
    false,
  );
});

test("interest defaults to all", () => {
  const result = contactFormSchema.safeParse(VALID_CONTACT);
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.interest, "all");
});

test("the interest enum is exactly the catalogue ids plus all", () => {
  const field = contactFormSchema.shape.interest as unknown as {
    def: {
      innerType: {
        def: { innerType: { def: { entries: Record<string, string> } } };
      };
    };
  };
  const entries = field.def.innerType.def.innerType.def.entries;
  assert.deepEqual(
    new Set(Object.keys(entries)),
    new Set([...HOME_PROJECTS.map((p) => p.id), "all"]),
  );
});

function assertManualMatchesSchema(payload: unknown) {
  const schemaResult = validateForm(contactFormSchema, payload);
  const manualResult = validateContactFormClient(payload);
  assert.deepEqual(manualResult, schemaResult);
}

test("manual validator matches the zod contract for representative valid payloads", () => {
  const payloads = [
    VALID_CONTACT,
    { ...VALID_CONTACT, interest: "all" },
    ...HOME_PROJECTS.map((project) => ({
      ...VALID_CONTACT,
      interest: project.id,
    })),
    { ...VALID_CONTACT, subject: "general" },
    { ...VALID_CONTACT, subject: "partnership" },
    { ...VALID_CONTACT, interest: undefined },
    { name: "Al", email: "a@b.co", message: "1234567890" },
    {
      name: "A".repeat(100),
      email: "person@example.com",
      message: "x".repeat(2000),
      interest: "pond",
    },
    {
      name: "  ",
      email: "ada@example.com",
      message: "Hello — I would like to talk about a collaboration.",
    },
  ];

  for (const payload of payloads) {
    assertManualMatchesSchema(payload);
  }
});

test("the form takes the short hello it asks for", () => {
  assertManualMatchesSchema({ ...VALID_CONTACT, message: "hi" });
  assert.ok(contactFormSchema.safeParse({ ...VALID_CONTACT, message: "hi" }).success);
});

test("manual validator matches the zod contract for representative invalid payloads", () => {
  const payloads = [
    {},
    { name: "", email: "", message: "" },
    { name: "A", email: "bad", message: "x" },
    { ...VALID_CONTACT, name: "A" },
    { ...VALID_CONTACT, name: "A".repeat(101) },
    { ...VALID_CONTACT, email: "" },
    { ...VALID_CONTACT, email: "not-an-email" },
    { ...VALID_CONTACT, message: "x" },
    { name: "A", email: "a".repeat(260), message: "x" },
    { ...VALID_CONTACT, message: "x".repeat(2001) },
    { ...VALID_CONTACT, interest: "bogus" },
    { ...VALID_CONTACT, interest: "" },
    ...ARCHIVED_PROJECTS.map((project) => ({
      ...VALID_CONTACT,
      interest: project.id,
    })),
    { ...VALID_CONTACT, name: undefined },
    { ...VALID_CONTACT, email: undefined },
    { ...VALID_CONTACT, message: undefined },
    { ...VALID_CONTACT, interest: null },
    { ...VALID_CONTACT, name: 42 },
    { ...VALID_CONTACT, email: 42 },
    { ...VALID_CONTACT, message: 42 },
    { name: "  ", email: "ada@example.com", message: "Hello — I would like to talk about a collaboration." },
  ];

  for (const payload of payloads) {
    assertManualMatchesSchema(payload);
  }
});

test("email length boundary is enforced at 254 characters with parity and stable ordering", () => {
  const valid254 = "a".repeat(249) + "@b.co";
  const valid255 = "a".repeat(250) + "@b.co";

  assert.equal(valid254.length, 254);
  assert.equal(valid255.length, 255);

  const accepted = { ...VALID_CONTACT, email: valid254 };
  const schemaAccepted = validateForm(contactFormSchema, accepted);
  assert.equal(schemaAccepted.success, true);
  if (schemaAccepted.success) {
    assert.equal(schemaAccepted.data.email, valid254);
  }
  assertManualMatchesSchema(accepted);

  const padded254 = `  ${valid254}  `;
  const schemaPadded = validateForm(contactFormSchema, {
    ...VALID_CONTACT,
    email: padded254,
  });
  assert.equal(schemaPadded.success, true);
  if (schemaPadded.success) {
    assert.equal(schemaPadded.data.email, valid254);
  }
  assertManualMatchesSchema({ ...VALID_CONTACT, email: padded254 });

  const overlong = { ...VALID_CONTACT, email: valid255 };
  const schemaOverlong = validateForm(contactFormSchema, overlong);
  assert.deepEqual(schemaOverlong, {
    success: false,
    errors: { email: ["Email must be 254 characters or fewer"] },
  });
  assertManualMatchesSchema(overlong);

  const malformedAndOverlong = { ...VALID_CONTACT, email: "a".repeat(260) };
  const schemaMalformedAndOverlong = validateForm(
    contactFormSchema,
    malformedAndOverlong,
  );
  assert.deepEqual(schemaMalformedAndOverlong, {
    success: false,
    errors: {
      email: [
        "Please enter a valid email address",
        "Email must be 254 characters or fewer",
      ],
    },
  });
  assertManualMatchesSchema(malformedAndOverlong);
});

function assertClientSchemaBoundary(
  label: string,
  payload: unknown,
  expectedSuccess: boolean,
) {
  const schemaResult = contactFormSchema.safeParse(payload);
  const clientResult = validateContactFormClient(payload);
  assert.equal(
    schemaResult.success,
    expectedSuccess,
    `${label}: schema outcome`,
  );
  assert.equal(
    clientResult.success,
    schemaResult.success,
    `${label}: client/schema success agreement`,
  );
  if (schemaResult.success) {
    assert.deepEqual(
      clientResult.data,
      schemaResult.data,
      `${label}: data agreement`,
    );
  } else {
    assert.deepEqual(
      clientResult,
      validateForm(contactFormSchema, payload),
      `${label}: error agreement`,
    );
  }
}

test("client and schema agree at name and message length boundaries", () => {
  const nameLengths: Array<[number, boolean]> = [
    [1, false],
    [2, true],
    [99, true],
    [100, true],
    [101, false],
  ];
  for (const [length, expected] of nameLengths) {
    assertClientSchemaBoundary(
      `name length ${length}`,
      { ...VALID_CONTACT, name: "A".repeat(length) },
      expected,
    );
  }

  const messageLengths: Array<[number, boolean]> = [
    [1, false],
    [2, true],
    [1999, true],
    [2000, true],
    [2001, false],
  ];
  for (const [length, expected] of messageLengths) {
    assertClientSchemaBoundary(
      `message length ${length}`,
      { ...VALID_CONTACT, message: "x".repeat(length) },
      expected,
    );
  }

  const astral = "😀";
  assertClientSchemaBoundary(
    "name one astral code point",
    { ...VALID_CONTACT, name: astral },
    false,
  );
  assertClientSchemaBoundary(
    "name two astral code points",
    { ...VALID_CONTACT, name: astral.repeat(2) },
    true,
  );
  assertClientSchemaBoundary(
    "name one hundred astral code points",
    { ...VALID_CONTACT, name: astral.repeat(100) },
    true,
  );
  assertClientSchemaBoundary(
    "name one hundred one astral code points",
    { ...VALID_CONTACT, name: astral.repeat(101) },
    false,
  );
  assertClientSchemaBoundary(
    "message one astral code point",
    { ...VALID_CONTACT, message: astral },
    false,
  );
  assertClientSchemaBoundary(
    "message two astral code points",
    { ...VALID_CONTACT, message: astral.repeat(2) },
    true,
  );
  assertClientSchemaBoundary(
    "message two thousand astral code points",
    { ...VALID_CONTACT, message: astral.repeat(2000) },
    true,
  );
  assertClientSchemaBoundary(
    "message two thousand one astral code points",
    { ...VALID_CONTACT, message: astral.repeat(2001) },
    false,
  );
});

test("client and schema agree at email length, malformed shape and padding boundaries", () => {
  const emailOfLength = (length: number) => `${"a".repeat(length - 5)}@b.co`;
  const valid254 = emailOfLength(254);
  const valid255 = emailOfLength(255);
  assert.equal(valid254.length, 254);
  assert.equal(valid255.length, 255);

  const cases: Array<[string, string, boolean]> = [
    ["valid 253", emailOfLength(253), true],
    ["valid 254", valid254, true],
    ["valid 255", valid255, false],
    ["padded 254", `  ${valid254}  `, true],
    ["padded 255", ` ${valid255} `, false],
    ["empty", "", false],
    ["whitespace only", "   ", false],
    ["missing at", "not-an-email", false],
    ["no tld", "a@b", false],
    ["one letter tld", "a@b.c", false],
    ["numeric tld", "a@b.c1", false],
    ["double dot local", "a..b@c.co", false],
    ["leading dot local", ".a@b.co", false],
    ["trailing dot local", "a.@b.co", false],
    ["double dot domain", "a@b..co", false],
    ["hyphen leading domain label", "a@-b.co", false],
    ["trailing dot domain", "a@b.co.", false],
    ["space inside", "a b@c.co", false],
    ["missing local", "@b.co", false],
    ["missing domain", "a@", false],
    ["comma suffix", "a@b.co,", false],
    ["padded newline", "\tada@example.com\n", true],
    ["malformed overlong", "a".repeat(260), false],
    ["astral malformed overlong", "😀".repeat(128), false],
  ];
  for (const [label, email, expected] of cases) {
    assertClientSchemaBoundary(
      `email ${label}`,
      { ...VALID_CONTACT, email },
      expected,
    );
  }
});

test("client and schema agree on untrimmed and padded field values", () => {
  const cases: Array<[string, unknown, boolean]> = [
    ["padded name", { ...VALID_CONTACT, name: "  Ada Lovelace  " }, true],
    ["padded name at min", { ...VALID_CONTACT, name: "  Al  " }, true],
    ["padded name below min", { ...VALID_CONTACT, name: "  A  " }, false],
    ["padded name at max", { ...VALID_CONTACT, name: `  ${"A".repeat(100)}  ` }, true],
    [
      "padded name above max",
      { ...VALID_CONTACT, name: `  ${"A".repeat(101)}  ` },
      false,
    ],
    ["whitespace name", { ...VALID_CONTACT, name: " \t\n " }, false],
    ["padded email", { ...VALID_CONTACT, email: "  ada@example.com  " }, true],
    [
      "padded message at min",
      { ...VALID_CONTACT, message: `  ${"x".repeat(2)}  ` },
      true,
    ],
    [
      "padded message below min",
      { ...VALID_CONTACT, message: `  ${"x".repeat(1)}  ` },
      false,
    ],
    [
      "padded message at max",
      { ...VALID_CONTACT, message: `  ${"x".repeat(2000)}  ` },
      true,
    ],
    [
      "padded message above max",
      { ...VALID_CONTACT, message: `  ${"x".repeat(2001)}  ` },
      false,
    ],
    ["whitespace message", { ...VALID_CONTACT, message: " \t\n " }, false],
    [
      "padded astral name",
      { ...VALID_CONTACT, name: `  ${"😀".repeat(2)}  ` },
      true,
    ],
    [
      "padded astral message",
      { ...VALID_CONTACT, message: `  ${"😀".repeat(10)}  ` },
      true,
    ],
  ];
  for (const [label, payload, expected] of cases) {
    assertClientSchemaBoundary(label, payload, expected);
  }
});

test("client and schema agree on subject values and default", () => {
  assertClientSchemaBoundary("subject omitted", VALID_CONTACT, true);
  const subjects: Array<[unknown, boolean]> = [
    [undefined, true],
    ["general", true],
    ["partnership", true],
    ["", false],
    [" general ", false],
    ["General", false],
    ["other", false],
    [null, false],
    [42, false],
  ];
  for (const [subject, expected] of subjects) {
    assertClientSchemaBoundary(
      `subject ${JSON.stringify(subject) ?? "undefined"}`,
      { ...VALID_CONTACT, subject },
      expected,
    );
  }
});

test("client and schema agree on catalogue-derived interest values", () => {
  const advertisedIds = HOME_PROJECTS.map((project) => project.id);
  for (const interest of advertisedIds) {
    assertClientSchemaBoundary(
      `interest ${interest}`,
      { ...VALID_CONTACT, interest },
      true,
    );
  }
  assertClientSchemaBoundary(
    "interest all",
    { ...VALID_CONTACT, interest: "all" },
    true,
  );
  assertClientSchemaBoundary("interest omitted", VALID_CONTACT, true);
  assertClientSchemaBoundary(
    "interest explicit undefined",
    { ...VALID_CONTACT, interest: undefined },
    true,
  );
  assertClientSchemaBoundary(
    "interest unknown",
    { ...VALID_CONTACT, interest: "not-in-catalogue" },
    false,
  );
  assertClientSchemaBoundary(
    "interest padded",
    { ...VALID_CONTACT, interest: " all " },
    false,
  );
});

test("contactInterestField matches zod interest parsing for advertised, missing, archived and unknown values", () => {
  const cases = [
    undefined,
    "all",
    ...HOME_PROJECTS.map((project) => project.id),
    ...ARCHIVED_PROJECTS.map((project) => project.id),
    "bogus",
    "",
    null,
    42,
  ];

  for (const value of cases) {
    const schemaResult = contactFormSchema.shape.interest.safeParse(value);
    const manualResult = contactInterestField.safeParse(value);
    assert.deepEqual(
      { success: manualResult.success, data: manualResult.data },
      { success: schemaResult.success, data: schemaResult.data },
      `interest parity failed for ${String(value)}`,
    );
  }
});

test("PlasticHome is outside the zod runtime import graph", () => {
  const source = read("src/components/home/PlasticHome.tsx");
  assert.doesNotMatch(source, /from\s+["']@\/lib\/schemas["']/);
  assert.doesNotMatch(source, /from\s+["']zod["']/);
  assert.doesNotMatch(source, /\bcontactFormSchema\b/);
  assert.doesNotMatch(source, /\bvalidateForm\b/);
});

const ARCHIVE_NOTICE_SENTENCE =
  "This page is kept for existing links; the project is not in the current studio catalogue.";

function archivedPageFiles(): string[] {
  return ARCHIVED_PROJECTS.flatMap((project) => {
    const dir = root(`src/app${project.href}`);
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((entry) => {
        const path = join(d, entry.name);
        if (entry.isDirectory()) return walk(path);
        return entry.name === "page.tsx" ? [path] : [];
      });
    return walk(dir);
  });
}

test("every archived route renders the archive notice and an Archived status", () => {
  const files = archivedPageFiles();
  assert.ok(
    files.length >= 10,
    "the archived route set must cover Aitlas and its nested pages",
  );
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.ok(
      source.includes("<ProjectArchiveNotice"),
      `${file} must render ProjectArchiveNotice`,
    );
    assert.match(
      source,
      /status=\{\{\s*label:\s*["']Archived["'],\s*variant:\s*["']archived["']\s*\}\}/,
      `${file} must mark its hero status Archived`,
    );
  }
});

test("the archive notice component carries the exact sentence", () => {
  const source = read("src/components/ui/project/ProjectArchiveNotice.tsx");
  assert.ok(source.includes(ARCHIVE_NOTICE_SENTENCE));
});

test("archived routes carry no sales CTA, demo, waitlist or contact link", () => {
  const banned: [RegExp, string][] = [
    [/waitlist/i, "waitlist"],
    [/join\s+beta\s+access/i, "beta access invite"],
    [/request\s+access/i, "access request"],
    [/(book|schedule)[^"'<\n]{0,40}\bdemo\b/i, "demo booking"],
    [/start\s+free/i, "start-free offer"],
    [/notify\s+me/i, "notify-me CTA"],
    [/early\s+access/i, "early access"],
    [/free\s+credits?\b/i, "free credits"],
    [/trial\s+credits?\b/i, "trial credits"],
    [/revenue[- ]share/i, "revenue-share offer"],
    [/apply\s+as\s+creator/i, "creator application"],
    [/become\s+a\s+creator/i, "creator invitation"],
    [/get\s+updates/i, "updates invitation"],
    [/#contact/, "contact-interest link"],
    [/label=["']Pricing["']/, "pricing section"],
  ];
  for (const file of archivedPageFiles()) {
    const source = readFileSync(file, "utf8");
    for (const [pattern, label] of banned) {
      assert.doesNotMatch(
        source,
        pattern,
        `${file} still carries a ${label} CTA or offer`,
      );
    }
    for (const component of [
      "ProjectCTA",
      "ProjectPricing",
      "ProjectStatusPlaceholder",
    ]) {
      assert.doesNotMatch(
        source,
        new RegExp(`<${component}\\b`),
        `${file} still renders ${component}`,
      );
    }
    assert.doesNotMatch(
      source,
      /\blive=\{/,
      `${file} must not pass a live door to ProjectLayout`,
    );
  }
});

test("the shared project chrome has no Notify me CTA left to render", () => {
  const files = [
    "src/components/ui/ProjectLayout.tsx",
    ...readdirSync(root("src/components/ui/project"))
      .filter((name) => name.endsWith(".tsx"))
      .map((name) => `src/components/ui/project/${name}`),
  ];
  for (const file of files) {
    assert.doesNotMatch(
      read(file),
      /notify\s+me/i,
      `${file} still renders a Notify me CTA`,
    );
  }
});
