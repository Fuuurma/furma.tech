import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HOME_PROJECTS,
  liveUrlFor,
  validateHomeProjects,
} from "../src/lib/home-projects.ts";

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

test("validateHomeProjects: shipped catalogue validates clean", () => {
  assert.deepEqual(validateHomeProjects(HOME_PROJECTS), []);
});

test("validateHomeProjects: flags an http live URL", () => {
  const projects = HOME_PROJECTS.map((project) =>
    project.id === "qart"
      ? { ...project, live: "http://qart.example.com" }
      : project,
  );
  const issues = validateHomeProjects(projects);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /live/);
  assert.match(issues[0], /qart/);
});

test("validateHomeProjects: flags a malformed proof URL", () => {
  const projects = HOME_PROJECTS.map((project) =>
    project.id === "tic-tac-toe" && project.latestChange
      ? {
          ...project,
          latestChange: { ...project.latestChange, proof: "not-a-url" },
        }
      : project,
  );
  const issues = validateHomeProjects(projects);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /proof/);
  assert.match(issues[0], /tic-tac-toe/);
});

test("validateHomeProjects: flags an unknown status", () => {
  const projects = HOME_PROJECTS.map((project) =>
    project.id === "bloxs" ? { ...project, status: "Launched" } : project,
  );
  const issues = validateHomeProjects(projects);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /status/);
  assert.match(issues[0], /bloxs/);
});

test("validateHomeProjects: flags a duplicate id", () => {
  const projects = [
    HOME_PROJECTS[0],
    { ...HOME_PROJECTS[1], id: HOME_PROJECTS[0].id },
  ];
  const issues = validateHomeProjects(projects);
  assert.ok(issues.some((issue) => issue.includes("duplicate")));
  assert.ok(issues.some((issue) => issue.includes(HOME_PROJECTS[0].id)));
});

test("validateHomeProjects: flags a bad href", () => {
  const projects = HOME_PROJECTS.map((project) =>
    project.id === "benxer"
      ? { ...project, href: "https://benxer.example.com" }
      : project,
  );
  const issues = validateHomeProjects(projects);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /href/);
  assert.match(issues[0], /benxer/);
});
