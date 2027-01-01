import type { MetadataRoute } from "next";

/** The shape of a portfolio entry the sitemap needs: an id and a path. */
export interface SitemapProject {
  id: string;
  href: string;
}

/**
 * `lastModified` is left out because no page has a real content date. A build date
 * would change on every deploy, and search engines ignore a field they cannot trust.
 */
export function buildSitemap(
  baseUrl: string,
  projects: SitemapProject[],
): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/portfolio`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/showcase`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  // Archived projects keep their pages for anyone holding a link, but a sitemap entry
  // would advertise them.
  const portfolioPages: MetadataRoute.Sitemap = projects.map((p) => ({
    url: `${baseUrl}${p.href}`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...portfolioPages];
}
