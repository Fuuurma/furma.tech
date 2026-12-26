export function siteOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_ORIGIN;
  if (typeof raw !== "string") return null;
  const origin = raw.trim().replace(/\/+$/, "");
  if (origin === "") return null;
  try {
    const { protocol } = new URL(origin);
    if (protocol !== "https:" && protocol !== "http:") return null;
  } catch {
    return null;
  }
  return origin;
}
