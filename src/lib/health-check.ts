import {
  HOME_PROJECTS,
  validateHomeProjects,
  type HomeProject,
} from "./home-projects.ts";
import { resolveContactProvider } from "./contact-provider.ts";

export type EventsDatasetState = "bound" | "missing" | "outside-worker";

export interface HealthPayload {
  ok: true;
  status: "ok" | "degraded";
  contactProviderConfigured: boolean;
  advertisedProductCount: number;
  liveProductCount: number;
  catalogueIssues: number;
  eventsDataset: EventsDatasetState;
}

export function buildHealthPayload(
  env: NodeJS.ProcessEnv = process.env,
  projects: readonly HomeProject[] = HOME_PROJECTS,
  eventsDataset: EventsDatasetState = "outside-worker",
): HealthPayload {
  const catalogueIssues = validateHomeProjects(projects).length;
  const degraded = catalogueIssues > 0 || eventsDataset === "missing";
  return {
    ok: true,
    status: degraded ? "degraded" : "ok",
    contactProviderConfigured: resolveContactProvider(env).configured,
    advertisedProductCount: projects.length,
    liveProductCount: projects.filter((project) => project.live !== undefined).length,
    catalogueIssues,
    eventsDataset,
  };
}

export interface HealthResponse {
  status: 200 | 503;
  body: HealthPayload;
}

export function buildHealthResponse(
  projects: readonly HomeProject[] = HOME_PROJECTS,
  env: NodeJS.ProcessEnv = process.env,
  eventsDataset: EventsDatasetState = "outside-worker",
): HealthResponse {
  const body = buildHealthPayload(env, projects, eventsDataset);
  return { status: body.status === "ok" ? 200 : 503, body };
}
