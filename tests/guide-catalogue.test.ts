import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ALL_PROJECTS,
  ARCHIVED_PROJECTS,
  HOME_PROJECTS,
  latestChangeByProjectId,
  type HomeProject,
  type ProjectLatestChange,
} from "../src/lib/home-projects.ts";

const GUIDES = ["AGENTS.md"] as const;

function readGuide(name: (typeof GUIDES)[number]): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

for (const guide of GUIDES) {
  const text = readGuide(guide);

  test(`${guide} names the catalogue module as its source`, () => {
    assert.match(
      text,
      /catalogue[^\n]*`src\/lib\/home-projects\.ts`/,
      "the Context block must point at src/lib/home-projects.ts",
    );
  });

  test(`${guide} lists exactly HOME_PROJECTS, name and status, in order`, () => {
    const block = text.match(/\*\*Advertised products[^\n]*\n((?:- \*\*.+\n?)+)/);
    assert.ok(block, `${guide} must carry an **Advertised products** list`);
    const listed = block[1]
      .trim()
      .split("\n")
      .map((line) => {
        const m = line.match(/^- \*\*(.+?)\*\* — .+\(([^()]+)\)$/);
        assert.ok(m, `unparsable catalogue line: ${line}`);
        return { name: m[1], status: m[2] };
      });
    assert.deepEqual(
      listed,
      HOME_PROJECTS.map((p) => ({ name: p.name, status: p.status })),
      "every advertised line must match HOME_PROJECTS name+status, in order",
    );
  });

  test(`${guide} names the archived set as reachable, not advertised`, () => {
    const line = text.split("\n").find((l) => l.startsWith("**Archived ("));
    assert.ok(line, `${guide} must carry the **Archived (...) catalogue line`);
    assert.match(line, /reachable, not advertised/);
    for (const p of ARCHIVED_PROJECTS) {
      assert.ok(line.includes(p.name), `the archived line must still name ${p.name}`);
    }
  });
}

const VALID_LATEST_CHANGE: ProjectLatestChange = {
  date: "2026-12-26",
  label: "Board renders before scripts",
  proof: "https://github.com/Fuuurma/tic-tac-toe/commit/c29be2f825ab55278f616d0a2369a20645992cbb",
};

function syntheticProject(
  id: string,
  latestChange?: ProjectLatestChange,
): HomeProject {
  const project: HomeProject = {
    id,
    name: id,
    category: "Synthetic",
    description: "Synthetic project used to exercise catalogue behavior.",
    status: "Beta",
    href: `/portfolio/${id}`,
    layout: "stacked",
    live: `https://${id}.example.com`,
  };
  if (latestChange) project.latestChange = latestChange;
  return project;
}

test("latest-change entries disappear when any evidence is missing", () => {
  const projects = [
    syntheticProject("no-change"),
    syntheticProject("no-date", { ...VALID_LATEST_CHANGE, date: " " }),
    syntheticProject("no-label", { ...VALID_LATEST_CHANGE, label: " " }),
    syntheticProject("no-proof", { ...VALID_LATEST_CHANGE, proof: " " }),
  ];

  assert.deepEqual([...latestChangeByProjectId(projects).keys()], []);
});

test("latest-change entries disappear when the date is not a real ISO calendar date", () => {
  const projects = [
    "2026-02-31",
    "25-12-2026",
    "2026-13-01",
    "2026-12-32",
  ].map((date, index) =>
    syntheticProject(`invalid-date-${index}`, {
      ...VALID_LATEST_CHANGE,
      date,
    }),
  );

  assert.deepEqual([...latestChangeByProjectId(projects).keys()], []);
});

test("latest-change entries disappear for non-public proof and internal task links", () => {
  const valid = syntheticProject("valid", VALID_LATEST_CHANGE);
  const projects = [
    valid,
    ...[
      "http://example.com/release",
      "/internal/release",
      "https://localhost:3000/release",
      "https://192.168.1.1/release",
      "https://[fd00::1]/release",
      "https://linear.app/furma/issue/FT-LEARN-26",
      "https://furma.atlassian.net/browse/FT-LEARN-26",
      "https://github.com/Fuuurma/furma.tech/issues/26",
      "https://github.com/Fuuurma/furma.tech/pull/26",
    ].map((proof, index) =>
      syntheticProject(`invalid-proof-${index}`, {
        ...VALID_LATEST_CHANGE,
        proof,
      }),
    ),
  ];

  assert.deepEqual([...latestChangeByProjectId(projects).keys()], ["valid"]);
});

test("latest-change proof links deduplicate and archived projects stay out", () => {
  const archived = {
    ...ARCHIVED_PROJECTS[0],
    latestChange: {
      ...VALID_LATEST_CHANGE,
      proof: "https://archived.example.com/release",
    },
  };
  const projects = [
    syntheticProject("first", VALID_LATEST_CHANGE),
    syntheticProject("duplicate", {
      ...VALID_LATEST_CHANGE,
      date: "2026-12-25",
    }),
    archived,
  ];

  const changes = latestChangeByProjectId(projects);

  assert.deepEqual([...changes.keys()], ["first"]);
  assert.deepEqual(changes.get("first"), VALID_LATEST_CHANGE);
});

test(
  "the catalogue keeps its order and statuses while one live project proves its latest change",
  () => {
    assert.deepEqual(
      HOME_PROJECTS.map((project) => ({
        name: project.name,
        status: project.status,
      })),
      [
        { name: "Tic-Tac-Toe", status: "Beta" },
        { name: "Gambit Deck", status: "Beta" },
        { name: "Burned", status: "In Development" },
        { name: "Benxer", status: "In Development" },
        { name: "Triail", status: "In Development" },
        { name: "QArt", status: "Beta" },
        { name: "Bloxs", status: "Prototype" },
        { name: "LinkUp", status: "In Development" },
        { name: "Puta Renfe", status: "Beta" },
      ],
    );

    const ticTacToe = HOME_PROJECTS.find(
      (project) => project.id === "tic-tac-toe",
    );
    assert.ok(
      ticTacToe?.live,
      "the dated change must sit on a public live release",
    );

    const changes = latestChangeByProjectId(ALL_PROJECTS);
    assert.deepEqual(changes.get("tic-tac-toe"), VALID_LATEST_CHANGE);
    for (const project of ARCHIVED_PROJECTS) {
      assert.equal(changes.has(project.id), false, `${project.id} is archived`);
    }
  },
);

