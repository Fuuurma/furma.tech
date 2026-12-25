import type { MetadataRoute } from "next";
import { HOME_PROJECTS } from "@/lib/home-projects";
import { buildSitemap } from "@/lib/sitemap";
import { SITE_ORIGIN } from "@/lib/site-origin";

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(SITE_ORIGIN, HOME_PROJECTS);
}
