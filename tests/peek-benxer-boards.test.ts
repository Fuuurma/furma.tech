import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { BOARDS } from "../src/components/peek/benxer-boards.ts";
import {
  boardsFromPages,
  formatCapturedOn,
  refresh,
} from "../scripts/refresh-benxer-boards.mjs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Benxer ranks real models, dated, in order, from a zero baseline", () => {
  const scene = read("src/components/peek/scenes/WeighScene.tsx");
  assert.match(scene, /Published results in Benxer, \{CAPTURED_ON\}/);
  for (const { id, rows } of BOARDS) {
    const lowWins = id === "cost" || id === "time";
    rows.forEach(([model, lab, value, bar], index) => {
      assert.ok(existsSync(`public/peek/labs/${lab}.svg`));
      if (!lowWins) assert.equal(Number(value), Math.round(bar * 10) / 10 || bar, model);
      if (index === 0) return;
      const before = rows[index - 1][3];
      assert.ok(lowWins ? before <= bar : before >= bar, `${id}: ${model}`);
    });
  }
  assert.equal(new Set(BOARDS.map(({ rows }) => rows[0][0])).size, BOARDS.length);
});

const RANKINGS_FIXTURE = {
  overall: {
    area: "overall",
    updatedOn: "2027-01-02",
    rows: [
      ["gpt-6-3-astra", "GPT-6.3 Astra", "openai", false, "2026-12-11", 2.67, 736, 85.50622422072357, 23, 0.484383753501401],
      ["gemini-4-neon", "Gemini 4 Neon", "google", false, "2026-11-18", 2.61, 907, 85.37999419720194, 26, 0.5422268907563028],
      ["gemini-4-carbon", "Gemini 4 Carbon", "google", false, "2026-11-10", 2.35, 1120, 82.88858080671032, 22, 0.49516806722689105],
      ["claude-fable-5-2", "Claude Fable 5.2", "anthropic", false, "2026-11-09", 7.14, 1120, 80.65387579400505, 24, 0.5530112044817931],
      ["claude-opus-5-6", "Claude Opus 5.6", "anthropic", false, "2026-12-21", 2.22, 709, 77.94128140276923, 19, 0.41092436974789953],
      ["gpt-6-astra", "GPT-6 Astra", "openai", false, "2026-09-04", 3.63, 787, 76.96439289781617, 34, 0.7401960784313727],
      ["gemini-4-argon", "Gemini 4 Argon", "google", false, "2026-10-13", 2.52, 822, 76.72497391360936, 33, 0.7135154061624651],
      ["claude-opus-5-5", "Claude Opus 5.5", "anthropic", false, "2026-09-22", 3.37, 1280, 76.06779284554483, 37, 0.7625350140056024],
      ["gpt-6-2-astra", "GPT-6.2 Astra", "openai", false, "2026-11-17", 1.96, 765, 76.00530424972278, 24, 0.4983893557422972],
      ["gemini-4-hydrogen", "Gemini 4 Hydrogen", "google", false, "2026-11-12", 1.45, 653, 75.6821274641035, 20, 0.5039915966386559],
      ["gemini-4-helium", "Gemini 4 Helium", "google", false, "2026-12-18", 0.734, 416, 73.60430548507574, 15, 0.3317226890756306],
      ["claude-sonnet-5-6", "Claude Sonnet 5.6", "anthropic", false, "2026-12-21", 1.17, 533, 72.68084269067528, 17, 0.38886554621848773],
      ["gpt-6-2-sol", "GPT-6.2 Sol", "openai", false, "2026-11-17", 0.524, 626, 72.2775230749341, 25, 0.5170168067226895],
      ["muse-wonder-full", "Muse Wonder Full", "meta", false, null, 2.18, 1310, 71.56408075338261, 15, 0.30504201680672294],
      ["claude-sonnet-5-5", "Claude Sonnet 5.5", "anthropic", false, "2026-09-28", 3.06, 1460, 71.30638892202346, 30, 0.6742997198879556],
      ["claude-fable-5-1", "Claude Fable 5.1", "anthropic", false, "2026-09-01", 5.16, 960, 70.64830178463411, 35, 0.756652661064426],
      ["gpt-6-1-sol", "GPT-6.1 Sol", "openai", false, "2026-09-29", 0.582, 730, 68.80168937948515, 34, 0.649089635854342],
      ["claude-opus-5", "Claude Opus 5", "anthropic", false, "2026-07-24", 3.69, 899, 68.52785760769049, 35, 0.7640056022408965],
      ["muse-wonder-1", "Muse Wonder 1", "meta", false, "2026-10-12", 1.9, 685, 65.54866942423648, 25, 0.5796918767507007],
      ["gpt-6-sol", "GPT-6 Sol", "openai", false, "2026-09-22", 0.967, 556, 65.50354848667192, 28, 0.5895658263305326],
      ["gpt-5-6-sol", "GPT-5.6 Sol", "openai", false, "2026-07-09", 2.56, 728, 62.874285442783325, 35, 0.7829131652661065],
      ["claude-fable-5", "Claude Fable 5", "anthropic", false, "2026-06-07", 5.8, 861, 62.71727244495189, 27, 0.5547619047619051],
    ],
  },
  coding: {
    area: "coding",
    updatedOn: "2027-01-02",
    rows: [
      ["claude-fable-5-2", "Claude Fable 5.2", "anthropic", false, "2026-11-09", 21.5, 4620, 77.50529829177881, 5, 0.7142857142857143],
      ["gpt-6-3-astra", "GPT-6.3 Astra", "openai", false, "2026-12-11", 5.88, 1900, 75.93776336905111, 5, 0.7142857142857143],
      ["claude-opus-5-6", "Claude Opus 5.6", "anthropic", false, "2026-12-21", 3.87, null, 73.84120369913359, 3, 0.4285714285714285],
      ["claude-opus-5-5", "Claude Opus 5.5", "anthropic", false, "2026-09-22", 15.8, 4390, 73.38167911545608, 6, 0.8571428571428571],
      ["gpt-6-2-astra", "GPT-6.2 Astra", "openai", false, "2026-11-17", 7.78, null, 72.67388622390038, 4, 0.5714285714285714],
      ["gemini-4-neon", "Gemini 4 Neon", "google", false, "2026-11-18", 7.99, 3080, 72.1798266640262, 5, 0.7142857142857143],
      ["claude-sonnet-5-6", "Claude Sonnet 5.6", "anthropic", false, "2026-12-21", 2.63, null, 71.58244525620472, 3, 0.4285714285714285],
    ],
  },
  agents: {
    area: "agents",
    updatedOn: "2027-01-02",
    rows: [
      ["gemini-4-neon", "Gemini 4 Neon", "google", false, "2026-11-18", null, null, 87.85340425994379, 2, 0.5],
      ["gemini-4-carbon", "Gemini 4 Carbon", "google", false, "2026-11-10", 3.3, 2440, 84.89339055714436, 3, 0.75],
      ["gemini-4-hydrogen", "Gemini 4 Hydrogen", "google", false, "2026-11-12", 1.98, 2590, 80.12832659456794, 3, 0.75],
      ["gpt-6-2-astra", "GPT-6.2 Astra", "openai", false, "2026-11-17", 1.68, 454, 79.6745439660838, 2, 0.5],
      ["gpt-6-astra", "GPT-6 Astra", "openai", false, "2026-09-04", 4.17, 1250, 77.61016426123476, 3, 0.75],
      ["gemini-4-argon", "Gemini 4 Argon", "google", false, "2026-10-13", 2.97, 1360, 77.29718383222848, 3, 0.75],
      ["gpt-6-3-astra", "GPT-6.3 Astra", "openai", false, "2026-12-11", null, 508, 76.03133919171212, 1, 0.25],
    ],
  },
};

