export function isSameOriginRequest(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && fetchSite.trim().toLowerCase() === "cross-site") {
    return false;
  }

  const originHeader = request.headers.get("origin");
  if (originHeader === null) return true;

  const trimmed = originHeader.trim();
  if (trimmed.length === 0 || trimmed.toLowerCase() === "null") return false;

  let requestOrigin: string;
  let headerOrigin: string;
  try {
    requestOrigin = new URL(request.url).origin;
    headerOrigin = new URL(trimmed).origin;
  } catch {
    return false;
  }

  if (requestOrigin === "null" || headerOrigin === "null") return false;
  return headerOrigin === requestOrigin;
}
