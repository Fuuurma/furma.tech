import { buildStudioCatalogue } from "@/lib/studio-catalogue";

export function GET(): Response {
  return Response.json(buildStudioCatalogue(), {
    headers: {
      "Cache-Control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600",
    },
  });
}