const EXPECTED_BOARDS = {
  capturedOn: "2 January 2027",
  boards: [
    {
      id: "overall",
      label: "Overall",
      measure: "Benxer Index, out of 100",
      rows: [
        ["GPT-6.3 Astra", "openai", "85.5", 85.51],
        ["Gemini 4 Neon", "google", "85.4", 85.38],
        ["Gemini 4 Carbon", "google", "82.9", 82.89],
        ["Claude Fable 5.2", "anthropic", "80.7", 80.65],
        ["Claude Opus 5.6", "anthropic", "77.9", 77.94],
        ["GPT-6 Astra", "openai", "77.0", 76.96],
      ],
    },
    {
      id: "coding",
      label: "Coding",
      measure: "Coding score, out of 100",
      rows: [
        ["Claude Fable 5.2", "anthropic", "77.5", 77.51],
        ["GPT-6.3 Astra", "openai", "75.9", 75.94],
        ["Claude Opus 5.6", "anthropic", "73.8", 73.84],
        ["Claude Opus 5.5", "anthropic", "73.4", 73.38],
        ["GPT-6.2 Astra", "openai", "72.7", 72.67],
        ["Gemini 4 Neon", "google", "72.2", 72.18],
      ],
    },
    {
      id: "agents",
      label: "Agents",
      measure: "Agents score, out of 100",
      rows: [
        ["Gemini 4 Neon", "google", "87.9", 87.85],
        ["Gemini 4 Carbon", "google", "84.9", 84.89],
        ["Gemini 4 Hydrogen", "google", "80.1", 80.13],
        ["GPT-6.2 Astra", "openai", "79.7", 79.67],
        ["GPT-6 Astra", "openai", "77.6", 77.61],
        ["Gemini 4 Argon", "google", "77.3", 77.3],
      ],
    },
    {
      id: "cost",
      label: "Low cost",
      measure: "Cost per task, shorter is better",
      rows: [
        ["GPT-6.2 Sol", "openai", "$0.52", 7.34],
        ["GPT-6.1 Sol", "openai", "$0.58", 8.15],
        ["Gemini 4 Helium", "google", "$0.73", 10.28],
        ["GPT-6 Sol", "openai", "$0.97", 13.54],
        ["Claude Sonnet 5.6", "anthropic", "$1.17", 16.39],
        ["Gemini 4 Hydrogen", "google", "$1.45", 20.31],
      ],
    },
    {
      id: "time",
      label: "Speed",
      measure: "Time per task, shorter is better",
      rows: [
        ["Gemini 4 Helium", "google", "7 min", 28.49],
        ["Claude Sonnet 5.6", "anthropic", "9 min", 36.51],
        ["GPT-6 Sol", "openai", "9 min", 38.08],
        ["GPT-6.2 Sol", "openai", "10 min", 42.88],
        ["Gemini 4 Hydrogen", "google", "11 min", 44.73],
        ["Claude Opus 5.6", "anthropic", "12 min", 48.56],
      ],
    },
  ],
};

