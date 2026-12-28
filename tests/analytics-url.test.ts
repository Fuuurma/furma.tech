import { test } from "node:test";
import assert from "node:assert/strict";
import {
  redactAnalyticsEvent,
  redactAnalyticsUrl,
} from "../src/lib/analytics-url.ts";

test("redactAnalyticsUrl strips a commission fragment carrying visitor text", () => {
  const url =
    "https://furma.tech/#contact?commission=My%20job%3A%20I%20need%20a%20private%20portal%20for%20my%20clinic&proof=burned";
  assert.equal(redactAnalyticsUrl(url), "https://furma.tech/");
});

test("redactAnalyticsUrl strips an evaluation-room fragment", () => {
  const url =
    "https://furma.tech/#evaluation-room=eyJ2ZXJzaW9uIjoyLCJuZWVkIjoiSSBuZWVkIGhlbHAifQ";
  assert.equal(redactAnalyticsUrl(url), "https://furma.tech/");
});

test("redactAnalyticsUrl strips a shortlist fragment", () => {
  const url = "https://furma.tech/#shortlist=burned,qart,renfe";
  assert.equal(redactAnalyticsUrl(url), "https://furma.tech/");
});

test("redactAnalyticsUrl keeps only the campaign allowlist from the query", () => {
  const url =
    "https://furma.tech/portfolio?utm_source=linkedin&utm_medium=social&utm_campaign=spring&ref=partner&interest=qart&commission=secret&foo=bar";
  assert.equal(
    redactAnalyticsUrl(url),
    "https://furma.tech/portfolio?utm_source=linkedin&utm_medium=social&utm_campaign=spring&ref=partner",
  );
});

test("redactAnalyticsUrl preserves a clean URL", () => {
  assert.equal(
    redactAnalyticsUrl("https://furma.tech/portfolio/burned"),
    "https://furma.tech/portfolio/burned",
  );
});

test("redactAnalyticsUrl returns null for an invalid URL", () => {
  assert.equal(redactAnalyticsUrl("/portfolio/burned"), null);
  assert.equal(redactAnalyticsUrl("not-a-url"), null);
});

test("redactAnalyticsUrl removes userinfo and keeps an allowed query key", () => {
  assert.equal(
    redactAnalyticsUrl("https://user:secret@furma.tech/private?ref=ad#frag"),
    "https://furma.tech/private?ref=ad",
  );
});

test("redactAnalyticsUrl returns null for non-http schemes", () => {
  assert.equal(redactAnalyticsUrl("mailto:hello@furma.tech"), null);
});

test("redactAnalyticsEvent redacts a pageview and preserves other fields", () => {
  const event = {
    type: "pageview" as const,
    url: "https://furma.tech/#contact?commission=secret",
  };
  const result = redactAnalyticsEvent(event);
  assert.deepEqual(result, {
    type: "pageview",
    url: "https://furma.tech/",
  });
  assert.notEqual(result, event);
  assert.equal(
    event.url,
    "https://furma.tech/#contact?commission=secret",
  );
});

test("redactAnalyticsEvent redacts a custom event", () => {
  const event = {
    type: "event" as const,
    url: "https://furma.tech/?interest=qart&utm_source=newsletter#evaluation-room=abc",
  };
  assert.deepEqual(redactAnalyticsEvent(event), {
    type: "event",
    url: "https://furma.tech/?utm_source=newsletter",
  });
});

test("redactAnalyticsEvent preserves route on a vital event", () => {
  const event = {
    type: "vital" as const,
    url: "https://furma.tech/portfolio/burned?interest=burned#shortlist=burned",
    route: "/portfolio/[project]",
  };
  const result = redactAnalyticsEvent(event);
  assert.deepEqual(result, {
    type: "vital",
    url: "https://furma.tech/portfolio/burned",
    route: "/portfolio/[project]",
  });
  assert.equal(event.route, "/portfolio/[project]");
});

test("redactAnalyticsEvent returns null when the URL cannot be redacted", () => {
  assert.equal(
    redactAnalyticsEvent({ type: "pageview" as const, url: "/relative" }),
    null,
  );
});

test("redactAnalyticsUrl preserves a non-default port as part of the origin", () => {
  assert.equal(
    redactAnalyticsUrl("https://furma.tech:8443/portfolio?ref=partner#shortlist=pond"),
    "https://furma.tech:8443/portfolio?ref=partner",
  );
});
