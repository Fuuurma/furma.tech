import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { AnalyticsDataPoint } from "./analytics-events.ts";

const EVENT_DATASET = "FURMA_EVENTS";

export interface EventDataset {
  writeDataPoint(point: AnalyticsDataPoint): void;
}

export function isEventDataset(value: unknown): value is EventDataset {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { writeDataPoint?: unknown }).writeDataPoint === "function"
  );
}

export type EventDatasetResolution =
  | { kind: "outside-worker" }
  | { kind: "missing" }
  | { kind: "bound"; dataset: EventDataset };

export async function resolveEventDataset(): Promise<EventDatasetResolution> {
  let env: unknown;
  try {
    const context = await getCloudflareContext({ async: true });
    env = context.env;
  } catch {
    return { kind: "outside-worker" };
  }
  try {
    const candidate =
      typeof env === "object" && env !== null
        ? (env as Record<string, unknown>)[EVENT_DATASET]
        : undefined;
    return isEventDataset(candidate)
      ? { kind: "bound", dataset: candidate }
      : { kind: "missing" };
  } catch {
    return { kind: "missing" };
  }
}
