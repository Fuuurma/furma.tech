import { renderStudioCatalogueMarkdown } from "@/lib/studio-catalogue";

export function GET(): Response {
  return new Response(renderStudioCatalogueMarkdown(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600",
    },
  });
}
