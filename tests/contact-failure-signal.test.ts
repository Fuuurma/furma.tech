import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CONTACT_FAILURE_EVENT,
  classifyContactFailure,
  contactFailureSignal,
  reportContactFailure,
} from "../src/lib/contact-failure-signal.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const FIXED_AT = new Date("2026-01-02T03:04:05.000Z");

test("the event constant names the server failure signal", () => {
  assert.equal(CONTACT_FAILURE_EVENT, "contact_submit_failed");
});

test("classifyContactFailure maps each bounded provider reason to itself", () => {
  assert.equal(classifyContactFailure("not-configured"), "not-configured");
  assert.equal(classifyContactFailure("provider-timeout"), "provider-timeout");
  assert.equal(
    classifyContactFailure("provider-acknowledgment-missing"),
    "provider-acknowledgment-missing",
  );
  assert.equal(
    classifyContactFailure("provider-unreachable"),
    "provider-unreachable",
  );
});

test("classifyContactFailure maps any provider-unreachable suffix to the bare code", () => {
  assert.equal(
    classifyContactFailure("provider-unreachable: TypeError"),
    "provider-unreachable",
  );
  assert.equal(
    classifyContactFailure("provider-unreachable: fetch failed"),
    "provider-unreachable",
  );
  assert.equal(
    classifyContactFailure("provider-unreachable:"),
    "provider-unreachable",
  );
});

test("classifyContactFailure keeps a three-digit provider status verbatim", () => {
  assert.equal(classifyContactFailure("provider-status-503"), "provider-status-503");
  assert.equal(classifyContactFailure("provider-status-500"), "provider-status-500");
  assert.equal(classifyContactFailure("provider-status-404"), "provider-status-404");
  assert.equal(classifyContactFailure("provider-status-200"), "provider-status-200");
});

test("classifyContactFailure falls back to unknown for malformed statuses and anything else", () => {
  for (const message of [
    "",
    "   ",
    "provider-status-",
    "provider-status-50",
    "provider-status-5030",
    "provider-status-abc",
    "provider-status-503 ",
    "provider-status-503: extra",
    "NOT-CONFIGURED",
    "not-configured ",
    "something-else",
    "provider-unreachablex",
    "provider-timeout: late",
  ]) {
    assert.equal(
      classifyContactFailure(message),
      "unknown",
      `expected unknown for ${JSON.stringify(message)}`,
    );
  }
});

test("classifyContactFailure falls back to unknown for non-string input", () => {
  for (const message of [
    undefined,
    null,
    true,
    false,
    0,
    503,
    Number.NaN,
    {},
    [],
    ["not-configured"],
    { message: "not-configured" },
    new Error("not-configured"),
    new Date("2026-01-02T03:04:05.000Z"),
  ]) {
    assert.equal(classifyContactFailure(message), "unknown");
  }
});

test("an arbitrary unknown message is never echoed into the signal", () => {
  const secret = "Alice victim@example.com token=super-secret-value my private message";
  const signal = contactFailureSignal(secret, FIXED_AT);
  assert.equal(signal.reason, "unknown");
  const serialized = JSON.stringify(signal);
  assert.ok(!serialized.includes("Alice"));
  assert.ok(!serialized.includes("victim@example.com"));
  assert.ok(!serialized.includes("super-secret-value"));
  assert.ok(!serialized.includes("private message"));
  assert.ok(!serialized.includes("token"));
});

test("provider failure suffixes and statuses never echo arbitrary text", () => {
  const unreachable = contactFailureSignal(
    "provider-unreachable: victim@example.com super-secret-value",
    FIXED_AT,
  );
  assert.equal(unreachable.reason, "provider-unreachable");
  assert.ok(!JSON.stringify(unreachable).includes("victim@example.com"));
  assert.ok(!JSON.stringify(unreachable).includes("super-secret-value"));
  const suffixedStatus = contactFailureSignal(
    "provider-status-503 victim@example.com",
    FIXED_AT,
  );
  assert.equal(suffixedStatus.reason, "unknown");
  assert.ok(!JSON.stringify(suffixedStatus).includes("victim@example.com"));
  assert.ok(!JSON.stringify(suffixedStatus).includes("503"));
});

test("contactFailureSignal returns exactly the four bounded keys with the fixed timestamp", () => {
  const signal = contactFailureSignal("provider-status-503", FIXED_AT);
  assert.deepEqual(signal, {
    event: "contact_submit_failed",
    channel: "contact",
    reason: "provider-status-503",
    at: "2026-01-02T03:04:05.000Z",
  });
  assert.deepEqual(Object.keys(signal).sort(), ["at", "channel", "event", "reason"]);
  for (const visitorField of [
    "name",
    "email",
    "message",
    "subject",
    "interest",
    "ip",
    "reference",
    "receipt",
  ]) {
    assert.ok(!(visitorField in signal), `signal must not carry ${visitorField}`);
  }
});

