import type { Metadata } from "next";
import { siteOrigin } from "./site-origin.ts";

export const STUDIO_DESCRIPTION =
  "Furma's own Products: games, tools, and civic tech. Two playable betas, others in development. Estonian OÜ.";
export const STUDIO_DESCRIPTION_SHORT =
  "Furma's own Products: games, tools and civic tech.";
export const STUDIO_FOOTER_LINE =
  "Furma's own Products — games, tools and civic tech.";
export const STUDIO_WHO_WE_ARE =
  "Furma's own Products across games, tools and civic tech.";
export const STUDIO_KEYWORDS: string[] = [
  "digital studio",
  "games",
  "tools",
  "civic tech",
  "bootstrapped",
  "Estonia",
  "Sitges",
];

interface MetadataProps {
  title?: string;
  description?: string;
  image?: string;
  icons?: string;
  noIndex?: boolean;
  path?: string;
  type?: 'website' | 'article';
}

export function constructMetadata({
  title = "Furma.tech — Furma's own products",
  description = STUDIO_DESCRIPTION,
  image = getOgImageUrl({ title: "Furma.tech" }),
  icons = "/favicon.ico",
  noIndex = false,
  path,
  type = 'website',
}: MetadataProps = {}): Metadata {
  const origin = siteOrigin();
  const imageUrl = image.startsWith("http") ? image : `${origin ?? ""}${image}`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      locale: "en_US",
      siteName: "Furma.tech",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
      creator: "@fuuurma",
      site: "@fuuurma",
    },
    icons,
    metadataBase: origin === null ? null : new URL(origin),
    ...(path && {
      alternates: {
        canonical: path,
      },
    }),
    ...(noIndex && {
      robots: {
        index: false,
        follow: false,
      },
    }),
  };
}

/**
 * Open Graph image URL.
 *
 * Points at the dynamic `/og` PNG route (`src/app/og/route.tsx`) — SVG OG
 * images are not rendered by Facebook/X/LinkedIn crawlers, so the route
 * renders the branded card as a real PNG via ImageResponse.
 */
export function getOgImageUrl({
  title,
  subtitle,
  variant = "default",
}: {
  title: string;
  subtitle?: string;
  variant?: "default" | "product" | "aitlas" | "route";
}): string {
  const params = new URLSearchParams({ title });
  if (subtitle) params.set("subtitle", subtitle);
  if (variant !== "default") params.set("variant", variant);
  return `${siteOrigin() ?? ""}/og?${params.toString()}`;
}
