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

type WorkerRateLimitEnvironment =
  | { kind: "outside-worker" }
  | { kind: "inside-worker"; env: unknown };

async function resolveWorkerRateLimitEnvironment(): Promise<WorkerRateLimitEnvironment> {
  try {
    const context = await getCloudflareContext({ async: true });
    return { kind: "inside-worker", env: context.env };
  } catch {
    return { kind: "outside-worker" };
  }
}

function resolveWorkerRateLimitBindingFromEnvironment(
  environment: WorkerRateLimitEnvironment,
  name: string,
): WorkerRateLimitResolution {
  if (environment.kind === "outside-worker") {
    return { kind: "outside-worker" };
  }
  let candidate: unknown;
  try {
    candidate =
      typeof environment.env === "object" && environment.env !== null
        ? Reflect.get(environment.env, name)
        : undefined;
  } catch {
    return { kind: "outside-worker" };
  }
  return isWorkerRateLimitBinding(candidate)
    ? { kind: "bound", binding: candidate }
    : { kind: "missing" };
}

async function resolveWorkerRateLimitBindings(
  checks: ReadonlyArray<WorkerRateLimitCheck>,
): Promise<WorkerRateLimitResolution[]> {
  if (checks.length === 0) {
    return [];
  }
  const environmentPromise = resolveWorkerRateLimitEnvironment();
  return Promise.all(
    checks.map((check) =>
      environmentPromise.then((environment) =>
        resolveWorkerRateLimitBindingFromEnvironment(environment, check.name),
      ),
    ),
  );
}

export async function resolveWorkerRateLimitBinding(
  name: string,
): Promise<WorkerRateLimitResolution> {
  const environment = await resolveWorkerRateLimitEnvironment();
  return resolveWorkerRateLimitBindingFromEnvironment(environment, name);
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
  const resolutions = await resolveWorkerRateLimitBindings(checks);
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
  const outcomes = await Promise.all(
    pending.map(({ binding, key }) => workerRateLimitAllows(binding, key)),
  );
  return outcomes.every(Boolean) ? "allowed" : "denied";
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
