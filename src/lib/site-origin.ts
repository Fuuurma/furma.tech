import type { Metadata } from "next";
import {
  STUDIO_DESCRIPTION,
  STUDIO_DESCRIPTION_SHORT,
  STUDIO_FOOTER_LINE,
  STUDIO_KEYWORDS,
  STUDIO_WHO_WE_ARE,
} from "./metadata.ts";

export {
  STUDIO_DESCRIPTION,
  STUDIO_DESCRIPTION_SHORT,
  STUDIO_FOOTER_LINE,
  STUDIO_KEYWORDS,
  STUDIO_WHO_WE_ARE,
};

export const SITE_ORIGIN_ENV = "NEXT_PUBLIC_SITE_ORIGIN";
export const LOCAL_SITE_ORIGIN = "http://127.0.0.1:3080";

type EnvLike = Readonly<Record<string, string | undefined>>;

type PublicSiteOriginResult =
  | { ok: true; origin: string }
  | { ok: false; reason: string };

export function normalizeSiteOrigin(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (
    url.username !== "" ||
    url.password !== "" ||
    url.pathname !== "/" ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    return null;
  }
  return url.origin;
}

function runtimeEnv(): EnvLike {
  return typeof process === "undefined" ? {} : process.env;
}

export function readSiteOrigin(env: EnvLike = runtimeEnv()): string {
  const configured = env[SITE_ORIGIN_ENV];
  if (configured === undefined) return LOCAL_SITE_ORIGIN;
  return normalizeSiteOrigin(configured) ?? LOCAL_SITE_ORIGIN;
}

function parseIpv4(hostname: string): number[] | null {
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) return null;
  const parts = hostname.split(".").map(Number);
  return parts.every((part) => part <= 255) ? parts : null;
}

function isLoopbackOrNonPublicHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return true;
  }
  const ipv4 = parseIpv4(host);
  if (ipv4 !== null) {
    const [first, second] = ipv4;
    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      (first === 198 && (second === 18 || second === 19)) ||
      first >= 224
    );
  }
  const ipv6 = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  if (ipv6 === "::1" || ipv6 === "0:0:0:0:0:0:0:1" || ipv6 === "::") return true;
  return /^(?:f[cd]|fe[89ab])[0-9a-f]*:/i.test(ipv6);
}

export function validatePublicSiteOrigin(
  env: EnvLike = runtimeEnv(),
): PublicSiteOriginResult {
  const configured = env[SITE_ORIGIN_ENV];
  if (configured === undefined || configured.trim() === "") {
    return { ok: false, reason: `${SITE_ORIGIN_ENV} is missing` };
  }
  const origin = normalizeSiteOrigin(configured);
  if (origin === null) {
    return {
      ok: false,
      reason: `${SITE_ORIGIN_ENV} must be an origin only, with no credentials, path, query, or fragment`,
    };
  }
  const url = new URL(origin);
  if (url.protocol !== "https:") {
    return { ok: false, reason: `${SITE_ORIGIN_ENV} must use https` };
  }
  if (isLoopbackOrNonPublicHost(url.hostname)) {
    return {
      ok: false,
      reason: `${SITE_ORIGIN_ENV} must be a public origin, not loopback or a non-public address`,
    };
  }
  return { ok: true, origin };
}

export const SITE_ORIGIN = readSiteOrigin();

interface MetadataProps {
  title?: string;
  description?: string;
  image?: string;
  icons?: string;
  noIndex?: boolean;
  path?: string;
  type?: "website" | "article";
}

export function constructMetadata({
  title = "Furma.tech — Digital Studio",
  description = STUDIO_DESCRIPTION,
  image = getOgImageUrl({ title: "Furma.tech" }),
  icons = "/favicon.ico",
  noIndex = false,
  path,
  type = "website",
}: MetadataProps = {}): Metadata {
  const absoluteImage = image.startsWith("http") ? image : `${SITE_ORIGIN}${image}`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type,
      images: [
        {
          url: absoluteImage,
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
      images: [absoluteImage],
      creator: "@fuuurma",
      site: "@fuuurma",
    },
    icons,
    metadataBase: new URL(SITE_ORIGIN),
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

export function getOgImageUrl({
  title,
  subtitle,
  variant = "default",
}: {
  title: string;
  subtitle?: string;
  variant?: "default" | "product" | "aitlas";
}): string {
  const params = new URLSearchParams({ title });
  if (subtitle) params.set("subtitle", subtitle);
  if (variant !== "default") params.set("variant", variant);
  return `${SITE_ORIGIN}/og?${params.toString()}`;
}