const EXPECTED_BOARDS_FILE = `export type Lab = "openai" | "google" | "anthropic";
export type BoardRow = readonly [model: string, lab: Lab, value: string, bar: number];

export const CAPTURED_ON = "2 January 2027";

export const BOARDS: readonly {
  id: string;
  label: string;
  measure: string;
  rows: readonly BoardRow[];
}[] = [
  {
    id: "overall",
    label: "Overall",
    measure: "Benxer Index, out of 100",
    rows: [
      ["GPT-6.3 Astra", "openai", "85.5", 85.51],
      ["Gemini 4 Neon", "google", "85.4", 85.38],
      ["Gemini 4 Carbon", "google", "82.9", 82.89],
      ["Claude Fable 5.2", "anthropic", "80.7", 80.65],
      ["Claude Opus 5.6", "anthropic", "77.9", 77.94],
      ["GPT-6 Astra", "openai", "77.0", 76.96],
    ],
  },
  {
    id: "coding",
    label: "Coding",
    measure: "Coding score, out of 100",
    rows: [
      ["Claude Fable 5.2", "anthropic", "77.5", 77.51],
      ["GPT-6.3 Astra", "openai", "75.9", 75.94],
      ["Claude Opus 5.6", "anthropic", "73.8", 73.84],
      ["Claude Opus 5.5", "anthropic", "73.4", 73.38],
      ["GPT-6.2 Astra", "openai", "72.7", 72.67],
      ["Gemini 4 Neon", "google", "72.2", 72.18],
    ],
  },
  {
    id: "agents",
    label: "Agents",
    measure: "Agents score, out of 100",
    rows: [
      ["Gemini 4 Neon", "google", "87.9", 87.85],
      ["Gemini 4 Carbon", "google", "84.9", 84.89],
      ["Gemini 4 Hydrogen", "google", "80.1", 80.13],
      ["GPT-6.2 Astra", "openai", "79.7", 79.67],
      ["GPT-6 Astra", "openai", "77.6", 77.61],
      ["Gemini 4 Argon", "google", "77.3", 77.3],
    ],
  },
  {
    id: "cost",
    label: "Low cost",
    measure: "Cost per task, shorter is better",
    rows: [
      ["GPT-6.2 Sol", "openai", "$0.52", 7.34],
      ["GPT-6.1 Sol", "openai", "$0.58", 8.15],
      ["Gemini 4 Helium", "google", "$0.73", 10.28],
      ["GPT-6 Sol", "openai", "$0.97", 13.54],
      ["Claude Sonnet 5.6", "anthropic", "$1.17", 16.39],
      ["Gemini 4 Hydrogen", "google", "$1.45", 20.31],
    ],
  },
  {
    id: "time",
    label: "Speed",
    measure: "Time per task, shorter is better",
    rows: [
      ["Gemini 4 Helium", "google", "7 min", 28.49],
      ["Claude Sonnet 5.6", "anthropic", "9 min", 36.51],
      ["GPT-6 Sol", "openai", "9 min", 38.08],
      ["GPT-6.2 Sol", "openai", "10 min", 42.88],
      ["Gemini 4 Hydrogen", "google", "11 min", 44.73],
      ["Claude Opus 5.6", "anthropic", "12 min", 48.56],
    ],
  },
];
`;

