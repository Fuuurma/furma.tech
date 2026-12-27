import type { MetadataRoute } from "next";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { buildSitemap } from "@/lib/sitemap";
import { siteOrigin } from "@/lib/site-origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = siteOrigin();
  return baseUrl === null ? [] : buildSitemap(baseUrl, HOME_PROJECTS);
}