test("contactFailureSignal classifies its message and stamps a parseable ISO time by default", () => {
  const signal = contactFailureSignal("not-configured");
  assert.equal(signal.event, CONTACT_FAILURE_EVENT);
  assert.equal(signal.channel, "contact");
  assert.equal(signal.reason, "not-configured");
  assert.ok(!Number.isNaN(Date.parse(signal.at)));
  assert.ok(signal.at.endsWith("Z"));
});

test("reportContactFailure writes exactly one parseable JSON line through the injected sink", () => {
  const lines: string[] = [];
  reportContactFailure("provider-timeout", {
    sink: (line) => {
      lines.push(line);
    },
    now: () => FIXED_AT,
  });
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes("\n"));
  assert.deepEqual(JSON.parse(lines[0]) as unknown, {
    event: "contact_submit_failed",
    channel: "contact",
    reason: "provider-timeout",
    at: "2026-01-02T03:04:05.000Z",
  });
});

test("reportContactFailure never echoes visitor or secret text into the logged line", () => {
  const lines: string[] = [];
  reportContactFailure("Alice victim@example.com super-secret-value private message", {
    sink: (line) => {
      lines.push(line);
    },
    now: () => FIXED_AT,
  });
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes("Alice"));
  assert.ok(!lines[0].includes("victim@example.com"));
  assert.ok(!lines[0].includes("super-secret-value"));
  assert.ok(!lines[0].includes("private message"));
  assert.equal((JSON.parse(lines[0]) as { reason: string }).reason, "unknown");
});

test("reportContactFailure swallows a throwing sink", () => {
  assert.doesNotThrow(() => {
    reportContactFailure("not-configured", {
      sink: () => {
        throw new Error("sink exploded");
      },
      now: () => FIXED_AT,
    });
  });
});

test("reportContactFailure swallows a serialization failure from an invalid clock", () => {
  const lines: string[] = [];
  assert.doesNotThrow(() => {
    reportContactFailure("not-configured", {
      sink: (line) => {
        lines.push(line);
      },
      now: () => new Date("not-a-date"),
    });
  });
  assert.equal(lines.length, 0);
});

test("server-actions imports the reporter and calls it once inside the provider failure branch", () => {
  const source = read("src/lib/server-actions.ts");
  assert.ok(
    source.includes('import { reportContactFailure } from "./contact-failure-signal";'),
    "server-actions.ts must import reportContactFailure from the signal module",
  );
  const calls = source.split("reportContactFailure(").length - 1;
  assert.equal(calls, 1, "server-actions.ts must call reportContactFailure exactly once");
  const branchIdx = source.indexOf("if (!result.ok)");
  assert.ok(branchIdx >= 0, "server-actions.ts must keep the provider failure branch");
  const callIdx = source.indexOf("reportContactFailure(");
  assert.ok(callIdx > branchIdx, "the call must sit inside the if (!result.ok) branch");
  const returnIdx = source.indexOf("return {", callIdx);
  assert.ok(returnIdx > callIdx, "the call must come before the branch return");
  const branchSlice = source.slice(branchIdx, returnIdx);
  assert.ok(branchSlice.includes("reportContactFailure(result.message)"));
  assert.ok(
    !source.slice(0, branchIdx).includes("reportContactFailure("),
    "no reporter call may precede the provider failure branch",
  );
});

test("server-actions does not report on validation, rate-limit or success paths", () => {
  const source = read("src/lib/server-actions.ts");
  const validationIdx = source.indexOf("if (validation.errors)");
  const submissionIdx = source.indexOf("const submission");
  assert.ok(validationIdx >= 0 && submissionIdx > validationIdx);
  const validationAndRateLimit = source.slice(validationIdx, submissionIdx);
  assert.ok(
    !validationAndRateLimit.includes("reportContactFailure("),
    "validation and rate-limit paths must not emit the failure signal",
  );
  const branchIdx = source.indexOf("if (!result.ok)");
  const successIdx = source.indexOf('revalidatePath("/")', branchIdx);
  assert.ok(successIdx > branchIdx, "the success path must follow the failure branch");
  assert.ok(
    !source.slice(successIdx).includes("reportContactFailure("),
    "the success path must not emit the failure signal",
  );
});

test("README documents the failure signal under the contact provider section", () => {
  const readme = read("README.md");
  assert.ok(readme.includes("### Failure signal"), "README must add the Failure signal subsection");
  assert.ok(readme.includes("contact_submit_failed"), "README must name the logged event");
  const providerIdx = readme.indexOf("## Contact provider");
  const signalIdx = readme.indexOf("### Failure signal");
  assert.ok(providerIdx >= 0 && signalIdx > providerIdx);
});
