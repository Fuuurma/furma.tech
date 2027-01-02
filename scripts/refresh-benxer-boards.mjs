#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DEFAULT_OUT = join(ROOT, "src/components/peek/benxer-boards.ts");

const LABS = ["openai", "google", "anthropic"];
const AREAS = ["overall", "coding", "agents"];
const POOL_SIZE = 20;
const ROWS_PER_BOARD = 6;

const COL = { name: 1, lab: 2, cost: 5, seconds: 6, score: 7 };

const BOARD_META = [
  {
    id: "overall",
    label: "Overall",
    measure: "Benxer Index, out of 100",
    area: "overall",
    kind: "score",
  },
  {
    id: "coding",
    label: "Coding",
    measure: "Coding score, out of 100",
    area: "coding",
    kind: "score",
  },
  {
    id: "agents",
    label: "Agents",
    measure: "Agents score, out of 100",
    area: "agents",
    kind: "score",
  },
  {
    id: "cost",
    label: "Low cost",
    measure: "Cost per task, shorter is better",
    kind: "cost",
  },
  {
    id: "time",
    label: "Speed",
    measure: "Time per task, shorter is better",
    kind: "time",
  },
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const round2 = (value) => Math.round(value * 100) / 100;
const round1 = (value) => Math.round(value * 10) / 10;

export function formatCapturedOn(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (match === null) throw new Error(`not an ISO date: ${isoDate}`);
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

function rankingsUrl(from, area) {
  const base = from.replace(/\/+$/, "");
  const root = base.endsWith("/api/v1/rankings")
    ? base
    : `${base}/api/v1/rankings`;
  return `${root}?area=${area}`;
}

async function fetchRankings(from, area) {
  const response = await fetch(rankingsUrl(from, area), {
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`rankings area "${area}" failed: HTTP ${response.status}`);
  }
  const page = await response.json();
  if (page === null || typeof page !== "object") {
    throw new Error(`rankings area "${area}" returned no JSON object`);
  }
  return page;
}

export function boardsFromPages(pages) {
  for (const area of AREAS) {
    const page = pages[area];
    if (page === null || typeof page !== "object" || !Array.isArray(page.rows)) {
      throw new Error(`rankings area "${area}" returned no rows`);
    }
    if (page.area !== area) {
      throw new Error(`rankings area "${area}" answered as "${page.area}"`);
    }
    if (
      typeof page.updatedOn !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(page.updatedOn)
    ) {
      throw new Error(`rankings area "${area}" returned no updatedOn date`);
    }
    for (const row of page.rows) {
      if (!Array.isArray(row) || row.length < 8) {
        throw new Error(`rankings area "${area}" returned a malformed row`);
      }
    }
  }
  const dates = new Set(AREAS.map((area) => pages[area].updatedOn));
  if (dates.size !== 1) {
    throw new Error(
      `rankings areas disagree on updatedOn: ${AREAS.map(
        (area) => `${area}=${pages[area].updatedOn}`,
      ).join(" ")}`,
    );
  }
  const capturedOn = formatCapturedOn([...dates][0]);

  const pool = pages.overall.rows
    .filter((row) => LABS.includes(row[COL.lab]))
    .slice(0, POOL_SIZE);
  const costRows = pool.filter(
    (row) => typeof row[COL.cost] === "number" && Number.isFinite(row[COL.cost]),
  );
  const timeRows = pool.filter(
    (row) =>
      typeof row[COL.seconds] === "number" && Number.isFinite(row[COL.seconds]),
  );
  if (costRows.length < ROWS_PER_BOARD) {
    throw new Error(
      `board "cost" came back short: ${costRows.length} of ${ROWS_PER_BOARD} rows have a cost`,
    );
  }
  if (timeRows.length < ROWS_PER_BOARD) {
    throw new Error(
      `board "time" came back short: ${timeRows.length} of ${ROWS_PER_BOARD} rows have a time`,
    );
  }
  const maxCost = Math.max(...costRows.map((row) => row[COL.cost]));
  const maxSeconds = Math.max(...timeRows.map((row) => row[COL.seconds]));
  if (!(maxCost > 0) || !(maxSeconds > 0)) {
    throw new Error("rankings returned a non-positive cost or time");
  }

  const scoreBoard = (area) => {
    const rows = pages[area].rows
      .filter((row) => LABS.includes(row[COL.lab]))
      .slice(0, ROWS_PER_BOARD);
    if (rows.length < ROWS_PER_BOARD) {
      throw new Error(
        `board "${area}" came back short: ${rows.length} of ${ROWS_PER_BOARD} rows`,
      );
    }
    const scored = rows.map((row) => {
      const score = row[COL.score];
      if (typeof score !== "number" || !Number.isFinite(score)) {
        throw new Error(`board "${area}" row "${row[COL.name]}" has no score`);
      }
      return { row, score };
    });
    for (let index = 1; index < scored.length; index += 1) {
      if (scored[index - 1].score < scored[index].score) {
        throw new Error(`board "${area}" rows are not in score order`);
      }
    }
    return scored.map(({ row, score }) => [
      row[COL.name],
      row[COL.lab],
      round1(round2(score)).toFixed(1),
      round2(score),
    ]);
  };

  const boards = BOARD_META.map((meta) => {
    if (meta.kind === "score") {
      return {
        id: meta.id,
        label: meta.label,
        measure: meta.measure,
        rows: scoreBoard(meta.area),
      };
    }
    if (meta.kind === "cost") {
      const rows = [...costRows]
        .sort((a, b) => a[COL.cost] - b[COL.cost])
        .slice(0, ROWS_PER_BOARD);
      return {
        id: meta.id,
        label: meta.label,
        measure: meta.measure,
        rows: rows.map((row) => [
          row[COL.name],
          row[COL.lab],
          `$${row[COL.cost].toFixed(2)}`,
          round2((row[COL.cost] / maxCost) * 100),
        ]),
      };
    }
    const rows = [...timeRows]
      .sort((a, b) => a[COL.seconds] - b[COL.seconds])
      .slice(0, ROWS_PER_BOARD);
    return {
      id: meta.id,
      label: meta.label,
      measure: meta.measure,
      rows: rows.map((row) => [
        row[COL.name],
        row[COL.lab],
        `${Math.round(row[COL.seconds] / 60)} min`,
        round2((row[COL.seconds] / maxSeconds) * 100),
      ]),
    };
  });
  return { capturedOn, boards };
}

export function serializeBoards({ capturedOn, boards }) {
  const lines = [
    'export type Lab = "openai" | "google" | "anthropic";',
    "export type BoardRow = readonly [model: string, lab: Lab, value: string, bar: number];",
    "",
    `export const CAPTURED_ON = ${JSON.stringify(capturedOn)};`,
    "",
    "export const BOARDS: readonly {",
    "  id: string;",
    "  label: string;",
    "  measure: string;",
    "  rows: readonly BoardRow[];",
    "}[] = [",
  ];
  for (const board of boards) {
    lines.push(
      "  {",
      `    id: ${JSON.stringify(board.id)},`,
      `    label: ${JSON.stringify(board.label)},`,
      `    measure: ${JSON.stringify(board.measure)},`,
      "    rows: [",
    );
    for (const [name, lab, value, bar] of board.rows) {
      lines.push(
        `      [${JSON.stringify(name)}, ${JSON.stringify(lab)}, ${JSON.stringify(value)}, ${bar}],`,
      );
    }
    lines.push("    ],", "  },");
  }
  lines.push("];");
  return lines.join("\n") + "\n";
}

export async function refresh(from, outPath = DEFAULT_OUT) {
  const pages = {};
  for (const area of AREAS) {
    pages[area] = await fetchRankings(from, area);
  }
  writeFileSync(outPath, serializeBoards(boardsFromPages(pages)));
}

function parseArgs(argv) {
  const args = { from: undefined, out: undefined };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--from" || arg === "--out") {
      const value = argv[index + 1];
      if (value === undefined) throw new Error(`${arg} needs a value`);
      if (arg === "--from") args.from = value;
      else args.out = value;
      index += 1;
    } else if (arg.startsWith("--from=")) {
      args.from = arg.slice("--from=".length);
    } else if (arg.startsWith("--out=")) {
      args.out = arg.slice("--out=".length);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return args;
}

async function main(argv) {
  try {
    const args = parseArgs(argv);
    if (!args.from) {
      throw new Error(
        "usage: node scripts/refresh-benxer-boards.mjs --from <url> [--out <path>]",
      );
    }
    const out = args.out ?? DEFAULT_OUT;
    await refresh(args.from, out);
    console.log(`wrote ${out}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
