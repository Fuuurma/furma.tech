import { ANALYTICS_EVENT_BODY_LIMIT } from "./analytics-events.ts";

export const REQUEST_BODY_LIMIT = 32 * 1024;

const EVENTS_PATH = "/api/events";

function empty(status: number): Response {
  return new Response(null, { status });
}

export async function boundRequestBody(
  request: Request,
): Promise<Request | Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    return request;
  }
  const limit =
    new URL(request.url).pathname === EVENTS_PATH
      ? ANALYTICS_EVENT_BODY_LIMIT
      : REQUEST_BODY_LIMIT;
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) {
    return empty(413);
  }
  if (request.body === null) {
    return request;
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value === undefined) continue;
      received += value.byteLength;
      if (received > limit) {
        await reader.cancel().catch(() => undefined);
        return empty(413);
      }
      chunks.push(value);
    }
  } catch {
    return empty(400);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Request(request, { body: bytes });
}
