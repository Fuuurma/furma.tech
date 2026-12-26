import { HOME_PROJECTS } from "@/lib/home-projects";
import { buildLlmsTxt } from "@/lib/llms-txt";
import { portfolioExampleFor } from "@/lib/portfolio-examples";
import { siteOrigin } from "@/lib/site-origin";

export function GET(): Response {
  return new Response(
    buildLlmsTxt(siteOrigin() ?? "", HOME_PROJECTS, portfolioExampleFor),
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control":
          "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600",
      },
    },
  );
}
