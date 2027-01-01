import { siteOriginHost } from "./site-origin.ts";

export type HeaderReader = {
  get(name: string): string | null | undefined;
};

type OriginHeader =
  | { kind: "absent" }
  | { kind: "invalid" }
  | { kind: "origin"; origin: string; host: string };

function crossSiteFetchMetadata(headers: HeaderReader): boolean {
  const fetchSite = headers.get("sec-fetch-site");
  return (
    fetchSite !== null &&
    fetchSite !== undefined &&
    fetchSite.trim().toLowerCase() === "cross-site"
  );
}

function readOriginHeader(headers: HeaderReader): OriginHeader {
  const originHeader = headers.get("origin");
  if (originHeader === null || originHeader === undefined) {
    return { kind: "absent" };
  }

  const trimmed = originHeader.trim();
  if (trimmed.length === 0 || trimmed.toLowerCase() === "null") {
    return { kind: "invalid" };
  }

  try {
    const url = new URL(trimmed);
    if (url.origin === "null") return { kind: "invalid" };
    return { kind: "origin", origin: url.origin, host: url.host };
  } catch {
    return { kind: "invalid" };
  }
}

function serverActionHost(headers: HeaderReader): string | null {
  const forwarded = headers.get("x-forwarded-host");
  const forwardedHost = forwarded?.split(",", 1)[0]?.trim().toLowerCase();
  if (forwardedHost && forwardedHost === siteOriginHost()) {
    return forwardedHost;
  }

  const host = headers.get("host");
  if (host === null || host === undefined) return null;
  const trimmed = host.trim();
  return trimmed.length === 0 ? null : trimmed.toLowerCase();
}

export function isSameOriginRequest(request: Request): boolean {
  if (crossSiteFetchMetadata(request.headers)) return false;

  const header = readOriginHeader(request.headers);
  if (header.kind !== "origin") return false;

  let requestOrigin: string;
  try {
    requestOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }

  if (requestOrigin === "null") return false;
  return header.origin === requestOrigin;
}

export function isSameOriginServerAction(headers: HeaderReader): boolean {
  if (crossSiteFetchMetadata(headers)) return false;

  const header = readOriginHeader(headers);
  if (header.kind !== "origin") return false;

  const host = serverActionHost(headers);
  return host !== null && header.host.toLowerCase() === host;
}