async function serveRankings(
  pages: Record<string, unknown>,
  run: (origin: string) => Promise<void>,
): Promise<void> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "", "http://127.0.0.1");
    const page = pages[url.searchParams.get("area") ?? ""];
    res.writeHead(page === undefined ? 400 : 200, { "content-type": "application/json" });
    res.end(JSON.stringify(page === undefined ? { error: "Unknown area" } : page));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const boardsOut = () =>
  fileURLToPath(new URL(`./.refresh-boards-${process.pid}.ts`, import.meta.url));

test("the refresh command derives all five Benxer boards from a rankings response", () => {
  assert.deepEqual(boardsFromPages(RANKINGS_FIXTURE), EXPECTED_BOARDS);
  assert.equal(formatCapturedOn("2026-12-28"), "28 December 2026");
});

test("the refresh command writes the boards file and repeats it identically", async () => {
  const out = boardsOut();
  try {
    await serveRankings(RANKINGS_FIXTURE, async (origin) => {
      await refresh(origin, out);
      const first = readFileSync(out, "utf8");
      assert.equal(first, EXPECTED_BOARDS_FILE);
      await refresh(origin, out);
      assert.equal(readFileSync(out, "utf8"), first);
    });
  } finally {
    rmSync(out, { force: true });
  }
});

test("the refresh command changes nothing when a board comes back short", async () => {
  const out = boardsOut();
  writeFileSync(out, "sentinel\n");
  const short = {
    ...RANKINGS_FIXTURE,
    coding: {
      ...RANKINGS_FIXTURE.coding,
      rows: RANKINGS_FIXTURE.coding.rows.slice(0, 3),
    },
  };
  try {
    await serveRankings(short, async (origin) => {
      await assert.rejects(refresh(origin, out), /coding/);
    });
    assert.equal(readFileSync(out, "utf8"), "sentinel\n");
  } finally {
    rmSync(out, { force: true });
  }
});

test("the refresh command refuses a board without a score, out of order, or on a disagreeing date", () => {
  const noScore = {
    ...RANKINGS_FIXTURE,
    overall: {
      ...RANKINGS_FIXTURE.overall,
      rows: RANKINGS_FIXTURE.overall.rows.map((row, index) =>
        index === 0 ? [...row.slice(0, 7), null, row[8], row[9]] : row,
      ),
    },
  };
  assert.throws(() => boardsFromPages(noScore), /overall.*no score/);
  const unordered = {
    ...RANKINGS_FIXTURE,
    coding: {
      ...RANKINGS_FIXTURE.coding,
      rows: [
        ...RANKINGS_FIXTURE.coding.rows.slice(0, 6).reverse(),
        ...RANKINGS_FIXTURE.coding.rows.slice(6),
      ],
    },
  };
  assert.throws(() => boardsFromPages(unordered), /coding.*order/);
  const disagreeing = {
    ...RANKINGS_FIXTURE,
    agents: { ...RANKINGS_FIXTURE.agents, updatedOn: "2027-01-03" },
  };
  assert.throws(() => boardsFromPages(disagreeing), /disagree/);
});

test("the refresh command ranks cost and speed inside the twenty best overall models", () => {
  const rows = Array.from({ length: 21 }, (_, index) => [
    `model-${index + 1}`,
    `Model ${index + 1}`,
    "openai",
    false,
    null,
    index === 20 ? 0.01 : index + 1,
    1000 - (index + 1) * 10,
    100 - index,
    1,
    1,
  ]);
  const result = boardsFromPages({
    overall: { area: "overall", updatedOn: "2027-01-02", rows },
    coding: { area: "coding", updatedOn: "2027-01-02", rows: rows.slice(0, 6) },
    agents: { area: "agents", updatedOn: "2027-01-02", rows: rows.slice(0, 6) },
  });
  const cost = result.boards.find((board) => board.id === "cost");
  const time = result.boards.find((board) => board.id === "time");
  assert.equal(cost?.rows[0]?.[0], "Model 1");
  assert.equal(time?.rows[0]?.[0], "Model 20");
});

test("the Benxer peek reads its boards from the static module with no request to Benxer", () => {
  for (const path of [
    "src/components/peek/benxer-boards.ts",
    "src/components/peek/scenes/WeighScene.tsx",
  ]) {
    assert.doesNotMatch(read(path), /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/, path);
  }
});

