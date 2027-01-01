export const SITE_ORIGIN_ENV = "NEXT_PUBLIC_SITE_ORIGIN";

type SiteOriginValidation =
  | { ok: true; origin: string }
  | {
      ok: false;
      reason: "missing" | "invalid" | "not-https" | "not-origin" | "loopback";
    };

function parseIpv6Parts(input: string): number[] | null {
  let value = input.toLowerCase();
  const lastColon = value.lastIndexOf(":");
  if (value.includes(".")) {
    if (lastColon === -1) return null;
    const ipv4 = value.slice(lastColon + 1).split(".");
    if (ipv4.length !== 4) return null;
    const octets = ipv4.map((part) => {
      if (!/^\d{1,3}$/.test(part)) return Number.NaN;
      return Number(part);
    });
    if (octets.some((part) => part > 255)) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    value = `${value.slice(0, lastColon)}:${high}:${low}`;
  }
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const parseHalf = (half: string) => {
    if (half === "") return [];
    const parts = half.split(":");
    if (parts.some((part) => !/^[0-9a-f]{1,4}$/.test(part))) return null;
    return parts.map((part) => Number.parseInt(part, 16));
  };
  const head = parseHalf(halves[0]);
  const tail = halves.length === 2 ? parseHalf(halves[1]) : [];
  if (head === null || tail === null) return null;
  if (halves.length === 1) {
    return head.length === 8 ? head : null;
  }
  const missing = 8 - head.length - tail.length;
  if (missing < 1) return null;
  return [...head, ...Array.from({ length: missing }, () => 0), ...tail];
}

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .replace(/\.$/, "")
    .toLowerCase();
  if (
    normalized === "localhost" ||
    normalized === "localhost.localdomain" ||
    normalized.endsWith(".localhost")
  ) {
    return true;
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(normalized)) {
    const first = normalized.split(".").map(Number)[0];
    return first === 0 || first === 127;
  }
  if (!normalized.includes(":")) return false;
  const parts = parseIpv6Parts(normalized);
  if (parts === null) return false;
  if (parts.every((part) => part === 0)) return true;
  if (parts.slice(0, 7).every((part) => part === 0) && parts[7] === 1) {
    return true;
  }
  if (parts.slice(0, 6).every((part) => part === 0) && (parts[6] >> 8) === 127) {
    return true;
  }
  return (
    parts.slice(0, 5).every((part) => part === 0) &&
    parts[5] === 0xffff &&
    (parts[6] >> 8) === 127
  );
}

export function validateSiteOrigin(value: string | null | undefined): SiteOriginValidation {
  if (value === undefined || value === null || value.trim() === "") {
    return { ok: false, reason: "missing" };
  }
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (url.protocol !== "https:") {
    return { ok: false, reason: "not-https" };
  }
  if (
    url.username !== "" ||
    url.password !== "" ||
    url.pathname !== "/" ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    return { ok: false, reason: "not-origin" };
  }
  if (isLoopbackHostname(url.hostname)) {
    return { ok: false, reason: "loopback" };
  }
  return { ok: true, origin: url.origin };
}

export function readSiteOrigin(
  env: Record<string, string | undefined> = process.env,
): SiteOriginValidation {
  return validateSiteOrigin(env[SITE_ORIGIN_ENV]);
}

export function siteOrigin(
  value: string | null | undefined = process.env.NEXT_PUBLIC_SITE_ORIGIN,
): string | null {
  const result = validateSiteOrigin(value);
  return result.ok ? result.origin : null;
}

export function getSiteOrigin(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return siteOrigin(env[SITE_ORIGIN_ENV]);
}

export function siteOriginHost(
  value: string | null | undefined = process.env.NEXT_PUBLIC_SITE_ORIGIN,
): string | null {
  const result = validateSiteOrigin(value);
  return result.ok ? new URL(result.origin).host.toLowerCase() : null;
}
