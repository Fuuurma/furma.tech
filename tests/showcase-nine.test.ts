import { test } from "node:test";
import assert from "node:assert/strict";
import { ARCHIVED_PROJECTS, HOME_PROJECTS } from "../src/lib/home-projects.ts";

const ADVERTISED_IDS = [
  "tic-tac-toe",
  "gambit-deck",
  "burned",
  "benxer",
  "triail",
  "qart",
  "bloxs",
  "linkup",
  "putarenfe",
] as const;

test("the advertised showcase is exactly Furma's nine current products", () => {
  assert.deepEqual(
    HOME_PROJECTS.map((project) => project.id),
    [...ADVERTISED_IDS],
  );
  assert.equal(HOME_PROJECTS.length, 9);
  assert.ok(!HOME_PROJECTS.some((project) => project.id === "pond"));
  assert.ok(ARCHIVED_PROJECTS.some((project) => project.id === "pond"));
  assert.ok(!ARCHIVED_PROJECTS.some((project) => project.id === "linkup"));
});

test("the Renfe civic product carries its real name", () => {
  const renfe = HOME_PROJECTS.find((project) => project.id === "putarenfe");
  assert.ok(renfe);
  assert.equal(renfe.name, "Puta Renfe");
});

test("only products a stranger can open today carry live URLs", () => {
  assert.deepEqual(
    HOME_PROJECTS.filter((project) => project.live).map((project) => project.id),
    ["tic-tac-toe", "gambit-deck", "qart", "putarenfe"],
  );
  for (const id of ["burned", "benxer", "triail", "linkup"] as const) {
    const project = HOME_PROJECTS.find((entry) => entry.id === id);
    assert.ok(project);
    assert.equal(project.live, undefined);
    assert.equal(project.status, "In Development");
  }
});

test("open products still in development keep their status and real hosts", () => {
  const qart = HOME_PROJECTS.find((project) => project.id === "qart");
  const renfe = HOME_PROJECTS.find((project) => project.id === "putarenfe");
  assert.ok(qart);
  assert.ok(renfe);
  assert.equal(qart.live, "https://qart.sergiformatjer1999.workers.dev");
  assert.equal(
    renfe.live,
    "https://puta-renfe.sergiformatjer1999.workers.dev",
  );
  assert.equal(qart.status, "In Development");
  assert.equal(renfe.status, "In Development");
});
