import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveContactProvider } from "../src/lib/contact-provider.ts";

test("resolveContactProvider: https endpoint stays configured and preserves the token", () => {
  const resolution = resolveContactProvider({
    CONTACT_PROVIDER_URL: "https://hook.example.test/inbox",
    CONTACT_PROVIDER_TOKEN: "tok-https-only",
  });
  assert.equal(resolution.configured, true);
  assert.equal(resolution.url, "https://hook.example.test/inbox");
  assert.equal(resolution.token, "tok-https-only");
});

test("resolveContactProvider: https URL keeps its raw form and an absent token stays undefined", () => {
  const resolution = resolveContactProvider({
    CONTACT_PROVIDER_URL: "HTTPS://Hooks.Example.Test:8443/inbox?source=form",
  });
  assert.equal(resolution.configured, true);
  assert.equal(resolution.url, "HTTPS://Hooks.Example.Test:8443/inbox?source=form");
  assert.equal(resolution.token, undefined);
});

test("resolveContactProvider: plaintext http endpoint fails closed", () => {
  assert.equal(
    resolveContactProvider({
      CONTACT_PROVIDER_URL: "http://hook.example.test/inbox",
    }).configured,
    false,
  );
});

test("resolveContactProvider: loopback and private-network http endpoints fail closed with no localhost exception", () => {
  const plaintextTargets = [
    "http://localhost:3000/inbox",
    "http://127.0.0.1:8080/hook",
    "http://[::1]:3000/hook",
    "http://0.0.0.0/hook",
    "http://10.0.0.5/hook",
    "http://172.16.0.1/hook",
    "http://192.168.1.10/hook",
    "http://169.254.169.254/latest/meta-data",
  ];
  for (const url of plaintextTargets) {
    assert.equal(
      resolveContactProvider({ CONTACT_PROVIDER_URL: url }).configured,
      false,
      `${url} must never receive visitor contact details`,
    );
  }
});

test("resolveContactProvider: invalid URLs and non-http schemes remain unconfigured", () => {
  const rejected = [
    "not a url",
    "http://",
    "://missing-scheme",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "ftp://files.example.test/inbox",
    "data:text/plain,hello",
  ];
  for (const url of rejected) {
    assert.equal(
      resolveContactProvider({ CONTACT_PROVIDER_URL: url }).configured,
      false,
      `${url} must fail closed`,
    );
  }
});
