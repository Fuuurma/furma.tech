import { test } from "node:test";
import assert from "node:assert/strict";
import { HOME_PROJECTS, liveUrlFor } from "../src/lib/home-projects.ts";

test("liveUrlFor returns project.live for every live project", () => {
  for (const project of HOME_PROJECTS) {
    if (!project.live) continue;
    assert.equal(liveUrlFor(project.id), project.live);
  }
});

test("liveUrlFor throws for a project without live and for an unknown id", () => {
  assert.throws(() => liveUrlFor("pond"), /pond/);
  assert.throws(() => liveUrlFor("no-such-project"), /no-such-project/);
});
