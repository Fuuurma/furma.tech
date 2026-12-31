import {
  ANALYTICS_EVENT_BODY_LIMIT,
  analyticsDataPoint,
  parseAnalyticsEventBody,
} from "../../../lib/analytics-events.ts";
import { boundRequestBody } from "../../../lib/bounded-request-body.ts";
import { resolveCallerOrigin } from "../../../lib/caller-origin.ts";
import { resolveEventDataset } from "../../../lib/event-dataset.ts";
import { checkScopedRateLimit } from "../../../lib/rate-limit.ts";
import { isSameOriginRequest } from "../../../lib/request-origin.ts";
import { checkWorkerRateLimitBindings } from "../../../lib/worker-rate-limit.ts";

const EVENT_RATE_LIMITER = "PUBLIC_EVENT_RATE_LIMITER";
const EVENT_RATE_LIMIT = 30;
const EVENT_RATE_WINDOW_MS = 60_000;
const EVENT_RATE_WINDOW_SECONDS = EVENT_RATE_WINDOW_MS / 1000;
const FALLBACK_CALLER_KEY = "events:caller:anonymous";

function empty(status: number): Response {
  return new Response(null, { status });
}

function throttled(resetAt: number, now: number): Response {
  const seconds = Math.min(
    Math.max(1, Math.ceil((resetAt - now) / 1000)),
    EVENT_RATE_WINDOW_SECONDS,
  );
  return new Response(null, {
    status: 429,
    headers: { "Retry-After": String(seconds) },
  });
}

function isJsonContentType(headers: Headers): boolean {
  const raw = headers.get("content-type");
  if (raw === null) return false;
  const mediaType = raw.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  return mediaType === "application/json";
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return empty(403);
  if (!isJsonContentType(request.headers)) return empty(415);

  const caller = resolveCallerOrigin(request.headers);
  const datasetPromise = resolveEventDataset();
  const gate = await checkWorkerRateLimitBindings([
    { name: EVENT_RATE_LIMITER, key: `events:caller:${caller}` },
  ]);
  if (gate === "denied") return empty(429);

  const bounded = await boundRequestBody(request);
  if (bounded instanceof Response) return bounded;

  let text: string;
  try {
    text = await bounded.text();
  } catch {
    return empty(400);
  }
  if (new TextEncoder().encode(text).byteLength > ANALYTICS_EVENT_BODY_LIMIT) {
    return empty(413);
  }

  const parsed = parseAnalyticsEventBody(text);
  if (!parsed.ok) return empty(400);

  if (gate === "fallback") {
    const now = Date.now();
    const fallback = checkScopedRateLimit(
      [
        {
          key: FALLBACK_CALLER_KEY,
          limit: EVENT_RATE_LIMIT,
          windowMs: EVENT_RATE_WINDOW_MS,
        },
      ],
      now,
    );
    if (!fallback.allowed) return throttled(fallback.resetAt, now);
  }

  const resolution = await datasetPromise;
  if (resolution.kind === "missing") return empty(502);
  if (resolution.kind === "bound") {
    try {
      resolution.dataset.writeDataPoint(analyticsDataPoint(parsed.event));
    } catch {
      return empty(502);
    }
  }
  return empty(204);
}
