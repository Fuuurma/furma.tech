import { HOME_PROJECTS } from "./home-projects.ts";
import { resolveContactProvider } from "./contact-provider.ts";

export interface HealthPayload {
  ok: true;
  status: "ok";
  contactProviderConfigured: boolean;
  advertisedProductCount: number;
}

export function buildHealthPayload(
  env: NodeJS.ProcessEnv = process.env,
): HealthPayload {
  return {
    ok: true,
    status: "ok",
    contactProviderConfigured: resolveContactProvider(env).configured,
    advertisedProductCount: HOME_PROJECTS.length,
  };
}
