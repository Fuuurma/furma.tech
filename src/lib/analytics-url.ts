const ALLOWED_QUERY_KEYS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "ref",
]);

export function redactAnalyticsUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  parsed.username = "";
  parsed.password = "";
  parsed.hash = "";
  const kept = new URLSearchParams();
  for (const [key, value] of parsed.searchParams) {
    if (ALLOWED_QUERY_KEYS.has(key)) {
      kept.append(key, value);
    }
  }
  const query = kept.toString();
  parsed.search = query === "" ? "" : `?${query}`;
  return parsed.toString();
}

export function redactAnalyticsEvent<T extends { url: string }>(
  event: T,
): T | null {
  const url = redactAnalyticsUrl(event.url);
  if (url === null) return null;
  return { ...event, url };
}
