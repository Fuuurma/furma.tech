import { test } from "node:test";
import assert from "node:assert/strict";
import { HOME_PROJECTS } from "../src/lib/home-projects.ts";
import { buildHealthPayload, buildHealthResponse } from "../src/lib/health-check.ts";
import { GET } from "../src/app/api/health/route.ts";

test("buildHealthPayload: contactProviderConfigured is false when env is unset", () => {
  const payload = buildHealthPayload({});
  assert.equal(payload.contactProviderConfigured, false);
});

test("buildHealthPayload: contactProviderConfigured is false for http URL", () => {
  const payload = buildHealthPayload({
    CONTACT_PROVIDER_URL: "http://hook.example.test/inbox",
  });
  assert.equal(payload.contactProviderConfigured, false);
});

test("buildHealthPayload: contactProviderConfigured is true for valid https URL", () => {
  const payload = buildHealthPayload({
    CONTACT_PROVIDER_URL: "https://hook.example.test/inbox",
    CONTACT_PROVIDER_TOKEN: "secret-token",
  });
  assert.equal(payload.contactProviderConfigured, true);
});

test("buildHealthPayload: does not leak URL or token into serialized payload", () => {
  const env = {
    CONTACT_PROVIDER_URL: "https://hook.example.test/inbox",
    CONTACT_PROVIDER_TOKEN: "super-secret-token",
  };
  const payload = buildHealthPayload(env);
  const serialized = JSON.stringify(payload);
  assert.equal(serialized.includes(env.CONTACT_PROVIDER_URL), false);
  assert.equal(serialized.includes(env.CONTACT_PROVIDER_TOKEN), false);
  assert.equal(serialized.includes("hook.example.test"), false);
  assert.equal(serialized.includes("super-secret-token"), false);
});

test("buildHealthPayload: advertisedProductCount matches HOME_PROJECTS.length", () => {
  const payload = buildHealthPayload({});
  assert.equal(payload.advertisedProductCount, HOME_PROJECTS.length);
});

test("buildHealthPayload: reports catalogue integrity for the shipped catalogue", () => {
  const payload = buildHealthPayload({});
  assert.equal(
    payload.liveProductCount,
    HOME_PROJECTS.filter((project) => project.live !== undefined).length,
  );
  assert.equal(payload.catalogueIssues, 0);
  assert.equal(payload.status, "ok");
});

test("buildHealthPayload: reports degraded status when catalogue has issues", () => {
  const broken = HOME_PROJECTS.map((project) =>
    project.id === "qart"
      ? { ...project, live: "http://qart.example.com" }
      : project,
  );
  const payload = buildHealthPayload({}, broken);
  assert.equal(payload.catalogueIssues, 1);
  assert.equal(payload.status, "degraded");
  assert.equal(payload.ok, true);
  assert.equal(payload.liveProductCount, broken.filter((project) => project.live !== undefined).length);
  assert.equal(payload.advertisedProductCount, broken.length);
});

test("buildHealthResponse: maps the shipped catalogue to status 200", () => {
  const response = buildHealthResponse(HOME_PROJECTS, {});
  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.equal(response.body.catalogueIssues, 0);
});

test("buildHealthResponse: maps a degraded catalogue to status 503", () => {
  const broken = HOME_PROJECTS.map((project) =>
    project.id === "qart"
      ? { ...project, live: "http://qart.example.com" }
      : project,
  );
  const response = buildHealthResponse(broken, {});
  assert.equal(response.status, 503);
  assert.equal(response.body.status, "degraded");
  assert.equal(response.body.catalogueIssues, 1);
  assert.equal(response.body.ok, true);
});

test("GET /api/health returns 200 with no-store and health payload", async () => {
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, "ok");
  assert.equal(typeof body.contactProviderConfigured, "boolean");
  assert.equal(body.advertisedProductCount, HOME_PROJECTS.length);
  assert.equal(
    body.liveProductCount,
    HOME_PROJECTS.filter((project) => project.live !== undefined).length,
  );
  assert.equal(body.catalogueIssues, 0);
});
