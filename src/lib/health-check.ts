import {
  HOME_PROJECTS,
  validateHomeProjects,
  type HomeProject,
} from "./home-projects.ts";
import { resolveContactProvider } from "./contact-provider.ts";

export interface HealthPayload {
  ok: true;
  status: "ok" | "degraded";
  contactProviderConfigured: boolean;
  advertisedProductCount: number;
  liveProductCount: number;
  catalogueIssues: number;
}

export function buildHealthPayload(
  env: NodeJS.ProcessEnv = process.env,
  projects: readonly HomeProject[] = HOME_PROJECTS,
): HealthPayload {
  const catalogueIssues = validateHomeProjects(projects).length;
  return {
    ok: true,
    status: catalogueIssues === 0 ? "ok" : "degraded",
    contactProviderConfigured: resolveContactProvider(env).configured,
    advertisedProductCount: projects.length,
    liveProductCount: projects.filter((project) => project.live !== undefined).length,
    catalogueIssues,
  };
}

export interface HealthResponse {
  status: 200 | 503;
  body: HealthPayload;
}

export function buildHealthResponse(
  projects: readonly HomeProject[] = HOME_PROJECTS,
  env: NodeJS.ProcessEnv = process.env,
): HealthResponse {
  const body = buildHealthPayload(env, projects);
  return { status: body.status === "ok" ? 200 : 503, body };
}
