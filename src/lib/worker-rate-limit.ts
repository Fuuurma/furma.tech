import { getCloudflareContext } from "@opennextjs/cloudflare";

export interface WorkerRateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export type WorkerRateLimitResolution =
  | { kind: "outside-worker" }
  | { kind: "missing" }
  | { kind: "bound"; binding: WorkerRateLimitBinding };

export interface WorkerRateLimitCheck {
  name: string;
  key: string;
}

export type WorkerRateLimitVerdict = "allowed" | "denied" | "fallback";

export async function resolveWorkerRateLimitBinding(
  name: string,
): Promise<WorkerRateLimitResolution> {
  let candidate: unknown;
  try {
    const context = await getCloudflareContext({ async: true });
    const env: unknown = context.env;
    candidate =
      typeof env === "object" && env !== null
        ? (env as Record<string, unknown>)[name]
        : undefined;
  } catch {
    return { kind: "outside-worker" };
  }
  return isWorkerRateLimitBinding(candidate)
    ? { kind: "bound", binding: candidate }
    : { kind: "missing" };
}

export async function workerRateLimitAllows(
  binding: WorkerRateLimitBinding,
  key: string,
): Promise<boolean> {
  try {
    const result = await binding.limit({ key });
    return result?.success === true;
  } catch {
    return false;
  }
}

export async function checkWorkerRateLimitBindings(
  checks: ReadonlyArray<WorkerRateLimitCheck>,
): Promise<WorkerRateLimitVerdict> {
  const resolutions: WorkerRateLimitResolution[] = [];
  for (const check of checks) {
    resolutions.push(await resolveWorkerRateLimitBinding(check.name));
  }
  if (
    resolutions.every((resolution) => resolution.kind === "outside-worker")
  ) {
    return "fallback";
  }
  const pending: Array<{ binding: WorkerRateLimitBinding; key: string }> = [];
  for (let index = 0; index < checks.length; index += 1) {
    const resolution = resolutions[index];
    if (resolution.kind !== "bound") {
      return "denied";
    }
    pending.push({ binding: resolution.binding, key: checks[index].key });
  }
  for (const { binding, key } of pending) {
    if (!(await workerRateLimitAllows(binding, key))) {
      return "denied";
    }
  }
  return "allowed";
}

function isWorkerRateLimitBinding(
  value: unknown,
): value is WorkerRateLimitBinding {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { limit?: unknown }).limit === "function"
  );
}
