export interface BurnedUsageRow {
  readonly id: string;
  readonly harness: string;
  readonly subscription: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd: number;
}

export const BURNED_USAGE_ROWS: readonly BurnedUsageRow[] = [
  {
    id: "row-claude",
    harness: "claude code",
    subscription: "anthropic",
    model: "opus 4.5",
    inputTokens: 18200,
    outputTokens: 3900,
    costUsd: 0,
  },
  {
    id: "row-devin",
    harness: "devin",
    subscription: "cognition",
    model: "swe-2.1",
    inputTokens: 26400,
    outputTokens: 7200,
    costUsd: 3.84,
  },
  {
    id: "row-codex",
    harness: "codex",
    subscription: "openai",
    model: "gpt-5.2",
    inputTokens: 9800,
    outputTokens: 2100,
    costUsd: 1.16,
  },
];

export const BURNED_EXCLUDED_FIELDS = [
  "prompt text",
  "file paths",
  "repository names",
  "api keys",
] as const;

export interface BurnedPayload {
  readonly kind: "burned-local-illustration";
  readonly totals: {
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly costUsd: number;
  };
  readonly byHarness: readonly {
    readonly harness: string;
    readonly subscription: string;
    readonly model: string;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly costUsd: number;
  }[];
  readonly excluded: readonly string[];
}

export function buildBurnedPayload(
  rows: readonly BurnedUsageRow[],
): BurnedPayload {
  const byHarness = rows.map((row) => ({
    harness: row.harness,
    subscription: row.subscription,
    model: row.model,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    costUsd: row.costUsd,
  }));
  const totals = rows.reduce(
    (sum, row) => ({
      inputTokens: sum.inputTokens + row.inputTokens,
      outputTokens: sum.outputTokens + row.outputTokens,
      costUsd: sum.costUsd + row.costUsd,
    }),
    { inputTokens: 0, outputTokens: 0, costUsd: 0 },
  );
  return {
    kind: "burned-local-illustration",
    totals: {
      inputTokens: totals.inputTokens,
      outputTokens: totals.outputTokens,
      costUsd: Number(totals.costUsd.toFixed(2)),
    },
    byHarness,
    excluded: BURNED_EXCLUDED_FIELDS,
  };
}

export function formatBurnedPayload(payload: BurnedPayload): string {
  return JSON.stringify(payload, null, 2);
}
